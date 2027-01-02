import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import type { PublicState } from "../../shared/engine/index.js";
import { useReducedMotion } from "../director/director.js";
import { watchPace } from "./pace.js";
import {
  FramePacer,
  getRenderBudget,
  lowerRenderBudget,
} from "./render-budget.js";

/** Accept a display frame this much early rather than wait for the next one. */
const FRAME_TOLERANCE_MS = 4;

/**
 * Whether the board's idle life plays: the town's traffic and rides, the
 * stadium's trophy and the airport. It only plays during a match; lobby
 * previews, low graphics, reduced motion and hidden tabs keep the board still,
 * so an idle page never keeps rendering. While it plays, this one driver keeps
 * the demand-rendered canvas ticking for every ambient component.
 */
export function useAmbientMotion({
  state,
  preview = false,
  lowGraphics = false,
}: {
  state: PublicState | null;
  preview?: boolean;
  lowGraphics?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const { invalidate } = useThree();
  const [visible, setVisible] = useState(
    () => document.visibilityState !== "hidden",
  );
  useEffect(() => {
    const changed = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  const animated =
    !reducedMotion &&
    !lowGraphics &&
    !preview &&
    state?.status === "active" &&
    state.pause?.kind !== "paused" &&
    visible;
  useEffect(() => {
    if (!animated) {
      // One last frame settles everything in its still pose.
      invalidate();
      return;
    }
    // Following the display keeps the pace even: a timer drifts against the
    // refresh and doubles up some frames. It also shows when frames are missed:
    // the pacer lowers the resolution, the watch eases off a city's shading.
    const pacer = new FramePacer();
    const watch = watchPace();
    let previous = performance.now();
    let drawn = 0;
    let request = requestAnimationFrame(function tick(now) {
      request = requestAnimationFrame(tick);
      watch(now);
      if (pacer.add(now, now - previous)) lowerRenderBudget();
      previous = now;
      if (now - drawn < getRenderBudget().ambientMs - FRAME_TOLERANCE_MS)
        return;
      drawn = now;
      invalidate();
    });
    return () => cancelAnimationFrame(request);
  }, [animated, invalidate]);
  return animated;
}
