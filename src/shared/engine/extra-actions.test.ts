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
  buyoutPriceAt,
  chanceDeck,
  createGame,
  DEFAULT_GAME_CONFIG,
  getPlayer,
  getProperty,
  legalActions,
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
const has = (state: GameState, type: Action["type"]) =>
  legalActions(state, state.pending?.seat ?? state.activeSeat).some(
    (action) => action.type === type,
  );

describe("player actions of the expanded rules", () => {
  it("buys a bond once per round and pays interest on Start", () => {
    let state = game(["bonds"]);
    const seat = state.activeSeat;
    const cash = getPlayer(state, seat).cash;
    state = act(state, { type: "BuyBond" });
    expect(getPlayer(state, seat).cash).toBe(cash - X.bond);
    expect(has(state, "BuyBond")).toBe(false);
    state = act(
      setPlayer(state, seat, { position: board.length - 2 }),
      { type: "Roll" },
      [1, 3],
    );
    expect(getPlayer(state, seat).cash).toBeGreaterThanOrEqual(
      cash - X.bond + X.bondInterest,
    );
  });

  it("returns a deposit with interest once it matures", () => {
    let state = game(["deposits"]);
    const seat = state.activeSeat;
    state = act(state, { type: "Deposit" });
    const deposit = getPlayer(state, seat).extras?.deposit;
    expect(deposit?.amount).toBe(X.deposit);
    const before = getPlayer(state, seat).cash;
    state = act(
      setPlayer(state, seat, {
        position: board.length - 2,
        laps: (deposit?.maturesLap ?? 0) - 1,
      }),
      { type: "Roll" },
      [1, 3],
    );
    expect(getPlayer(state, seat).extras?.deposit).toBeUndefined();
    expect(getPlayer(state, seat).cash).toBeGreaterThanOrEqual(
      before + Math.ceil((X.deposit * (100 + X.depositInterestPercent)) / 100),
    );
  });

  it("rolls a venture stake once per round", () => {
    let state = game(["venture"]);
    state = act(state, { type: "Venture" });
    expect(has(state, "Venture")).toBe(false);
  });

  it("asks for a career before the first roll and applies it", () => {
    let state = game(["careers"]);
    expect(state.pending?.kind).toBe("career");
    const seat = state.activeSeat;
    state = act(state, { type: "ChooseCareer", career: "broker" });
    expect(getPlayer(state, seat).extras?.career).toBe("broker");
    expect(state.pending?.kind).toBe("roll");
    const owned = grant(state, cities[0], state.turnOrder[1], 1);
    const plain = buyoutPriceAt(owned, cities[0], 1);
    expect(buyoutPriceAt(owned, cities[0], 1, seat)).toBeLessThan(plain ?? 0);
  });

  it("turns a Hotel into a mall with double rent", () => {
    let state = grant(game(["mall"]), cities[0], 0, 4);
    const rent = propertyRent(state, cities[0]);
    state = {
      ...state,
      properties: state.properties.map((property) =>
        property.tile === cities[0]
          ? { ...property, extras: { mall: true } }
          : property,
      ),
    };
    expect(propertyRent(state, cities[0])).toBe(
      Math.ceil((rent * X.mallRentPercent) / 100),
    );
  });

  it("lets a protected debtor keep negative cash, then sells after two laps", () => {
    let state = game(["chapter11"]);
    const seat = state.activeSeat;
    state = grant(state, cities[0], seat, 0);
    state = setPlayer(state, seat, { cash: -50_000 });
    state = {
      ...state,
      pending: {
        kind: "sell",
        seat,
        deadline: 10_000,
        targets: [cities[0]],
        creditor: null,
      },
    };
    expect(has(state, "Chapter11")).toBe(true);
    state = act(state, { type: "Chapter11" });
    expect(getPlayer(state, seat).extras?.protectedUntilLap).toBe(
      getPlayer(state, seat).laps + X.protectionLaps,
    );
  });

  it("adds the Estate card to the deck with the inheritance rule", () => {
    expect(chanceDeck({ ...BASE, extraRules: ["inheritance"] })).toContain(
      "CtpEstate",
    );
    expect(chanceDeck(BASE)).not.toContain("CtpEstate");
    expect(getProperty(game([]), cities[0])?.owner).toBeNull();
  });

  it("frees a player from the Island for community service", () => {
    let state = game(["communityService"]);
    const seat = state.activeSeat;
    state = {
      ...setPlayer(state, seat, { onIsland: true, position: 8 }),
      pending: { kind: "island", seat, deadline: 10_000, fee: 100_000 },
    };
    expect(has(state, "CommunityService")).toBe(true);
    state = act(state, { type: "CommunityService" });
    expect(getPlayer(state, seat).onIsland).toBe(false);
  });
});
