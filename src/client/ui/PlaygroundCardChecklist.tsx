import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  type ExtraRule,
  PLAYGROUND_CARDS,
  type PlaygroundCardId,
} from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";
import { PlaygroundCard } from "./PlaygroundCard.js";
import {
  PLAYGROUND_CARD_CATEGORIES,
  PLAYGROUND_CARD_INFO,
  PLAYGROUND_CARD_LIST,
  type PlaygroundCardCategory,
} from "./playground-cards-data.js";
import "./PlaygroundCard.css";

/** Resolves which of the 50 cards are currently selected from room config. */
export function selectedPlaygroundCards(
  extraRules: readonly ExtraRule[],
  playgroundCards?: readonly PlaygroundCardId[],
): readonly PlaygroundCardId[] {
  if (!extraRules.includes("playgroundEvents")) return [];
  return playgroundCards === undefined ? PLAYGROUND_CARDS : playgroundCards;
}

/** Updates extraRules + playgroundCards cleanly whenever the 50-card subset changes. */
export function nextPlaygroundConfig(
  extraRules: readonly ExtraRule[],
  nextCards: readonly PlaygroundCardId[],
): {
  readonly extraRules: ExtraRule[];
  readonly playgroundCards: PlaygroundCardId[] | undefined;
} {
  const chosen = new Set(nextCards);
  const ordered = PLAYGROUND_CARDS.filter((card) => chosen.has(card));
  const withoutFlag = extraRules.filter((rule) => rule !== "playgroundEvents");
  if (ordered.length === 0)
    return { extraRules: withoutFlag, playgroundCards: undefined };
  if (ordered.length === PLAYGROUND_CARDS.length)
    return {
      extraRules: [...withoutFlag, "playgroundEvents"],
      playgroundCards: undefined,
    };
  return {
    extraRules: [...withoutFlag, "playgroundEvents"],
    playgroundCards: [...ordered],
  };
}

type Props = {
  selected: readonly PlaygroundCardId[];
  onChange?: (next: PlaygroundCardId[]) => void;
  disabled?: boolean;
  /** Currently focused card (e.g. synced with the Rulebook left-hand card stage). */
  activeCard?: PlaygroundCardId;
  /** If provided, clicking a card focuses it externally instead of opening a preview modal. */
  onPreview?: (card: PlaygroundCardId) => void;
  compact?: boolean;
};

/** Filterable 50-card checklist letting hosts tick or untick individual San Choi cards. */
export default function PlaygroundCardChecklist({
  selected,
  onChange,
  disabled = false,
  activeCard,
  onPreview,
  compact = false,
}: Props) {
  const { t } = useLocale();
  const [category, setCategory] = useState<PlaygroundCardCategory | "all">(
    "all",
  );
  const [modalCard, setModalCard] = useState<PlaygroundCardId | null>(null);
  const modalRef = useRef<HTMLDialogElement>(null);
  const selectedSet = new Set(selected);
  const visible =
    category === "all"
      ? PLAYGROUND_CARD_LIST
      : PLAYGROUND_CARD_LIST.filter((card) => card.category === category);
  const canEdit = Boolean(onChange) && !disabled;

  const toggleCard = (id: PlaygroundCardId, checked: boolean) => {
    if (!onChange || disabled) return;
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    onChange(PLAYGROUND_CARDS.filter((card) => next.has(card)));
  };

  const setVisibleAll = (enable: boolean) => {
    if (!onChange || disabled) return;
    const next = new Set(selected);
    for (const item of visible) {
      if (enable) next.add(item.id);
      else next.delete(item.id);
    }
    onChange(PLAYGROUND_CARDS.filter((card) => next.has(card)));
  };

  const openModal = (card: PlaygroundCardId) => {
    if (onPreview) {
      onPreview(card);
      return;
    }
    setModalCard(card);
    queueMicrotask(() => modalRef.current?.showModal());
  };

  const closeModal = () => {
    modalRef.current?.close();
    setModalCard(null);
  };

  return (
    <div className="pg-checklist" data-compact={compact}>
      <div className="pg-checklist-head">
        <strong>
          {t(
            `50 cartes Terrain (${selected.length}/50)`,
            `50 Playground cards (${selected.length}/50)`,
            `50 Thẻ Sân Chơi (${selected.length}/50)`,
          )}
        </strong>
        {canEdit && (
          <div className="pg-checklist-bulk">
            <button type="button" onClick={() => setVisibleAll(true)}>
              {t("Tout cocher", "Select all", "Chọn hết")}
            </button>
            <button type="button" onClick={() => setVisibleAll(false)}>
              {t("Tout décocher", "Clear", "Bỏ hết")}
            </button>
          </div>
        )}
      </div>

      <div
        className="pg-checklist-tabs"
        role="tablist"
        aria-label={t("Thèmes", "Categories", "Nhóm thẻ")}
      >
        {PLAYGROUND_CARD_CATEGORIES.map((cat) => (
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

      <div className="pg-checklist-grid">
        {visible.map((item) => {
          const checked = selectedSet.has(item.id);
          const isActive = activeCard === item.id;
          const label = `${String(item.number).padStart(2, "0")}. ${t(...item.title)}`;
          return (
            <div
              key={item.id}
              className="pg-checklist-row"
              data-active={isActive}
              data-checked={checked}
            >
              {onChange ? (
                <label className="pg-checklist-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) => {
                      toggleCard(item.id, event.currentTarget.checked);
                      if (onPreview) onPreview(item.id);
                    }}
                  />
                  <span className="pg-checklist-num">
                    {String(item.number).padStart(2, "0")}
                  </span>
                </label>
              ) : (
                <span className="pg-checklist-num">
                  {String(item.number).padStart(2, "0")}
                </span>
              )}
              <button
                type="button"
                className="pg-checklist-title"
                onClick={() => openModal(item.id)}
                title={t(...item.body)}
              >
                {t(...item.title)}
              </button>
              <button
                type="button"
                className="pg-checklist-view"
                aria-label={`${t("Voir la carte", "View card", "Xem thẻ")} - ${label}`}
                title={t("Voir la carte", "View card", "Xem thẻ")}
                onClick={() => openModal(item.id)}
              >
                <Icon name="book" size={15} />
              </button>
            </div>
          );
        })}
      </div>

      {modalCard &&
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
              <h2>{t(...PLAYGROUND_CARD_INFO[modalCard].title)}</h2>
              <span>{`#${String(PLAYGROUND_CARD_INFO[modalCard].number).padStart(2, "0")} / 50`}</span>
              <button
                type="button"
                aria-label={t("Fermer", "Close", "Đóng")}
                onClick={closeModal}
              >
                <Icon name="close" size={22} />
              </button>
            </header>
            <div className="playground-sheet">
              <PlaygroundCard card={modalCard} />
            </div>
          </dialog>,
          document.body,
        )}
    </div>
  );
}
