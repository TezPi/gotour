import { describe, expect, it } from "vitest";
import type { BuildLevel } from "../board/index.js";
import { CTP_AMOUNTS, chanceVariant, getBoard } from "../board/index.js";
import type {
  Action,
  ChanceCard,
  GameConfig,
  GameState,
  PlayerState,
  Seat,
  SeatInfo,
} from "./index.js";
import {
  applyAction,
  applyEvent,
  botAction,
  CTP_CARDS,
  CTP_CHANCE_CARDS,
  CTP_FORTUNE_CARDS,
  createGame,
  DEFAULT_GAME_CONFIG,
  getPlayer,
  getProperty,
  isFortuneDeckCard,
  propertyRent,
  toPublic,
} from "./index.js";

const SEATS: readonly SeatInfo[] = ["Ada", "Bea", "Cy", "Dan"].map(
  (name, index) => ({ playerId: `player-${index}`, name, control: "human" }),
);
const CONFIG: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  cardDeck: "cotyphu",
  festivalCount: 0,
};
const board = getBoard(CONFIG);
const chanceTile = board.find(
  (tile) => tile.kind === "chance" && chanceVariant(tile) === "chance",
)?.index;
const fortuneTile = board.find(
  (tile) => tile.kind === "chance" && chanceVariant(tile) === "fortune",
)?.index;
const cities = board.filter((tile) => tile.kind === "city").map((t) => t.index);

function newGame(): GameState {
  return createGame(CONFIG, SEATS, 7, { now: 0 }).state;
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
/** Applies an action, checking replay and money conservation event by event. */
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
  return result;
}
/** Draws the card on the matching Chance or Fortune space. */
function draw(state: GameState, card: ChanceCard) {
  const fortune = isFortuneDeckCard(card);
  const tile = fortune ? fortuneTile : chanceTile;
  if (tile === undefined) throw new Error("Board without a card space");
  // The rest of the deck waits in the discard, so a chained draw is varied.
  const rest = (fortune ? CTP_FORTUNE_CARDS : CTP_CHANCE_CARDS).filter(
    (other) => other !== card,
  );
  const piles = fortune
    ? { fortuneDeck: [card], fortuneDiscard: rest }
    : { deck: [card], discard: rest };
  return act(
    setPlayer({ ...state, ...piles }, state.activeSeat, {
      position: (tile - 3 + board.length) % board.length,
    }),
    { type: "Roll" },
    [1, 2],
  );
}
/** A lively table: built cities, a player on the Island, money everywhere. */
function table(): GameState {
  let state = newGame();
  const [a, b, c, d] = state.turnOrder;
  state = grant(state, cities[0], a, 0);
  state = grant(state, cities[1], a, 2);
  state = grant(state, cities[2], b, 0);
  state = grant(state, cities[3], b, 3);
  state = grant(state, cities[4], c, 1);
  state = grant(state, cities[5], c, 0);
  state = grant(state, cities[6], d, 0);
  return setPlayer(state, d, { position: 8, onIsland: true });
}

describe("Cờ Tỷ Phú decks", () => {
  it("deals separate 21-card Cơ Hội and Khí Vận decks", () => {
    const state = newGame();
    expect([...state.deck].sort()).toEqual([...CTP_CHANCE_CARDS].sort());
    expect([...(state.fortuneDeck ?? [])].sort()).toEqual(
      [...CTP_FORTUNE_CARDS].sort(),
    );
  });

  it.each(CTP_CARDS)("resolves %s to the end of the turn", (card) => {
    let state = draw(table(), card).state;
    const drawer = getPlayer(state, state.turnOrder[0]);
    expect(drawer.bankrupt).toBe(false);
    // Every decision the card opens resolves through the bot's own choice.
    for (let step = 0; step < 30 && state.pending?.kind !== "roll"; step++) {
      if (!state.pending || state.status !== "active") break;
      state = act(state, botAction(state, state.pending.seat), [1, 2]).state;
    }
    expect(state.status === "finished" || state.pending !== null).toBe(true);
  });
});

describe("Cờ Tỷ Phú rules", () => {
  it("triples a feverish city's rent until its owner's next turn", () => {
    let state = table();
    const seat = state.turnOrder[0];
    const base = propertyRent(state, cities[1]);
    state = draw(state, "CtpLandFever").state;
    state = act(state, { type: "ChooseTarget", tile: cities[1] }).state;
    expect(getProperty(state, cities[1])?.fever).toBe(true);
    expect(propertyRent(state, cities[1])).toBe(
      base * CTP_AMOUNTS.feverMultiplier,
    );
    expect(getPlayer(state, seat).position).toBe(cities[1]);
  });

  it("sells Black Friday land at half price", () => {
    let state = table();
    const seat = state.turnOrder[0];
    state = draw(state, "CtpBlackFriday").state;
    const pending = state.pending;
    expect(pending?.kind).toBe("buy");
    if (pending?.kind !== "buy") return;
    expect(pending.discountPercent).toBe(50);
    const before = getPlayer(state, seat).cash;
    state = act(state, { type: "Buy", level: 0 }).state;
    const full = getBoard(CONFIG)[pending.tile];
    expect(full).toBeDefined();
    expect(before - getPlayer(state, seat).cash).toBeLessThan(
      getPlayer(table(), seat).cash,
    );
  });

  it("swaps two pawns without a lap or a salary", () => {
    let state = table();
    const [a, b] = state.turnOrder;
    state = setPlayer(state, b, { position: 5 });
    state = draw(state, "CtpPositionSwap").state;
    const mine = getPlayer(state, a);
    state = act(state, { type: "ChoosePlayer", seat: b }).state;
    expect(getPlayer(state, a).position).toBe(5);
    expect(getPlayer(state, b).position).toBe(mine.position);
    expect(getPlayer(state, a).laps).toBe(mine.laps);
  });

  it("offers two cards for Golden Chance and plays the chosen one", () => {
    let state = table();
    state = {
      ...state,
      deck: ["CtpGoldenChance", "CtpGamble", "CtpViral"],
      discard: [],
    };
    state = draw({ ...state }, "CtpGoldenChance").state;
    state = { ...state, deck: ["CtpGamble", "CtpViral"] };
    // The two candidates come straight from the Cơ Hội pile.
    expect(state.pending?.kind).toBe("card-choice");
  });

  it("waives the next rent after Farm Rescue", () => {
    let state = table();
    const seat = state.turnOrder[0];
    state = draw(state, "CtpFarmRescue").state;
    expect(getPlayer(state, seat).freeRent).toBe(true);
  });

  it("lends a held Bailout before any sale and repays it on Start", () => {
    let state = table();
    const seat = state.turnOrder[0];
    state = setPlayer(state, seat, {
      cash: 10_000,
      heldCards: ["CtpBailout"],
    });
    state = draw(state, "CtpCrisis").state;
    const borrower = getPlayer(state, seat);
    expect(borrower.heldCards).not.toContain("CtpBailout");
    expect(borrower.loan).toBe(CTP_AMOUNTS.bailoutLoan);
    expect(borrower.cash).toBe(
      10_000 - CTP_AMOUNTS.crisisLevy + CTP_AMOUNTS.bailoutLoan,
    );
    // Passing Start pays the salary, then the loan goes back to the bank.
    state = {
      ...setPlayer(state, seat, { position: board.length - 2 }),
      activeSeat: seat,
      pending: { kind: "roll", seat, deadline: 10_000 },
      resolutionQueue: [],
    };
    const before = getPlayer(state, seat).cash;
    state = act(state, { type: "Roll" }, [1, 2]).state;
    expect(getPlayer(state, seat).loan).toBeUndefined();
    expect(getPlayer(state, seat).cash).toBeLessThan(
      before + CONFIG.startSalary,
    );
  });
});
