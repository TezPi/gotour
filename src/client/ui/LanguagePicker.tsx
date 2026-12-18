import { type Locale, useLocale } from "../i18n.js";
import Icon from "./Icon.js";

const ORDER: readonly Locale[] = ["vi", "en", "fr"];

export default function LanguagePicker() {
  const { locale, setLocale, t } = useLocale();
  const next = ORDER[(ORDER.indexOf(locale) + 1) % ORDER.length];
  return (
    <button
      type="button"
      className="text-button language-trigger"
      aria-label={t(
        "FR · Changer de langue",
        "EN · Switch language",
        "VI · Đổi ngôn ngữ",
      )}
      onClick={() => setLocale(next)}
    >
      <Icon name="globe" size={18} />
      <span>{locale.toUpperCase()}</span>
    </button>
  );
}
