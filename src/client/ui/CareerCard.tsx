import { useState } from "react";
import type { Career } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import {
  CAREER_CATEGORIES,
  CAREER_INFO,
  CAREER_LIST,
  type CareerCategory,
} from "./careers-data.js";
import { careerImage } from "./playground-art.js";
import RulePrint from "./RulePrint.js";
import "./CareerCard.css";

/** Crisp themed SVG emblem for each of the 20 Profession cards. */
function CareerEmblem({ career, accent }: { career: Career; accent: string }) {
  const paths: Record<Career, string> = {
    hui_master:
      "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-7 15c0-3 3.1-5 7-5s7 2 7 5v2H5v-2Zm14-9h3m-1.5-1.5v3",
    broker:
      "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Zm13-2.5 3-3",
    contractor: "M4 15h16v3H4v-3Zm2-1a6 6 0 0 1 12 0M12 5v4m-5 9v3h10v-3",
    banker: "M3 9 12 4l9 5H3Zm2 2v7m4-7v7m6-7v7m4-7v7M2 20h20",
    lawyer: "M12 3v17m-6 0h12M6 8h12M6 8l-2 5h4l-2-5Zm12 0-2 5h4l-2-5Z",
    inspector:
      "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.8 11.3L20 20M8 10.5h5M10.5 8v5",
    kol: "M4 11v2l11 4V7L4 11Zm11-2c2 .5 3.5 1.8 3.5 3s-1.5 2.5-3.5 3M7 14l1 5h3l-1-4",
    stock_shark: "M3 19h18M5 15l4-5 4 3 6-8m0 0h-4m4 0v4",
    logistics:
      "M3 14h12V7H3v7Zm12 0h4l2-3v-3h-6v6ZM7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    architect: "M12 3 5 20m7-17 7 17M7.5 14h9M12 3v4",
    appraiser: "M5 4h10l4 4v12H5V4Zm9 0v4h4M8 12h4m-4 4h6",
    fnb_owner:
      "M4 11h13v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-5Zm13 1h2a2 2 0 0 1 0 4h-2M8 7c0-1.5 1-2 1-3m4 3c0-1.5 1-2 1-3",
    insurer:
      "M12 3 4 6v6c0 4.5 3.4 7.8 8 9 4.6-1.2 8-4.5 8-9V6l-8-3Zm-2.5 9 2 2 3.5-4",
    pawnbroker: "M12 3v4m-5 4h10l-1 9H8l-1-9Zm2-4h6v4H9V7Zm3 6v4",
    ai_founder:
      "M7 7h10v10H7V7Zm3-4v4m4-4v4m-4 10v4m4-4v4M3 10h4m-4 4h4m10-4h4m-4 4h4",
    detective:
      "M4 11h16M7 11l1.5-5h7L17 11M9 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm6 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-4-2h2",
    auctioneer: "M14 4 20 10l-3 3-6-6 3-3Zm-4 7 3 3-7 7-3-3 7-7ZM4 21h9",
    accountant: "M5 3h14v18H5V3Zm3 4h8v3H8V7Zm0 6h2m3 0h2m-7 4h2m3 0h2",
    philanthropist:
      "M12 20s-7-4.4-7-10a4.2 4.2 0 0 1 7-3 4.2 4.2 0 0 1 7 3c0 5.6-7 10-7 10Z",
    green_energy: "M13 2 5 13h6l-1 9 9-12h-6l0-8Z",
  };
  return (
    <svg
      className="career-emblem"
      viewBox="0 0 24 24"
      fill="none"
      stroke={accent}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[career]} />
    </svg>
  );
}

/** Illustrated vintage Profession ("NGHE NGHIEP") card using uploaded artwork with structured fallback. */
export function CareerCard({
  career,
  compact = false,
  statusBadge,
}: {
  career: Career;
  compact?: boolean;
  statusBadge?: string;
}) {
  const { t } = useLocale();
  const info = CAREER_INFO[career];
  const title = t(...info.name);
  return (
    <div className="career-card-print-wrap" data-compact={compact}>
      {statusBadge && (
        <span className="career-card-floating-status">{statusBadge}</span>
      )}
      <RulePrint rule="careers" src={careerImage(career)} title={title}>
        <article
          className="career-card-ornate"
          data-compact={compact}
          style={{ "--career-accent": info.accent } as React.CSSProperties}
        >
          <div className="career-card-frame">
            <div className="career-card-banner">
              <span>{t("MÉTIER", "PROFESSION", "NGHỀ NGHIỆP")}</span>
              {statusBadge && (
                <em className="career-card-status">{statusBadge}</em>
              )}
            </div>
            <div className="career-card-medallion">
              <div className="career-card-medallion-inner">
                <CareerEmblem career={career} accent={info.accent} />
              </div>
              <span className="career-card-code">{info.badge}</span>
            </div>
            <h3 className="career-card-title">{title}</h3>
            <dl className="career-card-rules">
              <div>
                <dt>{t("Passif", "Passive", "Nội tại")}</dt>
                <dd>{t(...info.passive)}</dd>
              </div>
              <div>
                <dt>
                  {t(
                    "Talent (3 tours)",
                    "Skill (3 rounds)",
                    "Kỹ năng (3 vòng)",
                  )}
                </dt>
                <dd>
                  <strong>{t(...info.skillName)}:</strong> {t(...info.skill)}
                </dd>
              </div>
              <div className="career-card-weakness">
                <dt>{t("Faiblesse", "Weakness", "Điểm yếu")}</dt>
                <dd>{t(...info.weakness)}</dd>
              </div>
            </dl>
            <div className="career-card-footer">
              <span>{`GOTOUR · #${String(info.number).padStart(2, "0")}`}</span>
            </div>
          </div>
        </article>
      </RulePrint>
    </div>
  );
}

/** Interactive 20-card Profession selector used during the career choice modal or Playground. */
export function CareerGallery({
  options,
  selected,
  onSelect,
  disabled = false,
}: {
  options?: readonly Career[];
  selected: Career;
  onSelect: (career: Career) => void;
  disabled?: boolean;
}) {
  const { t } = useLocale();
  const [category, setCategory] = useState<CareerCategory | "all">("all");
  const available = options
    ? CAREER_LIST.filter((item) => options.includes(item.id))
    : CAREER_LIST;
  const visible =
    category === "all"
      ? available
      : available.filter((item) => item.category === category);
  return (
    <div className="career-gallery">
      <div className="career-gallery-list-pane">
        <div
          className="career-category-bar"
          role="tablist"
          aria-label={t("Catégories", "Categories", "Nhóm nghề")}
        >
          {CAREER_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              onClick={() => setCategory(cat.id)}
            >
              {cat.id === "all"
                ? `${t("Toutes", "All", "Tất cả")} (${available.length})`
                : t(...cat.label)}
            </button>
          ))}
        </div>
        <div
          className="career-grid"
          role="listbox"
          aria-label={t("Métiers", "Professions", "Danh sách nghề nghiệp")}
        >
          {visible.map((item) => {
            const active = item.id === selected;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                className="career-tile"
                disabled={disabled}
                style={
                  { "--career-accent": item.accent } as React.CSSProperties
                }
                onClick={() => onSelect(item.id)}
              >
                <span className="career-tile-icon">
                  <img
                    className="career-tile-thumb"
                    src={careerImage(item.id)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className="career-tile-body">
                  <strong>{t(...item.name)}</strong>
                  <small>{t(...item.tagline)}</small>
                </span>
                <span className="career-tile-num">
                  {String(item.number).padStart(2, "0")}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="career-gallery-preview">
        <CareerCard career={selected} />
      </div>
    </div>
  );
}
