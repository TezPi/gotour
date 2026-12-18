import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import type { Appearance } from "../../shared/protocol/index.js";
import { useSeatAppearance } from "../characters/appearance-store.js";
import { skinOf } from "../characters/skins.js";
import { PLAYER_COLORS } from "./board-display.js";
import "./PlayerAvatar.css";

/** Cosmetic appearance is independent of the player's seat and room role. */
export type AvatarAppearance =
  | { kind: "pawn" }
  | { kind: "portrait"; src: string };

/** Shown while the 3D portrait loads, or where WebGL is unavailable. */
function Silhouette() {
  return (
    <svg className="avatar-token-svg" viewBox="0 0 48 56" aria-hidden="true">
      <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="currentColor" />
      <circle cx="24" cy="27" r="11" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

/**
 * The chosen character's 3D head and shoulders. Three.js loads on demand, so
 * the lobby stays light; the classic emblem shows until the image is ready.
 */
export function useCharacterPortrait(look: Appearance): string | null {
  const [portrait, setPortrait] = useState<{ id: string; src: string } | null>(
    null,
  );
  const model = skinOf(look).model;
  const id = `${look.gender}:${look.skin}`;
  useEffect(() => {
    if (model) return;
    let live = true;
    import("../characters/portrait.js")
      .then(({ requestPortrait }) => requestPortrait(look))
      .then((src) => {
        if (live && src) setPortrait({ id, src });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, look, model]);
  if (model) return `/assets/miniatures/${model}.webp`;
  return portrait?.id === id ? portrait.src : null;
}

export default function PlayerAvatar({
  seat,
  appearance,
}: {
  seat: Seat;
  /** Future avatar selections can supply a portrait to this shared renderer. */
  appearance?: AvatarAppearance;
}) {
  const [failedPortrait, setFailedPortrait] = useState<string | null>(null);
  const character = useCharacterPortrait(useSeatAppearance(seat));
  const portrait = appearance?.kind === "portrait" ? appearance.src : character;
  const showPortrait = Boolean(portrait && portrait !== failedPortrait);
  return (
    <div
      className="player-avatar"
      data-avatar-kind={showPortrait ? "portrait" : "pawn"}
      aria-hidden="true"
      style={{ "--player-color": PLAYER_COLORS[seat] } as CSSProperties}
    >
      {showPortrait && portrait ? (
        <img
          className="avatar-portrait"
          src={portrait}
          alt=""
          onError={() => setFailedPortrait(portrait)}
        />
      ) : (
        <span className="avatar-token-badge">
          <Silhouette />
        </span>
      )}
    </div>
  );
}
