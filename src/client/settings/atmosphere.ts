import { useSyncExternalStore } from "react";

export type AtmosphereMode = "day" | "sunset" | "night";

const ATMOSPHERE_KEY = "gotour.atmosphere.v1";
const listeners = new Set<() => void>();

function readAtmosphere(): AtmosphereMode {
  if (typeof window === "undefined") return "day";
  try {
    const saved = window.localStorage.getItem(ATMOSPHERE_KEY);
    if (saved === "day" || saved === "sunset" || saved === "night")
      return saved;
  } catch {
    // Fallback to day lighting when storage is unavailable.
  }
  return "day";
}

let current: AtmosphereMode = readAtmosphere();

export function getAtmosphere(): AtmosphereMode {
  return current;
}

export function setAtmosphere(next: AtmosphereMode) {
  if (next === current) return;
  current = next;
  try {
    window.localStorage.setItem(ATMOSPHERE_KEY, next);
  } catch {
    // Ignore storage write errors in restricted contexts.
  }
  for (const listener of listeners) listener();
}

export function cycleAtmosphere(): AtmosphereMode {
  const order: readonly AtmosphereMode[] = ["day", "sunset", "night"];
  const next = order[(order.indexOf(current) + 1) % order.length];
  setAtmosphere(next);
  return next;
}

export function subscribeAtmosphere(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAtmosphere() {
  const atmosphere = useSyncExternalStore(
    subscribeAtmosphere,
    getAtmosphere,
    () => "day" as AtmosphereMode,
  );
  return { atmosphere, setAtmosphere, cycleAtmosphere };
}
