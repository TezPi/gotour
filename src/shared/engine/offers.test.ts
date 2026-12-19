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
  createGame,
  DEFAULT_GAME_CONFIG,
  getPlayer,
  getProperty,
  legalActions,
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
function propose(state: GameState, type: string): GameState {
  const offer = legalActions(state, state.activeSeat).find(
    (action) => action.type === "Propose" && action.offer.type === type,
  );
  if (!offer) throw new Error(`No ${type} offer`);
  return act(state, offer);
}

describe("offers and auctions of the expanded rules", () => {
  it("lends between players and takes the collateral on default", () => {
    let state = game(["p2pLending"]);
    state = grant(state, cities[0], state.activeSeat);
    const [borrower, lender] = [state.activeSeat, state.turnOrder[1]];
    state = propose(state, "loan");
    expect(state.pending).toMatchObject({ kind: "offer", seat: lender });
    const before = getPlayer(state, borrower).cash;
    state = act(state, { type: "AcceptOffer" });
    expect(getPlayer(state, borrower).cash).toBe(before + X.p2pPrincipal);
    expect(state.pending?.kind).toBe("roll");
    const loan = getPlayer(state, borrower).extras?.p2pLoan;
    expect(loan?.owed).toBe(X.p2pRepay);
    // Broke at the due lap: the collateral passes to the lender.
    state = act(
      setPlayer(state, borrower, {
        cash: -400_000,
        position: board.length - 2,
        laps: (loan?.dueLap ?? 0) - 1,
      }),
      { type: "Roll" },
      [1, 3],
    );
    expect(getProperty(state, cities[0])?.owner).toBe(lender);
  });

  it("shares rent with a joint venture partner", () => {
    let state = game(["jointVenture"]);
    state = grant(state, cities[0], state.activeSeat, 2);
    const partner = state.turnOrder[1];
    state = propose(state, "venture");
    state = act(state, { type: "AcceptOffer" });
    expect(getProperty(state, cities[0])?.extras?.partner).toBe(partner);
  });

  it("leases empty land to a tenant", () => {
    let state = game(["sublease"]);
    state = grant(state, cities[0], state.activeSeat);
    const tenant = state.turnOrder[1];
    state = propose(state, "lease");
    state = act(state, { type: "AcceptOffer" });
    expect(getProperty(state, cities[0])?.extras?.tenant?.seat).toBe(tenant);
  });

  it("forms an alliance between two players", () => {
    let state = game(["alliances"]);
    const [a, b] = state.turnOrder;
    state = propose(state, "alliance");
    state = act(state, { type: "AcceptOffer" });
    expect(getPlayer(state, a).extras?.ally).toBe(b);
    expect(getPlayer(state, b).extras?.ally).toBe(a);
  });

  it("returns to the proposer's roll when an offer is declined", () => {
    let state = game(["alliances"]);
    state = propose(state, "alliance");
    state = act(state, { type: "Decline" });
    expect(state.pending).toMatchObject({
      kind: "roll",
      seat: state.activeSeat,
    });
  });

  it("auctions a debtor's property to the highest bidder", () => {
    let state = game(["reverseAuction"]);
    const seller = state.activeSeat;
    state = grant(state, cities[0], seller, 1);
    state = {
      ...setPlayer(state, seller, { cash: -10_000 }),
      pending: {
        kind: "sell",
        seat: seller,
        deadline: 10_000,
        targets: [cities[0]],
        creditor: null,
      },
    };
    state = act(state, { type: "AuctionProperty", tile: cities[0] });
    expect(state.pending?.kind).toBe("auction");
    const bidder = state.pending?.seat as Seat;
    state = act(state, { type: "Bid" });
    // Everyone else drops out; the bidder wins.
    for (let step = 0; step < 4 && state.pending?.kind === "auction"; step++)
      state = act(state, { type: "Decline" });
    expect(getProperty(state, cities[0])?.owner).toBe(bidder);
    expect(getPlayer(state, seller).cash).toBeGreaterThan(-10_000);
  });
});
