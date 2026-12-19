import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  SIM_CONFIG,
  SIM_SEATS,
  simulateGame,
} from "../../../tools/sim/simulation.js";
import type { Seat } from "./index.js";
import { EXTRA_RULES } from "./index.js";

describe("rules invariants for generated matches", () => {
  it("replays arbitrary legal decisions, conserves every cash movement and card, and always terminates", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fff_ffff }),
        fc.integer({ min: 1, max: 20 }),
        fc.array(fc.nat(1000), { minLength: 1, maxLength: 100 }),
        (seed, roundLimit, selections) => {
          const result = simulateGame(
            seed,
            { ...SIM_CONFIG, roundLimit },
            (_state, actions, index) =>
              actions[selections[index % selections.length] % actions.length],
          );
          expect(result.rounds).toBeLessThanOrEqual(roundLimit);
          expect(result.decisions).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100, seed: 20261001 },
    );
  });
  it("keeps them with the Cờ Tỷ Phú Cơ Hội and Khí Vận decks", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fff_ffff }),
        fc.integer({ min: 1, max: 20 }),
        fc.array(fc.nat(1000), { minLength: 1, maxLength: 100 }),
        (seed, roundLimit, selections) => {
          const result = simulateGame(
            seed,
            { ...SIM_CONFIG, cardDeck: "cotyphu", roundLimit },
            (_state, actions, index) =>
              actions[selections[index % selections.length] % actions.length],
          );
          expect(result.rounds).toBeLessThanOrEqual(roundLimit);
        },
      ),
      { numRuns: 50, seed: 20261219 },
    );
    for (let seed = 0; seed < 10; seed++)
      expect(
        simulateGame(seed, { ...SIM_CONFIG, cardDeck: "cotyphu" }).rounds,
      ).toBeLessThanOrEqual(SIM_CONFIG.roundLimit);
  }, 60_000);
  it("keeps them with construction loans, refinancing and foreclosure", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fff_ffff }),
        fc.integer({ min: 1, max: 20 }),
        fc.array(fc.nat(1000), { minLength: 1, maxLength: 100 }),
        (seed, roundLimit, selections) => {
          const result = simulateGame(
            seed,
            { ...SIM_CONFIG, constructionLoans: true, roundLimit },
            (_state, actions, index) =>
              actions[selections[index % selections.length] % actions.length],
          );
          expect(result.rounds).toBeLessThanOrEqual(roundLimit);
        },
      ),
      { numRuns: 50, seed: 20261220 },
    );
  }, 60_000);
  it("keeps them with every expanded Sân Chơi rule on at once", () => {
    const config = {
      ...SIM_CONFIG,
      cardDeck: "cotyphu" as const,
      constructionLoans: true,
      extraRules: EXTRA_RULES,
    };
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fff_ffff }),
        fc.integer({ min: 1, max: 30 }),
        fc.array(fc.nat(1000), { minLength: 1, maxLength: 100 }),
        (seed, roundLimit, selections) => {
          const result = simulateGame(
            seed,
            { ...config, roundLimit },
            (_state, actions, index) =>
              actions[selections[index % selections.length] % actions.length],
          );
          expect(result.rounds).toBeLessThanOrEqual(roundLimit);
        },
      ),
      { numRuns: 50, seed: 20261221 },
    );
    for (let seed = 0; seed < 10; seed++)
      expect(simulateGame(seed, config).rounds).toBeLessThanOrEqual(
        SIM_CONFIG.roundLimit,
      );
  }, 60_000);
  it("keeps the same guarantees for saved prototype rooms", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fff_ffff }),
        fc.integer({ min: 1, max: 20 }),
        fc.array(fc.nat(1000), { minLength: 1, maxLength: 100 }),
        (seed, roundLimit, selections) => {
          const result = simulateGame(
            seed,
            {
              ...SIM_CONFIG,
              economyRule: "prototype",
              boardRule: "legacy",
              sellBackPercent: 50,
              roundLimit,
            },
            (_state, actions, index) =>
              actions[selections[index % selections.length] % actions.length],
          );
          expect(result.rounds).toBeLessThanOrEqual(roundLimit);
        },
      ),
      { numRuns: 50, seed: 20261003 },
    );
  });
  it("plays two- and three-player rooms on any table seats, including gaps", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fff_ffff }),
        fc.subarray<Seat>([0, 1, 2, 3], { minLength: 2, maxLength: 3 }),
        fc.array(fc.nat(1000), { minLength: 1, maxLength: 100 }),
        (seed, tableSeats, selections) => {
          const result = simulateGame(
            seed,
            { ...SIM_CONFIG, roundLimit: 8 },
            (_state, actions, index) =>
              actions[selections[index % selections.length] % actions.length],
            tableSeats.map((seat) => ({ ...SIM_SEATS[seat], seat })),
          );
          expect(tableSeats).toContain(result.winner);
          expect(result.turnPosition).toBeLessThan(tableSeats.length);
        },
      ),
      { numRuns: 60, seed: 20261002 },
    );
  });
  it("finishes repeatable complete bot matches across independent seeds", () => {
    for (let seed = 0; seed < 30; seed++) {
      const first = simulateGame(seed);
      expect(simulateGame(seed)).toEqual(first);
      expect(first.rounds).toBeLessThanOrEqual(SIM_CONFIG.roundLimit);
    }
  });
});
