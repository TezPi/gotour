import { describe, expect, it } from "vitest";
import type { BuildLevel } from "../board/index.js";
import {
  getBoard,
  LOAN_RULES,
  EXTRA_RULE_AMOUNTS as X,
} from "../board/index.js";
import type {
  Action,
  GameConfig,
  GameState,
  PlayerState,
  Seat,
  SeatInfo,
} from "./index.js";
import {
  actionCost,
  applyAction,
  applyEvent,
  applyTimeout,
  bankLoanOffer,
  createGame,
  DEFAULT_GAME_CONFIG,
  earlyRepayCost,
  getPlayer,
  getProperty,
  legalActions,
  loanRatePercent,
  maxBuildLevel,
  netSaleRefund,
  netWorth,
  propertyInvestedValue,
  propertyRent,
  toPublic,
} from "./index.js";

const SEATS: readonly SeatInfo[] = ["Ada", "Bea"].map((name, index) => ({
  playerId: `player-${index}`,
  name,
  control: "human",
}));
const CONFIG: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  constructionLoans: true,
  festivalCount: 0,
};
const board = getBoard(CONFIG);
const city = board.filter((tile) => tile.kind === "city")[2].index;

function setPlayer(
  state: GameState,
  seat: Seat,
  changes: Partial<PlayerState>,
): GameState {
  return {
    ...state,
    players: state.players.map((player) =>
      player.seat === seat ? { ...player, ...changes } : player,
    ),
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
/** Seat 0 owns the city at a level and stands three spaces before it. */
function owner(
  config: GameConfig = CONFIG,
  level: BuildLevel = 1,
  cash = 10_000,
): GameState {
  let state = createGame(config, SEATS, 7, { now: 0 }).state;
  const seat = state.activeSeat;
  state = {
    ...state,
    ...applyEvent(toPublic(state), {
      type: "PropertyBought",
      seat,
      tile: city,
      level,
      amount: 0,
    }),
  };
  return setPlayer(state, seat, { cash, laps: 1, position: city - 3 });
}
/** Roll seat's pawn across Start from just before it. */
function passStart(state: GameState, seat: Seat): GameState {
  return act(
    {
      ...setPlayer(state, seat, { position: board.length - 2 }),
      activeSeat: seat,
      pending: { kind: "roll", seat, deadline: 10_000 },
      resolutionQueue: [],
    },
    { type: "Roll" },
    [1, 2],
  );
}

describe("construction loans", () => {
  it("lends up to the tier's share of the build when cash is short", () => {
    let state = owner();
    const seat = state.activeSeat;
    state = act(state, { type: "Roll" }, [1, 2]);
    expect(state.pending?.kind).toBe("build");
    // Just enough cash for the part the loan does not cover.
    const next = actionCost(state, { type: "Build", level: 2 });
    const share = Math.min(
      LOAN_RULES.tiers.B.limit,
      Math.floor((next * LOAN_RULES.tiers.B.loanToValuePercent) / 100),
    );
    const start = next - share;
    state = setPlayer(state, seat, { cash: start });
    const loanBuild = legalActions(state, seat).find(
      (action) => action.type === "Build" && action.loan,
    );
    expect(loanBuild).toBeDefined();
    if (!loanBuild) return;
    const cost = actionCost(state, loanBuild);
    const principal = Math.min(
      LOAN_RULES.tiers.B.limit,
      Math.floor((cost * LOAN_RULES.tiers.B.loanToValuePercent) / 100),
    );
    state = act(state, loanBuild);
    const borrower = getPlayer(state, seat);
    expect(borrower.cash).toBe(start + principal - cost);
    expect(borrower.buildLoan).toMatchObject({
      tile: city,
      principal,
      owed: principal,
      rate: LOAN_RULES.tiers.B.ratePercent,
      dueLap: 1 + LOAN_RULES.termLaps,
    });
  });

  it("offers no loan in rooms without the option", () => {
    let state = owner({ ...CONFIG, constructionLoans: false });
    state = act(state, { type: "Roll" }, [1, 2]);
    expect(
      legalActions(state, state.activeSeat).some(
        (action) => action.type === "Build" && action.loan,
      ),
    ).toBe(false);
  });

  it("adds interest on Start and repays on time, raising the credit tier", () => {
    let state = owner();
    const seat = state.activeSeat;
    const loan = {
      tile: city,
      principal: 100_000,
      owed: 100_000,
      rate: 10,
      dueLap: 2,
    };
    state = setPlayer(state, seat, { cash: 1_000_000, buildLoan: loan });
    state = passStart(state, seat);
    let borrower = getPlayer(state, seat);
    expect(borrower.buildLoan).toBeUndefined();
    expect(borrower.credit).toEqual({ tier: "B", onTime: 1 });
    state = setPlayer(state, seat, { buildLoan: { ...loan, dueLap: 3 } });
    state = passStart(state, seat);
    borrower = getPlayer(state, seat);
    expect(borrower.credit).toEqual({ tier: "A", onTime: 2 });
  });

  it("refinances a due loan for its interest and two more laps", () => {
    let state = owner();
    const seat = state.activeSeat;
    state = setPlayer(state, seat, {
      cash: 50_000,
      buildLoan: {
        tile: city,
        principal: 1_000_000,
        owed: 1_100_000,
        rate: 10,
        dueLap: 2,
      },
    });
    state = passStart(state, seat);
    const pending = state.pending;
    expect(pending?.kind).toBe("loan-due");
    if (pending?.kind !== "loan-due") return;
    expect(pending.owed).toBe(1_200_000);
    expect(pending.interest).toBe(200_000);
    const cash = getPlayer(state, seat).cash;
    state = act(state, { type: "Refinance" });
    expect(getPlayer(state, seat).cash).toBe(cash - 200_000);
    expect(getPlayer(state, seat).buildLoan).toMatchObject({
      owed: 1_000_000,
      rate: 10 + LOAN_RULES.refinanceRatePercent,
      dueLap: 2 + LOAN_RULES.refinanceLaps,
    });
  });

  it("forecloses, freezes the rent and releases the land once paid", () => {
    let state = owner(CONFIG, 2);
    const seat = state.activeSeat;
    state = setPlayer(state, seat, {
      cash: 0,
      buildLoan: {
        tile: city,
        principal: 1_000_000,
        owed: 1_000_000,
        rate: 10,
        dueLap: 2,
      },
    });
    // The salary arrives first; the loan still outweighs the cash in hand.
    state = passStart(state, seat);
    expect(state.pending?.kind).toBe("loan-due");
    state = act(state, { type: "Decline" });
    expect(getProperty(state, city)?.level).toBe(0);
    expect(getProperty(state, city)?.foreclosedDebt).toBe(1_320_000);
    expect(propertyRent(state, city)).toBe(0);
    expect(getPlayer(state, seat).credit).toEqual({ tier: "C", onTime: 0 });
    expect(maxBuildLevel(state, seat, city, false)).toBeLessThanOrEqual(3);
    state = setPlayer(state, seat, { cash: 2_000_000 });
    state = passStart(state, seat);
    expect(getProperty(state, city)?.foreclosedDebt).toBeUndefined();
  });
});

describe("bank cash loans (rule 32)", () => {
  const BANK_CONFIG: GameConfig = {
    ...DEFAULT_GAME_CONFIG,
    festivalCount: 0,
    extraRules: ["bankLoans"],
  };
  const resort = board.filter((tile) => tile.kind === "resort")[0].index;

  function grantTile(
    state: GameState,
    seat: Seat,
    tile: number,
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

  it("borrows against collateral for tiers B/A/C, respects Banker x2 and Recession 20%, and keeps net worth unchanged", () => {
    let state = createGame(
      { ...BANK_CONFIG, extraRules: ["bankLoans", "cycles", "careers"] },
      SEATS,
      7,
      { now: 0 },
    ).state;
    const seat = state.activeSeat;
    // Choose Banker career for double credit limit.
    state = act(state, { type: "ChooseCareer", career: "banker" });
    expect(state.pending?.kind).toBe("roll");
    // Without property, a Tier B player cannot borrow.
    expect(
      legalActions(state, seat).some(
        (action) => action.type === "TakeBankLoan",
      ),
    ).toBe(false);

    // Grant a high-value city (Tokyo) and put the economy in Recession.
    const tokyoTile = board.filter((tile) => tile.kind === "city").at(-1);
    if (!tokyoTile) throw new Error("Expected a city tile");
    const tokyo = tokyoTile.index;
    state = grantTile(state, seat, tokyo, 1);
    state = {
      ...state,
      economy: { phase: "recession", doubles: 0, fund: 0 },
    };
    const worthBefore = netWorth(state, seat);
    const cashBefore = getPlayer(state, seat).cash;
    const expectedPrincipal = Math.min(
      LOAN_RULES.tiers.B.limit * 2,
      Math.floor(
        (propertyInvestedValue(state, tokyo) *
          LOAN_RULES.tiers.B.loanToValuePercent) /
          100,
      ),
    );
    expect(bankLoanOffer(state, seat, tokyo)).toBe(expectedPrincipal);
    // Banker passive halves bank loan rates: Recession 20% -> 10%.
    expect(loanRatePercent(state, seat)).toBe(
      Math.ceil(X.recessionLoanRatePercent / 2),
    );

    state = act(state, { type: "TakeBankLoan", tile: tokyo });
    const borrower = getPlayer(state, seat);
    expect(borrower.cash).toBe(cashBefore + expectedPrincipal);
    expect(borrower.buildLoan).toMatchObject({
      tile: tokyo,
      principal: expectedPrincipal,
      owed: expectedPrincipal,
      rate: Math.ceil(X.recessionLoanRatePercent / 2),
      dueLap: LOAN_RULES.termLaps,
    });
    // Borrowing must not inflate net worth for time/round-limit tie-breaks.
    expect(netWorth(state, seat)).toBe(worthBefore);
    // Same-round finance lock prevents immediate repay/re-borrow farming.
    expect(
      legalActions(state, seat).some((action) => action.type === "RepayLoan"),
    ).toBe(false);
  });

  it("allows early repayment on a later round with at least one lap of interest and promotes credit", () => {
    let state = createGame(BANK_CONFIG, SEATS, 7, { now: 0 }).state;
    const seat = state.activeSeat;
    state = grantTile(state, seat, resort, 0);
    const principal = bankLoanOffer(state, seat, resort);
    expect(principal).toBe(140_000);
    state = act(state, { type: "TakeBankLoan", tile: resort });

    // Advance round so financeRound allows early repayment before any Start pass.
    state = { ...state, round: state.round + 1 };
    const loan = getPlayer(state, seat).buildLoan;
    if (!loan) throw new Error("Expected active bank loan");
    const minPayoff = earlyRepayCost(loan);
    expect(minPayoff).toBe(154_000);
    expect(actionCost(state, { type: "RepayLoan" })).toBe(minPayoff);
    const beforeRepay = getPlayer(state, seat).cash;
    state = act(state, { type: "RepayLoan" });
    expect(getPlayer(state, seat).cash).toBe(beforeRepay - minPayoff);
    expect(getPlayer(state, seat).buildLoan).toBeUndefined();
    expect(getPlayer(state, seat).credit).toEqual({ tier: "B", onTime: 1 });
  });

  it("prevents double-pledging collateral with P2P lending or reverse auctions", () => {
    let state = createGame(
      {
        ...BANK_CONFIG,
        extraRules: ["bankLoans", "p2pLending", "reverseAuction"],
      },
      SEATS,
      7,
      { now: 0 },
    ).state;
    const seat = state.activeSeat;
    state = grantTile(state, seat, resort, 0);
    state = act(state, { type: "TakeBankLoan", tile: resort });
    state = { ...state, round: state.round + 1 };
    // Resort is already pledged to the bank, so P2P lending cannot pledge it again.
    expect(
      legalActions(state, seat).some(
        (action) => action.type === "Propose" && action.offer.type === "loan",
      ),
    ).toBe(false);
    // Nor can a debtor put a bank-pledged tile into a reverse auction.
    const sellState: GameState = {
      ...setPlayer(state, seat, { cash: -10_000 }),
      pending: {
        kind: "sell",
        seat,
        deadline: 10_000,
        targets: [resort],
        creditor: null,
      },
    };
    expect(
      legalActions(sellState, seat).some(
        (action) => action.type === "AuctionProperty",
      ),
    ).toBe(false);
  });

  it("lets a debtor borrow during forced sell to keep their property, and deducts owed debt if they sell a mortgaged tile", () => {
    let state = createGame(BANK_CONFIG, SEATS, 7, { now: 0 }).state;
    const seat = state.activeSeat;
    state = grantTile(state, seat, resort, 0);
    // Owe 100k while owning a 200k resort: borrow 140k instead of selling!
    state = {
      ...setPlayer(state, seat, { cash: -100_000 }),
      pending: {
        kind: "sell",
        seat,
        deadline: 10_000,
        targets: [resort],
        creditor: null,
      },
      resolutionQueue: [{ kind: "finish" }],
    };
    expect(legalActions(state, seat)).toContainEqual({
      type: "TakeBankLoan",
      tile: resort,
    });
    state = act(state, { type: "TakeBankLoan", tile: resort });
    expect(getProperty(state, resort)?.owner).toBe(seat);
    expect(getPlayer(state, seat).cash).toBe(40_000);
    expect(getPlayer(state, seat).buildLoan?.owed).toBe(140_000);

    // If they later owe 50k and sell the mortgaged resort (200k refund - 140k loan = 60k net):
    state = {
      ...setPlayer(state, seat, { cash: -50_000 }),
      pending: {
        kind: "sell",
        seat,
        deadline: 10_000,
        targets: [resort],
        creditor: null,
      },
      resolutionQueue: [],
    };
    expect(netSaleRefund(state, seat, resort)).toBe(60_000);
    state = act(state, { type: "Sell", tile: resort });
    expect(getProperty(state, resort)?.owner).toBeNull();
    expect(getPlayer(state, seat).buildLoan).toBeUndefined();
    expect(getPlayer(state, seat).cash).toBe(10_000);
  });

  it("lets Tier S borrow unsecured without property, rescues 0-property insolvency, and collects on default", () => {
    let state = createGame(BANK_CONFIG, SEATS, 7, { now: 0 }).state;
    const seat = state.activeSeat;
    state = setPlayer(state, seat, {
      credit: { tier: "S", onTime: 4 },
      cash: -200_000,
      laps: 1,
    });
    // Zero properties, yet Tier S can take an unsecured 500k rescue loan!
    state = {
      ...state,
      pending: {
        kind: "sell",
        seat,
        deadline: 10_000,
        targets: [],
        creditor: null,
      },
      resolutionQueue: [],
    };
    expect(legalActions(state, seat)).toEqual([
      { type: "TakeBankLoan", tile: null },
    ]);
    // Timeout takes the only legal rescue action cleanly.
    const rescued = applyTimeout(state, { now: 10_000 });
    state = rescued.state;
    expect(getPlayer(state, seat).cash).toBe(300_000);
    expect(getPlayer(state, seat).buildLoan).toMatchObject({
      tile: null,
      principal: LOAN_RULES.tiers.S.limit,
      rate: LOAN_RULES.tiers.S.ratePercent,
    });

    // Now simulate default on the unsecured Tier S loan at dueLap:
    state = setPlayer(state, seat, {
      cash: 0,
      laps: 3,
      buildLoan: {
        tile: null,
        principal: 500_000,
        owed: 550_000,
        rate: 5,
        dueLap: 4,
      },
    });
    state = grantTile(state, seat, resort, 0);
    state = passStart(state, seat);
    expect(state.pending).toMatchObject({
      kind: "loan-due",
      tile: null,
      owed: 575_000,
      interest: 75_000,
    });
    // Declining defaults: drops to Tier C (no Hotels) and charges 575k (bankrupting or forcing sell).
    state = act(state, { type: "Decline" });
    expect(getPlayer(state, seat).buildLoan).toBeUndefined();
    expect(getPlayer(state, seat).credit).toEqual({ tier: "C", onTime: 0 });
    expect(maxBuildLevel(state, seat, city, false)).toBeLessThanOrEqual(3);
    // Cash after salary (400k) - owed (575k) = -175k, covered by 200k resort -> opens sell!
    expect(state.pending?.kind).toBe("sell");
  });
});
