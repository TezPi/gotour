import type { CSSProperties } from "react";
import { useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { PLAYER_COLORS, PLAYER_TOKENS } from "./board-display.js";
import "./PlayerAvatar.css";

/** Cosmetic appearance is independent of the player's seat and room role. */
export type AvatarAppearance =
  | { kind: "pawn" }
  | { kind: "portrait"; src: string };

function TokenEmblem({ seat }: { seat: Seat }) {
  const token = PLAYER_TOKENS[seat]?.id ?? "tycoon";
  switch (token) {
    case "tycoon":
      // 0: Tycoon - Tall top hat, white mustache, red tux & gold bow tie
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Red tuxedo shoulders & white dress shirt */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="currentColor" />
          <path d="M18 39l6 9 6-9h-12Z" fill="#fffaf0" />
          {/* Gold bow tie */}
          <polygon points="19,41 24,43.5 19,46" fill="#ffcf4a" />
          <polygon points="29,41 24,43.5 29,46" fill="#ffcf4a" />
          <circle cx="24" cy="43.5" r="1.7" fill="#fff2b2" />
          {/* Head & rosy cheeks */}
          <circle cx="24" cy="29" r="10.5" fill="#f7cfb0" />
          <circle cx="13.5" cy="29.5" r="2.2" fill="#f2bf9c" />
          <circle cx="34.5" cy="29.5" r="2.2" fill="#f2bf9c" />
          <ellipse
            cx="17.5"
            cy="31"
            rx="2.1"
            ry="1.3"
            fill="#f0978e"
            opacity="0.6"
          />
          <ellipse
            cx="30.5"
            cy="31"
            rx="2.1"
            ry="1.3"
            fill="#f0978e"
            opacity="0.6"
          />
          {/* Eyes & gleaming catchlights */}
          <circle cx="19.8" cy="27.8" r="1.7" fill="#1d2633" />
          <circle cx="28.2" cy="27.8" r="1.7" fill="#1d2633" />
          <circle cx="20.4" cy="27.2" r="0.6" fill="#ffffff" />
          <circle cx="28.8" cy="27.2" r="0.6" fill="#ffffff" />
          {/* Iconic handlebar white mustache */}
          <path
            d="M15 33.8c2.2 2.4 5.8 1.8 9-0.8 3.2 2.6 6.8 3.2 9 0.8-1.5-2.8-5.8-3.4-9-1.4-3.2-2-7.5-1.4-9 1.4Z"
            fill="#ffffff"
          />
          {/* Gentleman's tall top hat with gold band */}
          <path
            d="M13 8c0-1.5 5-2.5 11-2.5s11 1 11 2.5l-1.5 12h-19L13 8Z"
            fill="#232c38"
          />
          <rect x="14.2" y="16" width="19.6" height="3.2" fill="#ffcf4a" />
          <ellipse cx="24" cy="20.4" rx="14.5" ry="2.8" fill="#1b222c" />
        </svg>
      );

    case "captain":
      // 1: Sky Captain - Aviator cap, brass goggles, flowing golden scarf
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Jacket shoulders & flying scarf tail */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="currentColor" />
          <path d="M15 38h18l3 6-12 2-12-2 3-6Z" fill="#ffcf4a" />
          <path d="M31 41l10-3 2 5-10 3-2-5Z" fill="#f5b82e" />
          {/* Head */}
          <circle cx="24" cy="29.5" r="10.2" fill="#f5c9a8" />
          <ellipse
            cx="17.8"
            cy="32"
            rx="2"
            ry="1.2"
            fill="#f0978e"
            opacity="0.55"
          />
          <ellipse
            cx="30.2"
            cy="32"
            rx="2"
            ry="1.2"
            fill="#f0978e"
            opacity="0.55"
          />
          {/* Confident eyes & smile */}
          <circle cx="20" cy="29" r="1.7" fill="#1d2633" />
          <circle cx="28" cy="29" r="1.7" fill="#1d2633" />
          <circle cx="20.6" cy="28.4" r="0.6" fill="#ffffff" />
          <circle cx="28.6" cy="28.4" r="0.6" fill="#ffffff" />
          <path
            d="M21 34c1.6 1.6 4.4 1.6 6 0"
            fill="none"
            stroke="#8a4d3b"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Aviator leather cap & earflaps */}
          <path
            d="M12.5 29c0-9 5-15 11.5-15s11.5 6 11.5 15l-2 4-2-9c-3-2-11-2-14 0l-2 9-3-4Z"
            fill="#69452c"
          />
          {/* Brass aviation goggles */}
          <rect x="13" y="18" width="22" height="5" rx="2.5" fill="#4a301e" />
          <circle
            cx="19"
            cy="20.5"
            r="4.2"
            fill="#74d0f5"
            stroke="#ffcf4a"
            strokeWidth="1.8"
          />
          <circle
            cx="29"
            cy="20.5"
            r="4.2"
            fill="#74d0f5"
            stroke="#ffcf4a"
            strokeWidth="1.8"
          />
          <circle cx="17.8" cy="19.3" r="1.1" fill="#ffffff" opacity="0.85" />
          <circle cx="27.8" cy="19.3" r="1.1" fill="#ffffff" opacity="0.85" />
        </svg>
      );

    case "empress":
      // 2: Royal Empress - Golden jeweled crown, flowing hair, royal violet gown
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Flowing dark hair back */}
          <path
            d="M11 26c0-10 6-15 13-15s13 5 13 15l2 18H9l2-18Z"
            fill="#45274e"
          />
          {/* Royal violet dress & gold collar */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="currentColor" />
          <path
            d="M17 40c2.5 3.5 11.5 3.5 14 0"
            fill="none"
            stroke="#ffe380"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Face */}
          <circle cx="24" cy="30" r="9.8" fill="#fae0c8" />
          {/* Swept front bangs */}
          <path
            d="M14 27c2-5 6-7 10-7s8 2 10 7c-3-3-7-4-10-2-3-2-7-1-10 2Z"
            fill="#45274e"
          />
          <ellipse
            cx="18"
            cy="32.5"
            rx="2"
            ry="1.2"
            fill="#f495a8"
            opacity="0.6"
          />
          <ellipse
            cx="30"
            cy="32.5"
            rx="2"
            ry="1.2"
            fill="#f495a8"
            opacity="0.6"
          />
          <circle cx="20" cy="29.8" r="1.7" fill="#231c2e" />
          <circle cx="28" cy="29.8" r="1.7" fill="#231c2e" />
          <circle cx="20.6" cy="29.2" r="0.6" fill="#ffffff" />
          <circle cx="28.6" cy="29.2" r="0.6" fill="#ffffff" />
          <path
            d="M21.5 34.4c1.3 1.3 3.7 1.3 5 0"
            fill="none"
            stroke="#c45976"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Imperial golden crown with ruby & sapphire gems */}
          <path
            d="M13.5 19L15 9l5.5 5L24 7l3.5 7 5.5-5 1.5 10h-21Z"
            fill="#ffd24c"
          />
          <rect x="14" y="18" width="20" height="3.2" rx="1.2" fill="#f0b024" />
          <circle cx="24" cy="19.6" r="1.5" fill="#e63956" />
          <circle cx="18.5" cy="19.6" r="1.2" fill="#4ec6f2" />
          <circle cx="29.5" cy="19.6" r="1.2" fill="#4ec6f2" />
        </svg>
      );

    case "explorer":
      // 3: Explorer - Wide safari pith hat, emerald vest, khaki collar
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Emerald vest & khaki expedition shirt */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="currentColor" />
          <path d="M18 39h12l-2 15h-8l-2-15Z" fill="#e6d3a3" />
          <circle
            cx="24"
            cy="45"
            r="2.6"
            fill="#ffcf4a"
            stroke="#6e4b25"
            strokeWidth="1"
          />
          {/* Head */}
          <circle cx="24" cy="30" r="10" fill="#edc095" />
          <ellipse
            cx="17.8"
            cy="32.5"
            rx="2"
            ry="1.2"
            fill="#e38a72"
            opacity="0.55"
          />
          <ellipse
            cx="30.2"
            cy="32.5"
            rx="2"
            ry="1.2"
            fill="#e38a72"
            opacity="0.55"
          />
          <circle cx="20" cy="29.5" r="1.7" fill="#1d2633" />
          <circle cx="28" cy="29.5" r="1.7" fill="#1d2633" />
          <circle cx="20.6" cy="28.9" r="0.6" fill="#ffffff" />
          <circle cx="28.6" cy="28.9" r="0.6" fill="#ffffff" />
          <path
            d="M20.5 34.2c2 1.8 5 1.8 7 0"
            fill="none"
            stroke="#784228"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Safari explorer pith helmet */}
          <path d="M13 21c1-9 5.5-13 11-13s10 4 11 13H13Z" fill="#d8b97c" />
          <rect x="13.5" y="18.2" width="21" height="2.8" fill="currentColor" />
          <ellipse cx="24" cy="21.5" rx="15.5" ry="3.2" fill="#c7a565" />
        </svg>
      );

    case "chef":
      // 4: Master Chef - Tall puffy white toque, double-breasted coat, amber cravat
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* White chef jacket & amber silk neckerchief */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="#fffaf2" />
          <path d="M16 39l8 6 8-6-2 7-6 3-6-3-2-7Z" fill="currentColor" />
          <circle cx="20" cy="49" r="1.4" fill="#c78318" />
          <circle cx="28" cy="49" r="1.4" fill="#c78318" />
          {/* Jolly face */}
          <circle cx="24" cy="30.5" r="10" fill="#f7ccb0" />
          <ellipse
            cx="17.5"
            cy="32.5"
            rx="2.2"
            ry="1.3"
            fill="#f09086"
            opacity="0.6"
          />
          <ellipse
            cx="30.5"
            cy="32.5"
            rx="2.2"
            ry="1.3"
            fill="#f09086"
            opacity="0.6"
          />
          <circle cx="20" cy="29.4" r="1.7" fill="#1d2633" />
          <circle cx="28" cy="29.4" r="1.7" fill="#1d2633" />
          <circle cx="20.6" cy="28.8" r="0.6" fill="#ffffff" />
          <circle cx="28.6" cy="28.8" r="0.6" fill="#ffffff" />
          {/* Curly brown chef mustache */}
          <path
            d="M17 34.4c2 1.8 4.8 1.2 7-0.8 2.2 2 5 2.6 7 0.8-1.4-2.2-4.6-2.4-7-0.8-2.4-1.6-5.6-1.4-7 0.8Z"
            fill="#5e3a24"
          />
          {/* Puffy white chef's toque hat */}
          <circle cx="17.5" cy="11.5" r="5.2" fill="#ffffff" />
          <circle cx="24" cy="9.2" r="6" fill="#ffffff" />
          <circle cx="30.5" cy="11.5" r="5.2" fill="#ffffff" />
          <rect x="14.5" y="13" width="19" height="8" rx="1.5" fill="#f7f2e8" />
          <rect x="14.5" y="18.8" width="19" height="2.4" fill="currentColor" />
        </svg>
      );

    case "admiral":
      // 5: Sea Admiral - Crisp naval captain cap, full captain beard, teal coat & gold epaulettes
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Naval coat & gold epaulettes */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="currentColor" />
          <rect
            x="9.5"
            y="40.5"
            width="7"
            height="3.2"
            rx="1.4"
            fill="#ffcf4a"
          />
          <rect
            x="31.5"
            y="40.5"
            width="7"
            height="3.2"
            rx="1.4"
            fill="#ffcf4a"
          />
          <path d="M20 40h8l-4 10-4-10Z" fill="#fffaf0" />
          {/* Face & full sea-captain beard */}
          <circle cx="24" cy="29.5" r="10" fill="#f0bf9c" />
          <path
            d="M14 30c0 6.5 4.5 11.5 10 11.5S34 36.5 34 30l-3 1c-2 3-12 3-14 0l-3-1Z"
            fill="#e8eef2"
          />
          <circle cx="20" cy="28.6" r="1.7" fill="#1d2633" />
          <circle cx="28" cy="28.6" r="1.7" fill="#1d2633" />
          <circle cx="20.6" cy="28" r="0.6" fill="#ffffff" />
          <circle cx="28.6" cy="28" r="0.6" fill="#ffffff" />
          {/* Naval peaked cap with gold emblem */}
          <path
            d="M11 16c2-5 7-7.5 13-7.5s11 2.5 13 7.5l-2 4H13l-2-4Z"
            fill="#ffffff"
          />
          <rect x="13" y="18.2" width="22" height="3.2" fill="#17384d" />
          <path d="M13 21.4h22c-3 2.5-19 2.5-22 0Z" fill="#102533" />
          <circle cx="24" cy="14.2" r="2.4" fill="#ffcf4a" />
        </svg>
      );

    case "idol":
      // 6: Pop Idol - Vibrant twin-tails, studio headphones, star hairclip, joyful smile
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Twin-tails hair tufts */}
          <path
            d="M12 22c-5 2-7 10-4 18 3-1 5-4 6-9l-2-9Z"
            fill="currentColor"
          />
          <path d="M36 22c5 2 7 10 4 18-3-1-5-4-6-9l2-9Z" fill="currentColor" />
          {/* Stage outfit shoulders */}
          <path d="M9 54c1-10 7-15 15-15s14 5 15 15H9Z" fill="currentColor" />
          <polygon
            points="24,42 26,46 30,46.5 27,49 27.8,53 24,51 20.2,53 21,49 18,46.5 22,46"
            fill="#ffe169"
          />
          {/* Head & bangs */}
          <circle cx="24" cy="29.5" r="10" fill="#fce1cb" />
          <path
            d="M13.5 28c1-9 5.5-13 10.5-13s9.5 4 10.5 13c-3-4-7-5-10.5-3-3.5-2-7.5-1-10.5 3Z"
            fill="currentColor"
          />
          {/* Cute rosy cheeks & sparkling eyes */}
          <ellipse
            cx="17.8"
            cy="32.2"
            rx="2.2"
            ry="1.2"
            fill="#ff89ab"
            opacity="0.7"
          />
          <ellipse
            cx="30.2"
            cy="32.2"
            rx="2.2"
            ry="1.2"
            fill="#ff89ab"
            opacity="0.7"
          />
          <circle cx="19.8" cy="29.4" r="1.8" fill="#231c2e" />
          <circle cx="28.2" cy="29.4" r="1.8" fill="#231c2e" />
          <circle cx="20.4" cy="28.8" r="0.7" fill="#ffffff" />
          <circle cx="28.8" cy="28.8" r="0.7" fill="#ffffff" />
          <path
            d="M21 34c1.5 1.8 4.5 1.8 6 0"
            fill="none"
            stroke="#c94b75"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Studio headphones headband & earcups */}
          <path
            d="M12.5 28c0-9 5-15 11.5-15s11.5 6 11.5 15"
            fill="none"
            stroke="#ffcf4a"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <rect
            x="9.8"
            y="25"
            width="4.2"
            height="8"
            rx="2"
            fill="#232c3d"
            stroke="#ffcf4a"
            strokeWidth="1.2"
          />
          <rect
            x="34"
            y="25"
            width="4.2"
            height="8"
            rx="2"
            fill="#232c3d"
            stroke="#ffcf4a"
            strokeWidth="1.2"
          />
        </svg>
      );

    default:
      // 7: Space Astronaut - White helmet, gleaming gold visor, indigo collar & antenna
      return (
        <svg
          className="avatar-token-svg"
          viewBox="0 0 48 56"
          aria-hidden="true"
        >
          {/* Spacesuit torso & chest telemetry panel */}
          <path d="M8 54c1-10 7-15 16-15s15 5 16 15H8Z" fill="#f4f8fc" />
          <path
            d="M14 40c3 3 17 3 20 0l-2 4c-3 2-13 2-16 0l-2-4Z"
            fill="currentColor"
          />
          <rect x="19" y="45" width="10" height="6.5" rx="1.5" fill="#d5e0ec" />
          <rect
            x="20.8"
            y="46.8"
            width="2.8"
            height="2.4"
            rx="0.6"
            fill="#38d9ff"
          />
          <rect
            x="24.4"
            y="46.8"
            width="2.8"
            height="2.4"
            rx="0.6"
            fill="#ff6b52"
          />
          {/* Helmet antenna */}
          <line
            x1="35"
            y1="22"
            x2="38"
            y2="11"
            stroke="#b8c9dc"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="38" cy="10.5" r="2.2" fill="#ffcf4a" />
          {/* Side ear pods */}
          <rect
            x="9.5"
            y="22.5"
            width="4"
            height="9"
            rx="2"
            fill="currentColor"
          />
          <rect
            x="34.5"
            y="22.5"
            width="4"
            height="9"
            rx="2"
            fill="currentColor"
          />
          {/* Spherical astronaut helmet */}
          <circle
            cx="24"
            cy="27"
            r="12.5"
            fill="#ffffff"
            stroke="#d5e2ee"
            strokeWidth="1.4"
          />
          {/* Iconic reflective golden curved visor */}
          <rect
            x="14.5"
            y="20"
            width="19"
            height="13.5"
            rx="6.5"
            fill="#f2b632"
          />
          <path
            d="M17.5 23.5c2-1.8 6-2.2 9.5-1.2"
            fill="none"
            stroke="#fff7cf"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="29.5" cy="25" r="1.4" fill="#fff7cf" />
        </svg>
      );
  }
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
  const portrait = appearance?.kind === "portrait" ? appearance.src : null;
  const showPortrait = Boolean(portrait && portrait !== failedPortrait);
  return (
    <div
      className="player-avatar"
      data-avatar-kind={showPortrait ? "portrait" : "pawn"}
      data-token={PLAYER_TOKENS[seat]?.id ?? "tycoon"}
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
          <TokenEmblem seat={seat} />
        </span>
      )}
    </div>
  );
}
