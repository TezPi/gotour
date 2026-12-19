import type { Career } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";

/** A player's career (Sân Chơi rule 30), short in the HUD, its perk on hover. */
export default function CareerTag({ career }: { career?: Career }) {
  const { t } = useLocale();
  if (!career) return null;
  const [name, perk] = {
    contractor: [
      t("Entrepreneur", "Contractor", "Nhà thầu"),
      t("Construction -20 %", "Building costs -20%", "Xây nhà rẻ hơn 20%"),
    ],
    banker: [
      t("Banquier", "Banker", "Ngân hàng"),
      t("Plafond de prêt doublé", "Double loan limit", "Hạn mức vay gấp đôi"),
    ],
    broker: [
      t("Agent", "Broker", "Môi giới"),
      t("Rachats -15 %", "Buyouts -15%", "Mua lại rẻ hơn 15%"),
    ],
    lawyer: [
      t("Avocat", "Lawyer", "Luật sư"),
      t("Sortie d’île gratuite", "Free Island exit", "Ra Đảo miễn phí"),
    ],
  }[career];
  return (
    <span
      className="player-career"
      data-career={career}
      title={`${name} · ${perk}`}
    >
      {name}
    </span>
  );
}
