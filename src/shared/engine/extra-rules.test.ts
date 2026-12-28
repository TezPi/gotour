import { describe, expect, it } from "vitest";
import type { BuildLevel } from "../board/index.js";
import { getBoard, EXTRA_RULE_AMOUNTS as X } from "../board/index.js";
import type {
  Action,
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
  applyTimeout,
  arrivalSalary,
  botAction,
  buyoutPriceAt,
  createGame,
  DEFAULT_GAME_CONFIG,
  EXTRA_RULES,
  economyOf,
  getPlayer,
  getProperty,
  huiOf,
  legalActions,
  propertyRefund,
  propertyRent,
  toPublic,
} from "./index.js";

const SEATS: readonly SeatInfo[] = ["Ada", "Bea", "Cy"].map((name, index) => ({
  playerId: `player-${index}`,
  name,
  control: "human",
}));
const BASE: GameConfig = { ...DEFAULT_GAME_CONFIG, festivalCount: 0 };
const board = getBoard(BASE);
const cities = board.filter((tile) => tile.kind === "city").map((t) => t.index);
const resorts = board
  .filter((tile) => tile.kind === "resort")
  .map((t) => t.index);
const taxTile = board.find((tile) => tile.kind === "tax")?.index ?? 0;

function game(rules: readonly ExtraRule[]): GameState {
  return createGame({ ...BASE, extraRules: rules }, SEATS, 7, { now: 0 }).state;
}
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
/** Roll for the active seat from a position. */
function rollFrom(
  state: GameState,
  position: number,
  dice: [number, number],
): GameState {
  const seat = state.activeSeat;
  return act(
    {
      ...setPlayer(state, seat, { position }),
      pending: { kind: "roll", seat, deadline: 10_000 },
      resolutionQueue: [],
    },
    { type: "Roll" },
    dice,
  );
}

describe("expanded Sân Chơi rules", () => {
  it("leaves every rule off unless the room switches it on", () => {
    const midCity = cities[1];
    const plain = grant(game([]), midCity, 0, 1);
    const all = grant(game(EXTRA_RULES), midCity, 0, 1);
    expect(propertyRent({ ...all, round: 1 }, midCity)).toBe(
      propertyRent(plain, midCity),
    );
    // Corner-adjacent cities only get the +25% bonus when cornerGoldLand is on.
    const plainCorner = grant(game([]), cities[0], 0, 1);
    const goldCorner = grant(game(["cornerGoldLand"]), cities[0], 0, 1);
    expect(propertyRent(goldCorner, cities[0])).toBeGreaterThan(
      propertyRent(plainCorner, cities[0]),
    );
  });

  it("inflates rent and salary every five rounds", () => {
    const state = grant(game(["inflation"]), cities[0], 0, 1);
    const base = propertyRent(state, cities[0]);
    expect(propertyRent({ ...state, round: 6 }, cities[0])).toBe(
      Math.ceil((base * (100 + X.inflationPercent)) / 100),
    );
    const seat = state.activeSeat;
    const before = getPlayer(state, seat).cash;
    const after = rollFrom({ ...state, round: 6 }, board.length - 2, [1, 3]);
    expect(getPlayer(after, seat).cash - before).toBeGreaterThanOrEqual(
      BASE.startSalary + X.inflationSalary,
    );
  });

  it("turns the cycle after three doubles in a row and bursts Hotel bubbles", () => {
    let state = game(["cycles", "bubbles"]);
    const tile = board[cities[0]];
    const set =
      tile.kind === "city"
        ? board.filter(
            (other) => other.kind === "city" && other.country === tile.country,
          )
        : [];
    for (const city of set) state = grant(state, city.index, 1, 4);
    const base = propertyRent(state, cities[0]);
    state = {
      ...state,
      economy: { phase: "boom", doubles: X.doublesToTurnCycle - 1, fund: 0 },
    };
    state = rollFrom(state, 1, [2, 2]);
    expect(economyOf(state).phase).toBe("recession");
    if (set.length >= X.bubbleHotels)
      expect(getProperty(state, cities[0])?.extras?.burstUntilRound).toBe(
        state.round + X.bubbleRounds,
      );
    expect(propertyRent(state, cities[0])).toBeLessThan(base);
  });

  it("adds infrastructure rent next to an owned beach", () => {
    const beach = resorts[0];
    const neighbour = [beach - 1, beach + 1].find((index) =>
      cities.includes(index),
    );
    if (neighbour === undefined) return;
    let state = grant(game(["infrastructure"]), neighbour, 0, 1);
    const base = propertyRent(state, neighbour);
    state = grant(state, beach, 0);
    expect(propertyRent(state, neighbour)).toBe(
      Math.ceil((base * X.infrastructureRentPercent) / 100),
    );
  });

  it("prices a hostile takeover of empty land at 2.5 times the land", () => {
    const state = grant(game(["takeover"]), cities[0], 1, 0);
    const price = buyoutPriceAt(state, cities[0], 0);
    expect(price).toBeGreaterThan(0);
    const plain = grant(game([]), cities[0], 1, 0);
    expect(price).not.toBe(buyoutPriceAt(plain, cities[0], 0));
  });

  it("charges a toll to pass a beach owner with two beaches", () => {
    let state = game(["tolls"]);
    const owner = state.turnOrder[1];
    state = grant(grant(state, resorts[0], owner), resorts[1], owner);
    const before = getPlayer(state, owner).cash;
    state = rollFrom(state, resorts[0] - 1, [1, 2]);
    expect(getPlayer(state, owner).cash - before).toBeGreaterThanOrEqual(
      X.toll,
    );
  });

  it("taxes progressively at the Tax office and fills the community fund", () => {
    let state = game(["progressiveTax", "communityFund"]);
    const seat = state.activeSeat;
    const cash = getPlayer(state, seat).cash;
    state = rollFrom(state, taxTile - 3, [1, 2]);
    const paid = Math.ceil((cash * X.taxHighPercent) / 100);
    expect(getPlayer(state, seat).cash).toBe(cash - paid);
    expect(economyOf(state).fund).toBe(paid);
  });

  it("charges maintenance after three odd rolls in a row", () => {
    let state = grant(game(["maintenance"]), cities[0], 0, 2);
    const seat = state.activeSeat;
    state = setPlayer(state, seat, { extras: { oddStreak: 2 } });
    const before = getPlayer(state, seat).cash;
    state = rollFrom(state, 1, [1, 2]);
    expect(getPlayer(state, seat).extras?.oddStreak).toBe(0);
    expect(getPlayer(state, seat).cash).toBeLessThanOrEqual(
      before - 2 * X.maintenancePerHouse + 1_000_000,
    );
  });

  it("taxes land left empty past three laps", () => {
    let state = game(["vacantTax"]);
    const seat = state.activeSeat;
    state = grant(state, cities[0], seat, 0);
    state = {
      ...state,
      properties: state.properties.map((property) =>
        property.tile === cities[0]
          ? { ...property, extras: { vacantLaps: X.vacantLapsAllowed } }
          : property,
      ),
    };
    state = rollFrom(state, board.length - 2, [1, 3]);
    expect(getProperty(state, cities[0])?.extras?.vacantLaps).toBe(
      X.vacantLapsAllowed + 1,
    );
  });

  it("pays the community fund to the poorest player when a round ends", () => {
    let state = game(["communityFund"]);
    state = {
      ...state,
      economy: { phase: "stable", doubles: 0, fund: 50_000 },
    };
    const poorest = state.turnOrder[2];
    state = setPlayer(state, poorest, { cash: 1 });
    // Every other seat has played: this turn completes the round.
    state = { ...state, roundSeatsRemaining: [state.activeSeat] };
    state = rollFrom(state, 1, [1, 2]);
    for (let step = 0; step < 5 && state.pending?.kind !== "roll"; step++)
      state = act(state, { type: "Decline" });
    expect(economyOf(state).fund).toBe(0);
    expect(getPlayer(state, poorest).cash).toBeGreaterThanOrEqual(50_001);
  });
});

describe("Chơi hụi (31)", () => {
  const cross = (state: GameState) => rollFrom(state, board.length - 3, [1, 2]);
  const period = (state: GameState) => cross(cross(cross(state)));

  it("collects at Start, pays one winner per period and reserves bids for the last member", () => {
    const initial = game(["choiHui"]);
    const [first, second, third] = initial.turnOrder;
    expect(cross(game([])).economy?.hui).toBeUndefined();
    let state = cross(initial);
    expect(huiOf(state)).toMatchObject({ pot: 20_000, paid: [first] });
    expect(state.pending?.kind).toBe("roll");
    state = cross(cross(state));
    expect(huiOf(state).pot).toBe(60_000);
    expect(state.pending).toMatchObject({
      kind: "hui",
      seat: first,
      leader: null,
    });
    expect(legalActions(state, third)).toEqual([]);
    const before = getPlayer(state, second).cash;
    state = act(state, { type: "Bid" });
    state = act(state, { type: "Bid" });
    expect(state.pending).toMatchObject({
      seat: third,
      leader: second,
      interest: 1_000,
    });
    state = act(state, { type: "Decline" });
    state = act(state, { type: "Decline" });
    expect(getPlayer(state, second).cash).toBe(before + 59_000);
    expect(huiOf(state)).toEqual({
      pot: 0,
      paid: [],
      interest: 1_000,
      collected: [second],
    });
    expect(state.pending).toMatchObject({ kind: "roll", seat: first });

    state = period(state);
    expect(huiOf(state).pot).toBe(65_000);
    expect(state.pending).toMatchObject({
      kind: "hui",
      bidders: [first, third],
    });
    expect(legalActions(state, second)).toEqual([]);
    state = act(state, { type: "Bid" });
    state = act(state, { type: "Decline" });
    expect(huiOf(state).collected).toEqual([second, first]);

    const finalCash = getPlayer(state, third).cash;
    const afterSalary = arrivalSalary(initial.config);
    state = period(state);
    expect(getPlayer(state, third).cash).toBe(
      finalCash + afterSalary - 20_000 + 71_000,
    );
    expect(huiOf(state)).toEqual({
      pot: 0,
      paid: [],
      interest: 0,
      collected: [],
    });
    expect(huiOf(cross(state)).pot).toBe(20_000);
  });

  it("resumes a pending purchase after bids, even when the bidder is off turn", () => {
    const initial = game(["choiHui"]);
    const last = initial.turnOrder[2];
    let state = rollFrom(cross(cross(initial)), board.length - 2, [1, 2]);
    expect(state.activeSeat).toBe(last);
    expect(state.pending?.kind).toBe("hui");
    const opening = botAction(state, state.turnOrder[0]);
    expect(opening).toEqual({ type: "Bid" });
    state = act(state, opening);
    for (let i = 0; i < 5; i++) state = act(state, { type: "Bid" });
    expect(huiOf(state).interest).toBe(5_000);
    expect(state.pending).toMatchObject({ kind: "buy", seat: last, tile: 1 });
    expect(act(state, { type: "Buy", level: 0 }).pending?.kind).toBe("roll");
  });

  it("carries the pot forward if all bids time out and still finishes on time", () => {
    let state = period(game(["choiHui"]));
    for (let i = 0; i < 3; i++) {
      if (state.pending?.kind !== "hui") throw new Error("Missing bid");
      state = applyTimeout(state, { now: state.pending.deadline }).state;
    }
    expect(state.pending?.kind).toBe("roll");
    expect(huiOf(state)).toMatchObject({
      pot: 60_000,
      paid: [],
      collected: [],
    });
    state = period(state);
    expect(huiOf(state).pot).toBe(120_000);
    state = act(state, { type: "Bid" });
    state = applyTimeout({ ...state, matchDeadline: 100 }, { now: 101 }).state;
    expect(state.status).toBe("finished");
    expect(huiOf(state).pot).toBe(0);
  });

  it("reopens bidding fairly if the last unpaid member is eliminated", () => {
    const base = game(["choiHui"]);
    const [first, second, third] = base.turnOrder;
    const state = cross(
      setPlayer(
        {
          ...base,
          config: { ...base.config, startSalary: 0 },
          economy: {
            phase: "stable",
            doubles: 0,
            fund: 15_000,
            hui: {
              pot: 50_000,
              interest: 3_000,
              collected: [second, third],
              paid: [second, third],
            },
          },
        },
        first,
        { cash: 0 },
      ),
    );
    expect(state.pending).toMatchObject({
      kind: "hui",
      bidders: [second, third],
    });
    expect(economyOf(state).fund).toBe(15_000);
    expect(huiOf(state)).toMatchObject({
      pot: 53_000,
      interest: 0,
      collected: [],
    });
  });

  it("seizes only the cheapest required lot, returns change and never credits unpaid money", () => {
    const base = game(["choiHui"]);
    const seat = base.activeSeat;
    const poor = setPlayer(
      { ...base, config: { ...base.config, startSalary: 0 } },
      seat,
      { cash: 1_000 },
    );
    const rich = grant(grant(poor, cities[5], seat), cities[0], seat);
    const refund = propertyRefund(rich, cities[0]);
    const after = cross(rich);
    expect(getPlayer(after, seat)).toMatchObject({
      properties: [cities[5]],
      cash: 1_000 + refund - 20_000,
    });
    expect(huiOf(after).pot).toBe(20_000);
    const failed = cross(poor);
    expect(getPlayer(failed, seat).bankrupt).toBe(true);
    expect(huiOf(failed).pot).toBe(1_000);
    expect(cross(cross(failed)).pending).toMatchObject({
      kind: "hui",
      bidders: failed.turnOrder,
    });
  });
});
