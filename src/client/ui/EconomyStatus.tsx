import { EXTRA_RULE_AMOUNTS as X } from "../../shared/board/index.js";
import {
  economyOf,
  huiOf,
  inflationSteps,
  type PublicState,
  ruleOn,
} from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { money } from "./board-display.js";

/** The table-wide economy of the expanded rules, beside the match clock. */
export default function EconomyStatus({ state }: { state: PublicState }) {
  const { t } = useLocale();
  const economy = economyOf(state);
  const parts: string[] = [];
  if (ruleOn(state, "cycles"))
    parts.push(
      economy.phase === "boom"
        ? t("Boom immobilier", "Property boom", "Sốt đất")
        : economy.phase === "recession"
          ? t("Récession", "Recession", "Suy thoái")
          : t("Économie stable", "Stable economy", "Kinh tế ổn định"),
    );
  const steps = inflationSteps(state);
  if (steps > 0)
    parts.push(
      t(
        `Inflation +${steps * X.inflationPercent} %`,
        `Inflation +${steps * X.inflationPercent}%`,
        `Lạm phát +${steps * X.inflationPercent}%`,
      ),
    );
  if (ruleOn(state, "communityFund"))
    parts.push(
      t(
        `Fonds ${money(economy.fund)}`,
        `Fund ${money(economy.fund)}`,
        `Quỹ ${money(economy.fund)}`,
      ),
    );
  if (ruleOn(state, "choiHui")) {
    const hui = huiOf(state);
    const paid = state.turnOrder.filter((seat) =>
      hui.paid.includes(seat),
    ).length;
    parts.push(
      `${t("Tontine", "Circle", "Quỹ hụi")} ${money(hui.pot)} · ${paid}/${state.turnOrder.length}`,
    );
  }
  if (parts.length === 0) return null;
  return (
    <span className="economy-status" data-phase={economy.phase}>
      {parts.join(" · ")}
    </span>
  );
}
