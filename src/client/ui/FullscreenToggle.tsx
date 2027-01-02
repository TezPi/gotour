import { useEffect, useState } from "react";
import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
};

async function toggle() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen();
    // Android keeps the board sideways; other browsers refuse, harmlessly.
    await (screen.orientation as LockableOrientation).lock?.("landscape");
  } catch {
    // The browser may refuse; the match stays playable in its window.
  }
}

/** Shown among the match tools on a phone held sideways, where the browser's
 *  own bars take a good part of the height. */
export default function FullscreenToggle() {
  const { t } = useLocale();
  const [active, setActive] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const changed = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const label = active
    ? t("Quitter le plein écran", "Exit fullscreen", "Thoát toàn màn hình")
    : t("Plein écran", "Fullscreen", "Toàn màn hình");
  return (
    <button
      type="button"
      className="game-tool-button fullscreen-tool"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={() => void toggle()}
    >
      <Icon name="fullscreen" size={18} />
    </button>
  );
}
