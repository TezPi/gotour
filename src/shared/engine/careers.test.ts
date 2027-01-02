import { describe, expect, it } from "vitest";
import type { BuildLevel } from "../board/index.js";
import { CAREER_RULES as C, getBoard } from "../board/index.js";
import type {
  Action,
  Career,
  ExtraRule,
  GameConfig,
  GameState,
  PlayerState,
  Seat,
  SeatInfo,
} from "./index.js";
import {
  applyAction,
  applyEvent,
  bankLoanLimit,
  bankLoanOffer,
  buildCost,
  buyoutPriceAt,
  CAREERS,
  careerSkillActions,
  careerSkillStatus,
  championshipCost,
  createGame,
  DEFAULT_GAME_CONFIG,
  economyOf,
  getPlayer,
  getProperty,
  legalActions,
  loanRatePercent,
  maxBuildLevel,
  nextBid,
  propertyRefund,
  propertyRent,
  toPublic,
} from "./index.js";

const SEATS: readonly SeatInfo[] = ["An", "Binh", "Chi"].map((name, index) => ({
  playerId: `p-${index}`,
  name,
  control: "human",
}));
const BASE: GameConfig = { ...DEFAULT_GAME_CONFIG, festivalCount: 0 };
const board = getBoard(BASE);
const cities = board.filter((t) => t.kind === "city").map((t) => t.index);
const resorts = board.filter((t) => t.kind === "resort").map((t) => t.index);
const taxTile = board.find((t) => t.kind === "tax")?.index ?? 0;

function game(rules: readonly ExtraRule[] = ["careers"]): GameState {
  return createGame({ ...BASE, extraRules: rules }, SEATS, 11, { now: 0 })
    .state;
}
function setPlayer(
  state: GameState,
  seat: Seat,
  changes: Partial<PlayerState>,
): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.seat === seat ? { ...p, ...changes } : p,
    ),
  };
}
function setCareer(state: GameState, seat: Seat, career: Career): GameState {
  return setPlayer(state, seat, {
    extras: { ...getPlayer(state, seat).extras, career },
  });
}
function grant(
  state: GameState,
  tile: number,
  seat: Seat,
  level: BuildLevel = 0,
): GameState {
  return {
    ...state,
    ...applyEvent(toPublic(state), {
      type: "PropertyBought",
      seat,
      tile,
      level,
      amount: 0,
    }),
  };
}
function money(state: Pick<GameState, "bankLedger" | "players">): number {
  return (
    state.bankLedger +
    state.players.reduce((sum, player) => sum + player.cash, 0)
  );
}
function act(state: GameState, action: Action, dice?: [number, number]) {
  if (!state.pending) throw new Error("Expected pending decision");
  const result = applyAction(state, state.pending.seat, action, {
    now: 1,
    dice,
  });
  if (!result.ok) throw new Error(result.error.message);
  let replay = toPublic(state);
  for (const event of result.events) {
    replay = applyEvent(replay, event);
    expect(money({ ...state, ...replay })).toBe(money(state));
  }
  expect(replay).toEqual(toPublic(result.state));
  return result.state;
}
function rollReady(state: GameState, seat: Seat): GameState {
  return {
    ...state,
    activeSeat: seat,
    phase: "roll",
    pending: { kind: "roll", seat, deadline: 10_000 },
    resolutionQueue: [],
  };
}
function rollFrom(
  state: GameState,
  seat: Seat,
  position: number,
  dice: [number, number],
): GameState {
  return act(
    rollReady(setPlayer(state, seat, { position }), seat),
    { type: "Roll" },
    dice,
  );
}

describe("20 Profession (Nghe Nghiep) cards", () => {
  it("exposes all 20 distinct professions and prevents duplicates on pick", () => {
    expect(CAREERS).toHaveLength(20);
    expect(new Set(CAREERS).size).toBe(20);
    let state = game(["careers"]);
    expect(state.pending?.kind).toBe("career");
    if (state.pending?.kind !== "career") return;
    expect(state.pending.options).toHaveLength(20);
    const first = state.pending.seat;
    state = act(state, { type: "ChooseCareer", career: "hui_master" });
    expect(getPlayer(state, first).extras?.career).toBe("hui_master");
    // Advance to second seat: hui_master is no longer offered.
    const second = state.turnOrder[1];
    state = {
      ...state,
      activeSeat: second,
      pending: {
        kind: "career",
        seat: second,
        deadline: 10_000,
        options: CAREERS.filter((c) => c !== "hui_master"),
      },
    };
    expect(
      legalActions(state, second).some(
        (a) => a.type === "ChooseCareer" && a.career === "hui_master",
      ),
    ).toBe(false);
  });

  it("restricts career selection to the custom enabledCareers subset when configured", () => {
    const custom = createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        extraRules: ["careers"],
        enabledCareers: ["banker", "lawyer"],
      },
      SEATS,
      7,
      { now: 1_000 },
    ).state;
    expect(custom.pending?.kind).toBe("career");
    if (custom.pending?.kind === "career")
      expect(custom.pending.options).toEqual(["banker", "lawyer"]);

    // When enabledCareers is empty, skips career pick and opens roll directly.
    const none = createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        extraRules: ["careers"],
        enabledCareers: [],
      },
      SEATS,
      7,
      { now: 1_000 },
    ).state;
    expect(none.pending?.kind).toBe("roll");
  });

  it("enforces 3-round skill cooldown and Detective 1-round skill lock", () => {
    let state = game(["careers"]);
    const [s0, s1] = state.turnOrder;
    state = setCareer(setCareer(state, s0, "kol"), s1, "detective");
    state = grant(state, cities[0], s0, 1);
    const baseRent = propertyRent(state, cities[0]);

    // KOL activates Viral Check-in Trend (+40% rent for 2 rounds).
    state = rollReady(state, s0);
    expect(careerSkillStatus(state, s0).ready).toBe(true);
    state = act(state, { type: "UseCareerSkill", tile: cities[0] });
    expect(propertyRent(state, cities[0])).toBe(
      Math.ceil((baseRent * C.kolTrendRentPercent) / 100),
    );
    expect(careerSkillStatus(state, s0)).toMatchObject({
      ready: false,
      cooldownLeft: C.skillCooldownRounds,
    });
    expect(careerSkillActions(state, s0)).toHaveLength(0);

    // Ready again at round + 3, unless Detective locks it for 1 round.
    state = { ...state, round: 1 + C.skillCooldownRounds };
    expect(careerSkillStatus(state, s0).ready).toBe(true);
    state = rollReady(state, s1);
    state = act(state, { type: "UseCareerSkill", target: s0 });
    expect(careerSkillStatus(state, s0)).toMatchObject({
      ready: false,
      locked: true,
    });
    expect(careerSkillActions(state, s0)).toHaveLength(0);
  });

  it("applies Banker, Appraiser, Pawnbroker and Accountant finance rules", () => {
    const base = game(["careers", "bankLoans", "progressiveTax", "cycles"]);
    const [s0, s1, s2] = base.turnOrder;
    const state = grant(
      setCareer(
        setCareer(setCareer(base, s0, "banker"), s1, "appraiser"),
        s2,
        "pawnbroker",
      ),
      cities[0],
      s1,
      1,
    );
    // Banker: 2x limit and 50% bank loan rate.
    expect(bankLoanLimit(state, s0)).toBe(bankLoanLimit(base, s0) * 2);
    expect(loanRatePercent(state, s0)).toBeLessThan(loanRatePercent(base, s0));
    // Appraiser: higher mortgage LTV (+15%) and sell-back refund.
    const plainWithLot = grant(base, cities[0], s1, 1);
    expect(bankLoanOffer(state, s1, cities[0])).toBeGreaterThan(
      bankLoanOffer(plainWithLot, s1, cities[0]),
    );
    const protoAppraiser = {
      ...state,
      config: { ...state.config, sellBackPercent: 50 as const },
    };
    const protoPlain = {
      ...plainWithLot,
      config: { ...plainWithLot.config, sellBackPercent: 50 as const },
    };
    expect(propertyRefund(protoAppraiser, cities[0])).toBeGreaterThan(
      propertyRefund(protoPlain, cities[0]),
    );
    // Pawnbroker weakness: 1 lower credit tier at Bank (B -> C: 50k limit, 20% rate).
    expect(bankLoanLimit(state, s2)).toBeLessThan(bankLoanLimit(base, s2));
    expect(loanRatePercent(state, s2)).toBeGreaterThan(
      loanRatePercent(base, s2),
    );

    // Banker (+5% tax) vs Accountant (-50% tax) at Tax tile.
    const bankerBefore = getPlayer(state, s0).cash;
    const afterBankerTax = rollFrom(state, s0, taxTile - 2, [1, 1]);
    const bankerPaid = bankerBefore - getPlayer(afterBankerTax, s0).cash;

    const accState = setCareer(base, s0, "accountant");
    const accBefore = getPlayer(accState, s0).cash;
    const afterAccTax = rollFrom(accState, s0, taxTile - 2, [1, 1]);
    const accPaid = accBefore - getPlayer(afterAccTax, s0).cash;
    expect(bankerPaid).toBeGreaterThan(accPaid * 2);
  });

  it("applies Inspector seal + 2-hotel cap, Architect season, AI Founder and Green Energy", () => {
    let state = game(["careers", "maintenance"]);
    const [s0, s1, s2] = state.turnOrder;
    state = setCareer(
      setCareer(setCareer(state, s0, "inspector"), s1, "architect"),
      s2,
      "ai_founder",
    );
    // Inspector weakness: max 2 Hotels.
    const inspTwoHotels = setPlayer(
      grant(
        grant(grant(state, cities[0], s0, 4), cities[1], s0, 4),
        cities[2],
        s0,
        3,
      ),
      s0,
      { laps: 2 },
    );
    expect(maxBuildLevel(inspTwoHotels, s0, cities[2], false)).toBe(3);

    // Inspector skill seals an opponent city to 0 rent.
    state = grant(state, cities[0], s1, 2);
    expect(propertyRent(state, cities[0])).toBeGreaterThan(0);
    state = rollReady(state, s0);
    state = act(state, { type: "UseCareerSkill", tile: cities[0] });
    expect(propertyRent(state, cities[0])).toBe(0);

    // Architect skill boosts entire color set by +40% and discounts championship.
    const archState = grant(
      grant(setCareer(game(["careers"]), s1, "architect"), cities[0], s1, 1),
      cities[1],
      s1,
      1,
    );
    const beforeC0 = propertyRent(archState, cities[0]);
    const beforeC1 = propertyRent(archState, cities[1]);
    const afterSeason = act(rollReady(archState, s1), {
      type: "UseCareerSkill",
      tile: cities[0],
    });
    expect(propertyRent(afterSeason, cities[0])).toBe(
      Math.ceil((beforeC0 * C.architectSeasonRentPercent) / 100),
    );
    expect(propertyRent(afterSeason, cities[1])).toBe(
      Math.ceil((beforeC1 * C.architectSeasonRentPercent) / 100),
    );
    expect(championshipCost(archState, cities[0], s1)).toBeLessThan(
      championshipCost(game(["careers"]), cities[0], s1),
    );

    // AI Founder Smart AI adds +25% rent and beats Power Cut.
    let aiState = grant(
      setCareer(game(["careers"]), s2, "ai_founder"),
      cities[3],
      s2,
      1,
    );
    const aiBase = propertyRent(aiState, cities[3]);
    aiState = act(rollReady(aiState, s2), {
      type: "UseCareerSkill",
      tile: cities[3],
    });
    expect(propertyRent(aiState, cities[3])).toBe(
      Math.ceil((aiBase * C.aiSmartRentPercent) / 100),
    );

    // Green Energy builds +10% cost without greenGrid, then 0% surcharge + payout with greenGrid.
    let geState = grant(
      setCareer(game(["careers"]), s0, "green_energy"),
      cities[0],
      s0,
      1,
    );
    const costBefore = buildCost(geState, cities[0], 2);
    const cashBefore = getPlayer(geState, s0).cash;
    geState = act(rollReady(geState, s0), {
      type: "UseCareerSkill",
      tile: cities[0],
    });
    expect(getProperty(geState, cities[0])?.extras?.greenGrid).toBe(true);
    expect(getPlayer(geState, s0).cash).toBeGreaterThan(cashBefore);
    expect(buildCost(geState, cities[0], 2)).toBeLessThan(costBefore);
  });

  it("applies Logistics dice adjust + 1-resort toll, F&B bonus, Philanthropist and Auctioneer", () => {
    // Logistics +/-2 dice skill & 1-resort toll.
    let state = grant(
      setCareer(game(["careers"]), 0, "logistics"),
      resorts[0],
      0,
    );
    state = act(rollReady(state, 0), { type: "UseCareerSkill", delta: 2 });
    state = act(state, { type: "Roll" }, [1, 2]);
    // Moved 1 + 2 + 2 = 5 steps from position 0.
    expect(getPlayer(state, 0).position).toBe(5);

    // F&B Owner collects +10,000 when rival stops adjacent to their built property.
    const fnbBase = grant(
      setCareer(game(["careers"]), 1, "fnb_owner"),
      cities[0],
      1,
      1,
    );
    const fnbCashBefore = getPlayer(fnbBase, 1).cash;
    const afterStop = rollFrom(fnbBase, 0, cities[0] - 2, [1, 2]); // lands on cities[0] + 1
    expect(getPlayer(afterStop, 1).cash).toBeGreaterThanOrEqual(
      fnbCashBefore + C.fnbPassiveBonus,
    );

    // Philanthropist cannot hostile-buyout a poorer player, and active skill gifts 40k for freeRent.
    let phil = grant(
      setCareer(game(["careers"]), 0, "philanthropist"),
      cities[0],
      1,
      1,
    );
    phil = setPlayer(phil, 1, { cash: 100_000 });
    expect(buyoutPriceAt(phil, cities[0], 1, 0)).toBeNull();
    const poorBefore = getPlayer(phil, 1).cash;
    phil = act(rollReady(phil, 0), { type: "UseCareerSkill" });
    expect(getPlayer(phil, 1).cash).toBe(
      poorBefore + C.philanthropistReliefGift,
    );
    expect(getPlayer(phil, 0).freeRent).toBe(true);

    // Auctioneer 5% bid step vs standard 10%, and exclusive -20% auction floor.
    expect(nextBid({ price: 100_000, leader: 1 }, "auctioneer")).toBe(105_000);
    expect(nextBid({ price: 100_000, leader: 1 })).toBe(110_000);
    const aucState = setCareer(game(["careers"]), 0, "auctioneer");
    const aucOpened = act(rollReady(aucState, 0), {
      type: "UseCareerSkill",
      tile: cities[0],
    });
    expect(aucOpened.pending?.kind).toBe("auction");
  });

  it("applies Stock Shark, Lawyer shield, Hui Master commission, Contractor, Insurer and Banker cycle", () => {
    // Stock Shark empty land -20% rent and short sell active skill.
    const plain = grant(game(["careers"]), cities[0], 0, 0);
    const shark = setCareer(plain, 0, "stock_shark");
    expect(propertyRent(shark, cities[0])).toBe(
      Math.ceil(
        (propertyRent(plain, cities[0]) * C.sharkEmptyLandRentPercent) / 100,
      ),
    );
    const afterShort = act(rollReady(shark, 0), { type: "UseCareerSkill" });
    expect(careerSkillStatus(afterShort, 0).ready).toBe(false);

    // Lawyer active shield cancels the next Tax payment.
    let law = grant(setCareer(game(["careers"]), 0, "lawyer"), cities[0], 0, 1);
    law = act(rollReady(law, 0), { type: "UseCareerSkill" });
    expect(getPlayer(law, 0).extras?.lawyerImmunity).toBe(true);
    const lawCashBefore = getPlayer(law, 0).cash;
    law = rollFrom(law, 0, taxTile - 2, [1, 1]);
    expect(getPlayer(law, 0).cash).toBe(lawCashBefore);
    expect(getPlayer(law, 0).extras?.lawyerImmunity).toBeUndefined();

    // Banker shifts cycle phase +1 (stable -> boom).
    let bank = setCareer(game(["careers", "cycles"]), 0, "banker");
    bank = act(rollReady(bank, 0), { type: "UseCareerSkill", delta: 1 });
    expect(economyOf(bank).phase).toBe("boom");
    expect(getPlayer(bank, 0).extras?.badDebtDiscount).toBe(true);

    // Hui Master earns 5,000 commission on Hui contribution.
    let hui = setCareer(game(["careers", "choiHui"]), 1, "hui_master");
    const masterBefore = getPlayer(hui, 1).cash;
    hui = rollFrom(hui, 0, board.length - 2, [1, 2]);
    expect(getPlayer(hui, 1).cash).toBe(masterBefore + C.huiCommission);

    // Insurer sells 25,000 protection contract to opponent.
    let ins = setCareer(game(["careers"]), 0, "insurer");
    const insBefore = getPlayer(ins, 0).cash;
    ins = act(rollReady(ins, 0), { type: "UseCareerSkill", target: 1 });
    expect(getPlayer(ins, 0).cash).toBe(insBefore + C.insurerContractFee);
    expect(getPlayer(ins, 1).extras?.insuredBy?.seat).toBe(0);

    // Contractor helps upgrade opponent's city at -15% and earns 15,000 fee.
    let con = grant(
      setCareer(game(["careers"]), 0, "contractor"),
      cities[0],
      1,
      0,
    );
    const conBefore = getPlayer(con, 0).cash;
    con = act(rollReady(con, 0), { type: "UseCareerSkill", tile: cities[0] });
    expect(getProperty(con, cities[0])?.level).toBe(1);
    expect(getPlayer(con, 0).cash).toBe(conBefore + C.contractorHelpFee);
  });
});
