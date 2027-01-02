import { describe, expect, it } from "vitest";
import {
  getBoard,
  getCountryCityTiles,
  isCityTile,
  isResortTile,
  PLAYGROUND_EXPANSION as P,
} from "../board/index.js";
import {
  applyAction,
  applyEvent,
  buyoutPriceAt,
  CAREERS,
  compatiblePlaygroundCards,
  createGame,
  DEFAULT_GAME_CONFIG,
  type ExtraRule,
  type GameState,
  getPlayer,
  getProperty,
  legalActions,
  PLAYGROUND_CARD_CAREERS,
  PLAYGROUND_CARDS,
  type PlaygroundCardId,
  playgroundEstateCost,
  propertyRent,
  type Seat,
  toPublic,
} from "./index.js";

const SEATS = [
  { playerId: "p0", name: "An", control: "human" as const },
  { playerId: "p1", name: "Binh", control: "human" as const },
  { playerId: "p2", name: "Chi", control: "human" as const },
];

const board = getBoard(DEFAULT_GAME_CONFIG);
const cities = board.filter(isCityTile).map((tile) => tile.index);
const resorts = board.filter(isResortTile).map((tile) => tile.index);

function startMatch(extraRules: readonly ExtraRule[], seed = 42): GameState {
  return createGame({ ...DEFAULT_GAME_CONFIG, extraRules }, SEATS, seed, {
    now: 1_000,
  }).state;
}

function withOwned(
  state: GameState,
  seat: Seat,
  tile: number,
  level: 0 | 1 | 2 | 3 | 4 = 1,
): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.seat === seat && !p.properties.includes(tile)
        ? { ...p, properties: [...p.properties, tile] }
        : p,
    ),
    properties: state.properties.map((prop) =>
      prop.tile === tile ? { ...prop, owner: seat, level } : prop,
    ),
  };
}

function setCareer(
  state: GameState,
  seat: Seat,
  career: NonNullable<ReturnType<typeof getPlayer>["extras"]>["career"],
): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.seat === seat ? { ...p, extras: { ...p.extras, career } } : p,
    ),
  };
}

function totalCashAndBank(state: GameState): number {
  return state.players.reduce((sum, p) => sum + p.cash, 0) + state.bankLedger;
}

describe("San Choi 8 structural rules (rules 33-40)", () => {
  it("Rule 33 (Corner Gold Land): boosts corner-adjacent city rent (+25% / +35% Architect)", () => {
    const cornerCity = cities[0]; // tile 1, right beside Start (0)
    const plain = withOwned(startMatch([]), 0, cornerCity, 2);
    const gold = withOwned(startMatch(["cornerGoldLand"]), 0, cornerCity, 2);
    const archGold = setCareer(
      withOwned(startMatch(["cornerGoldLand", "careers"]), 0, cornerCity, 2),
      0,
      "architect",
    );
    const base = propertyRent(plain, cornerCity);
    expect(propertyRent(gold, cornerCity)).toBe(
      Math.ceil((base * P.cornerRentPercent) / 100),
    );
    expect(propertyRent(archGold, cornerCity)).toBe(
      Math.ceil((base * P.cornerArchitectRentPercent) / 100),
    );
  });

  it("Rule 34 (Homestay / Airbnb): installs on built city and pays owner on 7 or 11", () => {
    let state = startMatch(["homestay"]);
    const seat = state.activeSeat;
    state = withOwned(state, seat, cities[1], 1);
    const res = applyAction(
      state,
      seat,
      { type: "PlaygroundEstate", kind: "homestay", tile: cities[1] },
      { now: 2_000 },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(getProperty(res.state, cities[1])?.extras?.homestay).toBe(true);
    const cashBeforeRoll = getPlayer(res.state, seat).cash;
    const rolled = applyAction(
      res.state,
      seat,
      { type: "Roll" },
      { now: 3_000, dice: [3, 4] },
    );
    expect(rolled.ok).toBe(true);
    if (!rolled.ok) return;
    expect(
      rolled.events.some(
        (ev) =>
          ev.type === "MoneyTransferred" &&
          ev.to === seat &&
          ev.reason === "Homestay" &&
          ev.amount === P.homestayPayout,
      ),
    ).toBe(true);
    expect(getPlayer(rolled.state, seat).cash).toBeGreaterThanOrEqual(
      cashBeforeRoll + P.homestayPayout,
    );
  });

  it("Rule 35 (Heritage Zone): raises rent +40% (+70% Appraiser) and blocks buyout", () => {
    let state = startMatch(["heritageZone", "careers"]);
    const seat = state.activeSeat;
    state = setCareer(
      {
        ...withOwned(state, seat, cities[1], 2),
        pending: { kind: "roll", seat, deadline: 10_000 },
      },
      seat,
      "appraiser",
    );
    const beforeRent = propertyRent(state, cities[1]);
    const res = applyAction(
      state,
      seat,
      { type: "PlaygroundEstate", kind: "heritage", tile: cities[1] },
      { now: 2_000 },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(getProperty(res.state, cities[1])?.extras?.heritage).toBe(true);
    expect(propertyRent(res.state, cities[1])).toBe(
      Math.ceil((beforeRent * P.heritageAppraiserRentPercent) / 100),
    );
    expect(buyoutPriceAt(res.state, cities[1], 2)).toBeNull();
  });

  it("Rule 36 (Compound Estate): encloses a full 2-house color set, boosts rent and blocks buyout", () => {
    let state = startMatch(["compoundEstate"]);
    const seat = state.activeSeat;
    const countryCities = getCountryCityTiles("A", DEFAULT_GAME_CONFIG);
    for (const c of countryCities) state = withOwned(state, seat, c.index, 2);
    const beforeRent = propertyRent(state, countryCities[0].index);
    const res = applyAction(
      state,
      seat,
      {
        type: "PlaygroundEstate",
        kind: "compound",
        tile: countryCities[0].index,
      },
      { now: 2_000 },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    for (const c of countryCities) {
      expect(getProperty(res.state, c.index)?.extras?.compound).toBe(true);
      expect(buyoutPriceAt(res.state, c.index, 2)).toBeNull();
    }
    expect(propertyRent(res.state, countryCities[0].index)).toBe(
      Math.ceil((beforeRent * P.compoundRentPercent) / 100),
    );
  });

  it("Rule 38 (Residential Zoning): discounts raw land 30%, locks build until zoned after 2 rounds", () => {
    const state = startMatch(["residentialZoning"]);
    const seat = state.activeSeat;
    const rollRes = applyAction(
      state,
      seat,
      { type: "Roll" },
      { now: 2_000, dice: [1, 2] }, // lands on tile 3 (city)
    );
    expect(rollRes.ok).toBe(true);
    if (!rollRes.ok) return;
    expect(rollRes.state.pending?.kind).toBe("buy");
    const buyRes = applyAction(
      rollRes.state,
      seat,
      { type: "Buy", level: 0 },
      { now: 3_000 },
    );
    expect(buyRes.ok).toBe(true);
    if (!buyRes.ok) return;
    expect(getProperty(buyRes.state, 3)?.extras?.rawLandReadyRound).toBe(
      1 + P.zoningWaitRounds,
    );
    // Once round 3 arrives, player can zone it and unlock building.
    const readyState: GameState = {
      ...buyRes.state,
      round: 3,
      activeSeat: seat,
      pending: { kind: "roll", seat, deadline: 10_000 },
    };
    const zoneCost = playgroundEstateCost(readyState, seat, "zone");
    expect(zoneCost).toBe(P.zoningFee);
    const zoned = applyAction(
      readyState,
      seat,
      { type: "PlaygroundEstate", kind: "zone", tile: 3 },
      { now: 4_000 },
    );
    expect(zoned.ok).toBe(true);
    if (!zoned.ok) return;
    expect(
      getProperty(zoned.state, 3)?.extras?.rawLandReadyRound,
    ).toBeUndefined();
  });

  it("Rule 39 (Hot Cash Loan): lends 100k immediately and repays with interest after 2 laps", () => {
    const state = startMatch(["hotLoan"]);
    const seat = state.activeSeat;
    const before = getPlayer(state, seat).cash;
    const borrowed = applyAction(
      state,
      seat,
      { type: "TakeHotLoan" },
      { now: 2_000 },
    );
    expect(borrowed.ok).toBe(true);
    if (!borrowed.ok) return;
    expect(getPlayer(borrowed.state, seat).cash).toBe(
      before + P.hotLoanPrincipal,
    );
    expect(getPlayer(borrowed.state, seat).extras?.hotLoan).toEqual({
      owed: 140_000,
      dueLap: 2,
    });
    expect(
      legalActions(borrowed.state, seat).some((a) => a.type === "TakeHotLoan"),
    ).toBe(false);
  });

  it("Rule 40 (50-Card Playground Deck): resolves all 50 cards cleanly with strict money conservation and replay parity", () => {
    const base = startMatch(["playgroundEvents", "careers", "bankLoans"]);
    const s0 = base.turnOrder[0];
    const s1 = base.turnOrder[1];
    const s2 = base.turnOrder[2];
    let fixture = setCareer(
      setCareer(setCareer(base, s0, "ai_founder"), s1, "lawyer"),
      s2,
      "contractor",
    );
    // Seed rich board state (cities, built houses, hotels, resorts, debt, lease) so every card activates real logic.
    fixture = withOwned(fixture, s0, cities[0], 0);
    fixture = withOwned(fixture, s0, cities[1], 2);
    fixture = withOwned(fixture, s0, cities[2], 4);
    fixture = withOwned(fixture, s0, resorts[0], 0);
    fixture = withOwned(fixture, s1, cities[3], 0);
    fixture = withOwned(fixture, s1, cities[4], 2);
    fixture = withOwned(fixture, s2, cities[5], 1);
    fixture = {
      ...fixture,
      pending: { kind: "roll", seat: s0, deadline: 50_000 },
      players: fixture.players.map((p) =>
        p.seat === s1
          ? {
              ...p,
              buildLoan: {
                tile: cities[4],
                principal: 100_000,
                owed: 110_000,
                rate: 10,
                dueLap: 3,
              },
            }
          : p,
      ),
      properties: fixture.properties.map((prop) =>
        prop.tile === cities[0]
          ? {
              ...prop,
              extras: {
                ...prop.extras,
                tenant: { seat: s2, untilRound: 5 },
              },
            }
          : prop.tile === cities[3]
            ? { ...prop, extras: { ...prop.extras, vacantLaps: 4 } }
            : prop,
      ),
    };

    const initialTotal = totalCashAndBank(fixture);
    expect(PLAYGROUND_CARDS).toHaveLength(50);

    for (let i = 0; i < PLAYGROUND_CARDS.length; i++) {
      const expected = PLAYGROUND_CARDS[i];
      const res = applyAction(
        fixture,
        s0,
        { type: "DrawPlaygroundCard" },
        { now: 5_000 + i * 100, chanceEntropy: [i, 4, 3, 2, 1] },
      );
      expect(res.ok, `Card #${i + 1} (${expected}) failed`).toBe(true);
      if (!res.ok) continue;
      expect(res.state.economy?.lastPlaygroundCard?.card).toBe(expected);
      expect(
        totalCashAndBank(res.state),
        `Money leak on card ${expected}`,
      ).toBe(initialTotal);
      // Replay every emitted event through pure applyEvent reducer and compare public state.
      let replayed = toPublic(fixture);
      for (const ev of res.events) replayed = applyEvent(replayed, ev);
      expect(replayed, `Replay mismatch on card ${expected}`).toEqual(
        toPublic(res.state),
      );
    }
  });

  it("Rule 40 subset (playgroundCards): draws only ticked cards and hides Draw when empty", () => {
    const custom = createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        extraRules: ["playgroundEvents"],
        playgroundCards: ["streetFestival", "globalFund"],
      },
      SEATS,
      7,
      { now: 1_000 },
    ).state;
    const seat = custom.activeSeat;
    const first = applyAction(
      custom,
      seat,
      { type: "DrawPlaygroundCard" },
      { now: 2_000, chanceEntropy: [0] },
    );
    expect(first.ok).toBe(true);
    if (first.ok)
      expect(first.state.economy?.lastPlaygroundCard?.card).toBe(
        "streetFestival",
      );
    const second = applyAction(
      custom,
      seat,
      { type: "DrawPlaygroundCard" },
      { now: 2_000, chanceEntropy: [1] },
    );
    expect(second.ok).toBe(true);
    if (second.ok)
      expect(second.state.economy?.lastPlaygroundCard?.card).toBe("globalFund");

    const emptyDeck = createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        extraRules: ["playgroundEvents"],
        playgroundCards: [],
      },
      SEATS,
      7,
      { now: 1_000 },
    ).state;
    expect(
      legalActions(emptyDeck, emptyDeck.activeSeat).some(
        (action) => action.type === "DrawPlaygroundCard",
      ),
    ).toBe(false);
  });

  it("Career-to-Playground defaults cover all 50 cards and all 20 professions cleanly", () => {
    expect(Object.keys(PLAYGROUND_CARD_CAREERS)).toHaveLength(50);
    for (const card of PLAYGROUND_CARDS) {
      expect(PLAYGROUND_CARD_CAREERS[card].length).toBeGreaterThan(0);
    }
    for (const career of CAREERS) {
      const matched = compatiblePlaygroundCards([career]);
      expect(matched.length).toBeGreaterThanOrEqual(3);
    }
    expect(compatiblePlaygroundCards([])).toEqual([]);
    const insurerCards = compatiblePlaygroundCards(["insurer"]);
    expect(insurerCards).toEqual<PlaygroundCardId[]>([
      "fireIncident",
      "propertyInsurance",
      "floodDisaster",
    ]);
  });
});
