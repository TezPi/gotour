import { describe, expect, it } from "vitest";
import type { BuildLevel } from "../board/index.js";
import { getBoard, LOAN_RULES } from "../board/index.js";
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
  createGame,
  DEFAULT_GAME_CONFIG,
  getPlayer,
  getProperty,
  legalActions,
  maxBuildLevel,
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
