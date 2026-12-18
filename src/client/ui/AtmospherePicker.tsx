import { useLocale } from "../i18n.js";
import { type AtmosphereMode, useAtmosphere } from "../settings/atmosphere.js";
import "./AtmospherePicker.css";

const MODES: readonly AtmosphereMode[] = ["day", "sunset", "night"];

function AtmosphereIcon({ mode }: { mode: AtmosphereMode }) {
  if (mode === "day") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
      </svg>
    );
  }
  if (mode === "sunset") {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 4v2M4.9 8.9l1.4 1.4M19.1 8.9l-1.4 1.4" />
        <path d="M6 16a6 6 0 0 1 12 0" />
        <line x1="2" y1="16" x2="22" y2="16" />
        <line x1="5" y1="20" x2="19" y2="20" />
      </svg>
    );
  }
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

export default function AtmospherePicker({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { atmosphere, setAtmosphere } = useAtmosphere();
  const { t } = useLocale();

  const labels: Record<AtmosphereMode, string> = {
    day: t("Jour", "Day", "Ban ngày"),
    sunset: t("Crépuscule", "Sunset", "Hoàng hôn"),
    night: t("Nuit", "Night", "Ban đêm"),
  };

  if (compact) {
    const next = MODES[(MODES.indexOf(atmosphere) + 1) % MODES.length];
    return (
      <button
        type="button"
        className="game-tool-button atmosphere-compact-button"
        data-atmosphere={atmosphere}
        aria-label={`${t("Éclairage", "Lighting", "Ánh sáng")}: ${labels[atmosphere]}`}
        title={`${t("Éclairage", "Lighting", "Ánh sáng")}: ${labels[atmosphere]} → ${labels[next]}`}
        onClick={() => setAtmosphere(next)}
      >
        <AtmosphereIcon mode={atmosphere} />
      </button>
    );
  }

  return (
    <fieldset
      className="atmosphere-picker"
      aria-label={t("Ambiance lumineuse", "Board lighting", "Ánh sáng bàn cờ")}
    >
      {MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={atmosphere === mode}
          className={`atmosphere-pill${atmosphere === mode ? " active" : ""}`}
          data-mode={mode}
          title={labels[mode]}
          onClick={() => setAtmosphere(mode)}
        >
          <AtmosphereIcon mode={mode} />
          <span>{labels[mode]}</span>
        </button>
      ))}
    </fieldset>
  );
}
