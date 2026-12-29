import { expect, it } from "vitest";
import { strain, watchPace } from "./pace.js";

it("eases off only while frames keep coming too slowly", () => {
  let now = 0;
  const run = (watch: (now: number) => void, ms: number, frames: number) => {
    for (let i = 0; i < frames; i++) {
      now += ms;
      watch(now);
    }
  };
  const watch = watchPace();
  run(watch, 1000 / 60, 400);
  // Frames of a board that draws on demand are far apart.
  run(watch, 900, 400);
  expect(strain.level).toBe(0);
  run(watch, 30, 100);
  expect(strain.level).toBe(1);
  run(watch, 30, 400);
  expect(strain.level).toBe(2);
});
