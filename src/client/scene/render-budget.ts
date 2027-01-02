import { useSyncExternalStore } from "react";

/**
 * How much work one frame of the board may do. Every session starts at the
 * first step and only moves down when the machine keeps missing frames, so a
 * capable computer never loses quality and a weak one settles quickly.
 */
export type RenderBudget = {
  /** Upper bound on canvas pixels per CSS pixel. */
  maxDpr: number;
  /** Side of the key light's shadow map, in texels. */
  shadowMap: number;
  /** Shadow refresh while only ambient life moves. */
  idleShadowMs: number;
  /** Shadow refresh while a pawn, dice or building moves. */
  activeShadowMs: number;
  /** Time between ambient frames. */
  ambientMs: number;
};

const STEPS: readonly RenderBudget[] = [
  {
    maxDpr: 1.5,
    shadowMap: 2048,
    idleShadowMs: 100,
    activeShadowMs: 30,
    ambientMs: 1000 / 30,
  },
  {
    maxDpr: 1.15,
    shadowMap: 1024,
    idleShadowMs: 160,
    activeShadowMs: 45,
    ambientMs: 1000 / 30,
  },
  {
    maxDpr: 0.85,
    shadowMap: 1024,
    idleShadowMs: 320,
    activeShadowMs: 66,
    ambientMs: 1000 / 24,
  },
];
/** Phones have small screens: a coarser shadow map looks the same there. */
const TOUCH_START: RenderBudget = {
  ...STEPS[0],
  shadowMap: 1024,
  idleShadowMs: 160,
};

export const WINDOW_FRAMES = 90;
/** A longer gap is a hidden tab or a one-off stall, not a slow renderer. */
const STALL_MS = 250;
const WARM_UP_MS = 3000;
const SETTLE_MS = 1500;
const SLOW_WINDOWS = 2;

/**
 * Whether a window of display-frame gaps shows a machine that cannot keep up.
 * Gaps are compared with the display's own pace, so a steady 30 Hz battery
 * saver and a 144 Hz screen are both judged fairly.
 */
export function windowIsSlow(gaps: readonly number[]): boolean {
  if (!gaps.length) return false;
  const sorted = [...gaps].sort((a, b) => a - b);
  const pace = sorted[Math.floor(sorted.length * 0.1)];
  if (pace > 40) return true;
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const missed = gaps.filter((gap) => gap > pace * 1.6).length / gaps.length;
  return missed > 0.35 && mean > 22;
}

/** Collects frame gaps and says when the budget should move down a step. */
export class FramePacer {
  private gaps: number[] = [];
  private slow = 0;
  private quietUntil: number | null = null;

  /** Returns true when the machine has been slow for long enough. */
  add(now: number, gap: number): boolean {
    this.quietUntil ??= now + WARM_UP_MS;
    if (now < this.quietUntil || gap > STALL_MS) return false;
    this.gaps.push(gap);
    if (this.gaps.length < WINDOW_FRAMES) return false;
    this.slow = windowIsSlow(this.gaps) ? this.slow + 1 : 0;
    this.gaps = [];
    if (this.slow < SLOW_WINDOWS) return false;
    this.slow = 0;
    this.quietUntil = now + SETTLE_MS;
    return true;
  }
}

let step = 0;
let current: RenderBudget = globalThis.matchMedia?.("(pointer: coarse)").matches
  ? TOUCH_START
  : STEPS[0];
const listeners = new Set<() => void>();

export function getRenderBudget(): RenderBudget {
  return current;
}

export function lowerRenderBudget() {
  if (step === STEPS.length - 1) return;
  step += 1;
  current = STEPS[step];
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRenderBudget(): RenderBudget {
  return useSyncExternalStore(subscribe, getRenderBudget);
}
