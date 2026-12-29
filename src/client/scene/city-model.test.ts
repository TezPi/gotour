import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getBoard } from "../../shared/board/index.js";
import { cityPiece, driven, wrapRoad } from "./CityModel.js";
import { WIDE_SHADOW } from "./soft-shadow.js";

describe("city traffic", () => {
  it("drives one axis at a time, so nobody meets at a crossing", () => {
    let last = [0, 0];
    const moved = [false, false];
    for (let seconds = 0; seconds < 64; seconds += 0.25) {
      const now = [driven(seconds, 0), driven(seconds, 1)];
      const moving = now.map((at, axis) => wrapRoad(at - last[axis]) !== 0);
      expect(moving[0] && moving[1]).toBe(false);
      for (const axis of [0, 1]) moved[axis] ||= moving[axis];
      last = now;
    }
    expect(moved).toEqual([true, true]);
  });

  it("parks every car where the design has it", () => {
    for (const home of [-9.3, -2.9, 0, 6.5])
      for (const axis of [0, 1] as const)
        expect(wrapRoad(home + driven(0, axis))).toBeCloseTo(home);
    expect(Math.abs(wrapRoad(driven(15.999, 0)))).toBeLessThan(0.01);
  });
});

it("stands a model on every special tile", () => {
  for (const boardSize of [32, 40, 48] as const) {
    const pieces = getBoard({ boardRule: "country", boardSize }).map((tile) =>
      cityPiece(tile, boardSize),
    );
    expect(new Set(pieces)).toEqual(
      new Set(
        [null, "start", "island", "arena", "airport", "wheel", "chest"].concat([
          "safe",
          "spa0",
          "spa1",
          "spa3",
        ]),
      ),
    );
  }
});

it("gives the wide city shadow more taps than Three's own filter", () => {
  expect(THREE.ShaderChunk.shadowmap_pars_fragment).toContain(
    `shadowRadius > ${WIDE_SHADOW}.0 ? 20 : 5`,
  );
});
