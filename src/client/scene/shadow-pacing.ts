import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef } from "react";
import { getRenderBudget } from "./render-budget.js";

/** Movement keeps the faster refresh a little longer, so shadows settle. */
const SETTLE_MS = 250;

/**
 * Redraws the shadow map only as often as the movement on screen needs: it is
 * a second pass over every building and pawn. Returns the scene's
 * `invalidate`, which also tells the shadows that something is moving. Turned
 * off, it leaves the shadow map to the still picture of a city.
 */
export function useShadowPacing(ambient: boolean, enabled: boolean) {
  const { gl, invalidate } = useThree();
  const pace = useRef({ movingUntil: 0, drawnAt: 0 });
  useEffect(() => {
    if (!enabled) return;
    gl.shadowMap.autoUpdate = false;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, enabled]);
  // New game state, lighting or board rotation: refresh on the next frame.
  useEffect(() => {
    pace.current.drawnAt = 0;
    pace.current.movingUntil = performance.now() + SETTLE_MS;
  });
  useFrame(() => {
    if (!enabled) return;
    const now = performance.now();
    const { movingUntil, drawnAt } = pace.current;
    const budget = getRenderBudget();
    // Without ambient life, frames only come when something has changed.
    const wait = !ambient
      ? 0
      : now < movingUntil
        ? budget.activeShadowMs
        : budget.idleShadowMs;
    if (now - drawnAt < wait) return;
    gl.shadowMap.needsUpdate = true;
    pace.current.drawnAt = now;
  });
  return useCallback(() => {
    pace.current.movingUntil = performance.now() + SETTLE_MS;
    invalidate();
  }, [invalidate]);
}
