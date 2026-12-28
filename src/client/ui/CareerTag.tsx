import type { Career } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";

/** Compact badge labels for all 20 professions (kept small for Lobby bundle). */
const LABELS: Record<Career, readonly [fr: string, en: string, vi: string]> = {
  contractor: ["Entrepreneur", "Contractor", "Nhà Thầu"],
  banker: ["Banquier", "Banker", "Ngân Hàng"],
  broker: ["Agent BĐS", "Broker", "Môi Giới"],
  lawyer: ["Avocat", "Lawyer", "Luật Sư"],
  hui_master: ["Chef Hụi", "Hui Master", "Chủ Hụi"],
  inspector: ["Inspecteur", "Inspector", "Thanh Tra"],
  kol: ["KOL Média", "KOL Mogul", "KOL / Media"],
  stock_shark: ["Bourse", "Stock Shark", "Cá Mập CK"],
  logistics: ["Logistique", "Logistics", "Logistics"],
  architect: ["Architecte", "Architect", "Kiến Trúc Sư"],
  appraiser: ["Expert BĐS", "Appraiser", "Thẩm Định"],
  fnb_owner: ["Chaîne F&B", "F&B Owner", "Chuỗi F&B"],
  insurer: ["Assureur", "Insurer", "Bảo Hiểm"],
  pawnbroker: ["Gages", "Pawnbroker", "Cầm Đồ"],
  ai_founder: ["Tech / AI", "AI Founder", "Founder AI"],
  detective: ["Détective", "Detective", "Thám Tử"],
  auctioneer: ["Enchères", "Auctioneer", "Đấu Giá"],
  accountant: ["Comptable", "Accountant", "Kế Toán"],
  philanthropist: ["Mécène", "Sponsor", "Tài Trợ CĐ"],
  green_energy: ["Énergie+", "Green Energy", "Năng Lượng Xanh"],
};

/** A player's profession (Sân Chơi rule 30), compact badge in the HUD. */
export default function CareerTag({ career }: { career?: Career }) {
  const { t } = useLocale();
  if (!career) return null;
  const name = t(...LABELS[career]);
  return (
    <span className="player-career" data-career={career} title={name}>
      {name}
    </span>
  );
}
