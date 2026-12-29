import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CAREERS,
  type Career,
  type ExtraRule,
} from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { CareerCard } from "./CareerCard.js";
import {
  CAREER_CATEGORIES,
  CAREER_INFO,
  CAREER_LIST,
  type CareerCategory,
} from "./careers-data.js";
import Icon from "./Icon.js";
import { careerImage } from "./playground-art.js";
import "./CareerCard.css";

/** Resolves which of the 20 Professions are currently enabled in room config. */
export function selectedCareers(
  extraRules: readonly ExtraRule[],
  enabledCareers?: readonly Career[],
): readonly Career[] {
  if (!extraRules.includes("careers")) return [];
  return enabledCareers === undefined ? CAREERS : enabledCareers;
}

/** Updates extraRules + enabledCareers cleanly whenever the 20-career subset changes. */
export function nextCareerConfig(
  extraRules: readonly ExtraRule[],
  nextCareers: readonly Career[],
): {
  readonly extraRules: ExtraRule[];
  readonly enabledCareers: Career[] | undefined;
} {
  const chosen = new Set(nextCareers);
  const ordered = CAREERS.filter((career) => chosen.has(career));
  const withoutFlag = extraRules.filter((rule) => rule !== "careers");
  if (ordered.length === 0)
    return { extraRules: withoutFlag, enabledCareers: undefined };
  if (ordered.length === CAREERS.length)
    return {
      extraRules: [...withoutFlag, "careers"],
      enabledCareers: undefined,
    };
  return {
    extraRules: [...withoutFlag, "careers"],
    enabledCareers: [...ordered],
  };
}

type Props = {
  selected: readonly Career[];
  onChange?: (next: Career[]) => void;
  disabled?: boolean;
  /** Currently focused career when synced with the Rulebook card stage. */
  activeCareer?: Career;
  /** Optional external preview handler; otherwise opens a zoomable card modal. */
  onPreview?: (career: Career) => void;
  compact?: boolean;
};

/** Purple-and-gold custom 20-Profession selector placed in the left Settings column and Rulebook. */
export default function CareerChecklist({
  selected,
  onChange,
  disabled = false,
  activeCareer,
  onPreview,
  compact = false,
}: Props) {
  const { t } = useLocale();
  const [category, setCategory] = useState<CareerCategory | "all">("all");
  const [modalCareer, setModalCareer] = useState<Career | null>(null);
  const modalRef = useRef<HTMLDialogElement>(null);
  const selectedSet = new Set(selected);
  const visible =
    category === "all"
      ? CAREER_LIST
      : CAREER_LIST.filter((item) => item.category === category);
  const canEdit = Boolean(onChange) && !disabled;

  const toggleCareer = (id: Career, checked: boolean) => {
    if (!onChange || disabled) return;
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    onChange(CAREERS.filter((career) => next.has(career)));
  };

  const setVisibleAll = (enable: boolean) => {
    if (!onChange || disabled) return;
    const next = new Set(selected);
    for (const item of visible) {
      if (enable) next.add(item.id);
      else next.delete(item.id);
    }
    onChange(CAREERS.filter((career) => next.has(career)));
  };

  const openPreview = (career: Career) => {
    if (onPreview) {
      onPreview(career);
      return;
    }
    setModalCareer(career);
    queueMicrotask(() => modalRef.current?.showModal());
  };

  const closeModal = () => {
    modalRef.current?.close();
    setModalCareer(null);
  };

  return (
    <div className="career-checklist" data-compact={compact}>
      <div className="career-checklist-head">
        <strong>
          {t(
            `Métiers dans la partie (${selected.length}/20)`,
            `Professions in match (${selected.length}/20)`,
            `Nghề nghiệp trong ván (${selected.length}/20)`,
          )}
        </strong>
        {canEdit && (
          <div className="career-checklist-bulk">
            <button type="button" onClick={() => setVisibleAll(true)}>
              {t("Tout cocher", "Select all", "Chọn hết")}
            </button>
            <button type="button" onClick={() => setVisibleAll(false)}>
              {t("Tout décocher", "Clear", "Bỏ hết")}
            </button>
          </div>
        )}
      </div>
      {!compact && (
        <p className="career-checklist-hint">
          {t(
            "Cochez les métiers de la partie : leurs cartes Sân Chơi compatibles s'activent par défaut (vous pouvez les retirer ensuite).",
            "Tick professions for this match: compatible Playground cards auto-enable as defaults (you can untick any anytime).",
            "Tick chọn nghề vào ván: các thẻ tương thích trong 50 Thẻ Sân Chơi sẽ tự động tick mặc định (chủ phòng có thể gỡ tùy ý).",
          )}
        </p>
      )}

      <div
        className="career-checklist-tabs"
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
            {t(...cat.label)}
          </button>
        ))}
      </div>

      <div className="career-checklist-list">
        {visible.map((item) => {
          const checked = selectedSet.has(item.id);
          const isActive = activeCareer === item.id;
          const label = `${String(item.number).padStart(2, "0")}. ${t(...item.name)}`;
          return (
            <div
              key={item.id}
              className="career-checklist-row"
              data-active={isActive}
              data-checked={checked}
            >
              {onChange ? (
                <label className="career-checklist-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) => {
                      toggleCareer(item.id, event.currentTarget.checked);
                      if (onPreview) onPreview(item.id);
                    }}
                  />
                  <span className="career-checklist-thumb">
                    <img
                      src={careerImage(item.id)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                </label>
              ) : (
                <span className="career-checklist-thumb">
                  <img
                    src={careerImage(item.id)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </span>
              )}
              <button
                type="button"
                className="career-checklist-body"
                onClick={() => openPreview(item.id)}
                title={t(...item.passive)}
              >
                <strong>{t(...item.name)}</strong>
                <small>{t(...item.tagline)}</small>
              </button>
              <button
                type="button"
                className="career-checklist-view"
                aria-label={`${t("Voir la carte", "View card", "Xem thẻ")} - ${label}`}
                title={t("Voir la carte", "View card", "Xem thẻ")}
                onClick={() => openPreview(item.id)}
              >
                <Icon name="book" size={16} />
              </button>
            </div>
          );
        })}
      </div>

      {modalCareer &&
        createPortal(
          <dialog
            ref={modalRef}
            className="playground-dialog career-skill-dialog"
            onKeyDown={(event) => event.stopPropagation()}
            onCancel={(event) => {
              event.preventDefault();
              event.stopPropagation();
              closeModal();
            }}
          >
            <header className="playground-header">
              <h2>{t(...CAREER_INFO[modalCareer].name)}</h2>
              <span>{`#${String(CAREER_INFO[modalCareer].number).padStart(2, "0")} / 20`}</span>
              <button
                type="button"
                aria-label={t("Fermer", "Close", "Đóng")}
                onClick={closeModal}
              >
                <Icon name="close" size={22} />
              </button>
            </header>
            <div className="playground-sheet">
              <CareerCard career={modalCareer} />
            </div>
          </dialog>,
          document.body,
        )}
    </div>
  );
}
