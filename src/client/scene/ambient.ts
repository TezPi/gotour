import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import type { PublicState } from "../../shared/engine/index.js";
import { useDirector } from "../director/director.js";
import { strain, watchPace } from "./pace.js";

/** Ambient life takes every frame of a 60 Hz display and every other one at 144:
 * a rate of its own would drift against the display and make the traffic stutter. */
const AMBIENT_FRAME_MS = 12;
/** Every other frame at 60 Hz: an even 30 is calmer than an uneven 45. */
const STRAINED_FRAME_MS = 28;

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
  const { reducedMotion } = useDirector();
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
    const watch = watchPace();
    let last = 0;
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      watch(now);
      if (
        now - last <
        (strain.level > 1 ? STRAINED_FRAME_MS : AMBIENT_FRAME_MS)
      )
        return;
      last = now;
      invalidate();
    });
    return () => cancelAnimationFrame(frame);
  }, [animated, invalidate]);
  return animated;
}
