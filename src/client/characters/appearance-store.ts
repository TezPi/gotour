import { useMemo, useSyncExternalStore } from "react";
import type { Seat } from "../../shared/engine/index.js";
import type { Appearance, LobbySeat } from "../../shared/protocol/index.js";
import { defaultAppearance, isAppearance } from "./skins.js";

const KEY = "polytour-character-v1";
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function readPreference(): Appearance | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return isAppearance(value) ? value : null;
  } catch {
    return null;
  }
}

let preference = readPreference();
/** What the room says each seat wears; empty outside a room. */
let seats: ReadonlyMap<Seat, Appearance> = new Map();

/** This device's chosen look, or null before the player ever picks one. */
export function characterPreference(): Appearance | null {
  return preference;
}

export function setCharacterPreference(next: Appearance): void {
  preference = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: the choice still lasts for this visit.
  }
  notify();
}

/** Mirrors the room's seats; called whenever a lobby update arrives. */
export function setSeatAppearances(lobbySeats: readonly LobbySeat[] | null) {
  const next = new Map<Seat, Appearance>();
  for (const entry of lobbySeats ?? [])
    if (entry.control !== null && entry.appearance)
      next.set(entry.seat, entry.appearance);
  const same =
    next.size === seats.size &&
    [...next].every(
      ([seat, look]) =>
        seats.get(seat)?.skin === look.skin &&
        seats.get(seat)?.gender === look.gender,
    );
  if (same) return;
  seats = next;
  notify();
}

/**
 * The look for a seat: the room's record first, then, outside a room, this
 * device's own choice on the first seat, then the classic seat default.
 */
export function seatAppearance(seat: Seat): Appearance {
  return (
    seats.get(seat) ??
    (seats.size === 0 && seat === 0 ? preference : null) ??
    defaultAppearance(seat)
  );
}

/** Snapshots must be stable between renders, so the hook compares a string. */
export function useSeatAppearance(seat: Seat): Appearance {
  const key = useSyncExternalStore(subscribe, () => {
    const look = seatAppearance(seat);
    return `${look.gender}:${look.skin}`;
  });
  return useMemo((): Appearance => {
    const [gender, skin] = key.split(":");
    return {
      gender: gender === "female" ? "female" : "male",
      skin: Number(skin),
    };
  }, [key]);
}

export function useCharacterPreference(): Appearance | null {
  return useSyncExternalStore(subscribe, characterPreference);
}

export function subscribeCharacterPreference(listener: () => void) {
  return subscribe(listener);
}
