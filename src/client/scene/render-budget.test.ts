import { describe, expect, it } from "vitest";
import { FramePacer, WINDOW_FRAMES, windowIsSlow } from "./render-budget.js";

const window = (gap: (index: number) => number) =>
  Array.from({ length: WINDOW_FRAMES }, (_, index) => gap(index));

/** Feeds steady gaps and returns how often the pacer asked to step down. */
function run(pacer: FramePacer, start: number, gaps: readonly number[]) {
  let now = start;
  let steps = 0;
  for (const gap of gaps) {
    now += gap;
    if (pacer.add(now, gap)) steps += 1;
  }
  return { now, steps };
}

describe("windowIsSlow", () => {
  it("accepts a display at its own steady pace", () => {
    for (const hz of [30, 60, 90, 120, 144])
      expect(windowIsSlow(window(() => 1000 / hz))).toBe(false);
  });

  it("accepts a few missed frames", () => {
    expect(windowIsSlow(window((i) => (i % 10 ? 16.7 : 33.3)))).toBe(false);
  });

  it("flags a 60 Hz display that misses every other frame", () => {
    expect(windowIsSlow(window((i) => (i % 2 ? 16.7 : 33.3)))).toBe(true);
  });

  it("flags a machine that never reaches 25 frames per second", () => {
    expect(windowIsSlow(window(() => 50))).toBe(true);
  });

  it("has no opinion without frames", () => {
    expect(windowIsSlow([])).toBe(false);
  });
});

describe("FramePacer", () => {
  const slow = (count: number) => Array.from({ length: count }, () => 50);

  it("ignores the warm-up, then needs two slow windows", () => {
    const pacer = new FramePacer();
    const warmUp = run(pacer, 0, slow(61));
    expect(warmUp.steps).toBe(0);
    const first = run(pacer, warmUp.now, slow(WINDOW_FRAMES));
    expect(first.steps).toBe(0);
    expect(run(pacer, first.now, slow(WINDOW_FRAMES)).steps).toBe(1);
  });

  it("forgives a slow window followed by a smooth one", () => {
    const pacer = new FramePacer();
    let { now } = run(pacer, 0, slow(61));
    for (let round = 0; round < 4; round++) {
      const bad = run(pacer, now, slow(WINDOW_FRAMES));
      const good = run(
        pacer,
        bad.now,
        window(() => 16),
      );
      expect(bad.steps + good.steps).toBe(0);
      now = good.now;
    }
  });

  it("does not count a hidden tab as a slow frame", () => {
    const pacer = new FramePacer();
    expect(
      run(
        pacer,
        0,
        Array.from({ length: 400 }, () => 1000),
      ).steps,
    ).toBe(0);
  });
});
