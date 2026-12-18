import { motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  type ChanceCard,
  CLASSIC_CHANCE_CARDS,
  CLASSIC_FORTUNE_CARDS,
  chanceDeck,
  type GameConfig,
  isClassicFortuneCard,
  usesClassicDualDeck,
} from "../../shared/engine/index.js";
import { useDirector } from "../director/director.js";
import { useLocale } from "../i18n.js";
import CardArt from "./CardArt.js";
import {
  describeChanceCard,
  describeChanceCardDetails,
} from "./chance-display.js";
import Icon from "./Icon.js";
import "./LuckCardHelp.css";

/** A reference catalogue: browsing cards never draws or plays one. */
export default function LuckCardHelp({ config }: { config: GameConfig }) {
  const { t } = useLocale();
  const { reducedMotion } = useDirector();
  const id = useId();
  const [selected, setSelected] = useState<{
    card: ChanceCard;
    trigger: HTMLButtonElement;
  } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!selected || !dialog.current) return;
    const element = dialog.current;
    element.showModal();
    heading.current?.focus();
    return () => {
      element.close();
      if (selected.trigger.isConnected) selected.trigger.focus();
    };
  }, [selected]);

  const dualDeck = usesClassicDualDeck(config);
  const card = selected && describeChanceCard(selected.card, config);
  const selectedDeck: "chance" | "fortune" =
    selected && isClassicFortuneCard(selected.card) ? "fortune" : "chance";

  const renderCardList = (cards: readonly ChanceCard[]) => (
    <ul className="luck-card-list">
      {cards.map((entry) => {
        const presentation = describeChanceCard(entry, config);
        return (
          <li key={entry}>
            <button
              type="button"
              className="luck-card-button"
              data-tone={presentation.tone}
              aria-haspopup="dialog"
              aria-expanded={selected?.card === entry}
              aria-controls={`${id}-detail`}
              onClick={(event) =>
                setSelected({ card: entry, trigger: event.currentTarget })
              }
            >
              <CardArt className="luck-card-thumb" card={entry} />
              <span>
                <strong>{presentation.title}</strong>
                <span className="luck-card-summary">{presentation.badge}</span>
              </span>
              <Icon name="arrow" size={14} />
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <section className="help-cards" aria-labelledby={`${id}-catalogue`}>
        <h3 id={`${id}-catalogue`} tabIndex={-1}>
          {dualDeck
            ? t(
                "Cartes Chance & Destin",
                "Chance & Fortune cards",
                "Thẻ Cơ Hội & Khí Vận",
              )
            : t("Cartes Surprise", "Luck cards", "Thẻ Cơ Hội")}
        </h3>
        <p>
          {dualDeck
            ? t(
                "Deux piles au centre du plateau : piochez Chance (?) ou Destin (✦) selon la case. Sélectionnez une carte pour lire sa règle.",
                "Two separate stacks sit at the center of the board: draw Chance (?) or Fortune (✦) depending on the space. Select any card to read its exact rule.",
                "Ở giữa bàn cờ có 2 xấp phiếu riêng biệt: ô Cơ Hội (?) rút xấp Cơ Hội (16 lá) và ô Khí Vận (✦) rút xấp Khí Vận (16 lá). Nhấn vào từng thẻ để xem luật chi tiết.",
              )
            : t(
                "Sur une case Surprise, piochez une de ces cartes. Sélectionnez une carte pour lire son effet.",
                "Draw one of these cards when you land on a Chance space. Select a card to read its effect.",
                "Khi dừng ở ô Cơ Hội, rút một lá trong danh sách này. Nhấn vào từng thẻ để xem chi tiết.",
              )}
        </p>
        {dualDeck ? (
          <div className="luck-deck-groups">
            <div className="luck-deck-group">
              <h4 className="luck-deck-heading" data-deck="chance">
                <span aria-hidden="true">?</span>
                {t(
                  `Pile Chance (${CLASSIC_CHANCE_CARDS.length} cartes)`,
                  `Chance stack (${CLASSIC_CHANCE_CARDS.length} cards)`,
                  `Xấp Cơ Hội (${CLASSIC_CHANCE_CARDS.length} lá)`,
                )}
              </h4>
              {renderCardList(CLASSIC_CHANCE_CARDS)}
            </div>
            <div className="luck-deck-group">
              <h4 className="luck-deck-heading" data-deck="fortune">
                <span aria-hidden="true">✦</span>
                {t(
                  `Pile Destin (${CLASSIC_FORTUNE_CARDS.length} cartes)`,
                  `Fortune stack (${CLASSIC_FORTUNE_CARDS.length} cards)`,
                  `Xấp Khí Vận (${CLASSIC_FORTUNE_CARDS.length} lá)`,
                )}
              </h4>
              {renderCardList(CLASSIC_FORTUNE_CARDS)}
            </div>
          </div>
        ) : (
          renderCardList([...new Set(chanceDeck(config))])
        )}
      </section>
      {selected &&
        card &&
        createPortal(
          <dialog
            ref={dialog}
            id={`${id}-detail`}
            className="luck-card-dialog"
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-description`}
            onCancel={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setSelected(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Tab") {
                const buttons = event.currentTarget.querySelectorAll("button");
                const first = buttons[0];
                const last = buttons[buttons.length - 1];
                if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first?.focus();
                } else if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  last?.focus();
                }
              }
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              setSelected(null);
            }}
            onClose={(event) => event.stopPropagation()}
          >
            <motion.article
              className="luck-card-detail"
              data-tone={card.tone}
              data-deck={dualDeck ? selectedDeck : undefined}
              initial={reducedMotion ? false : { opacity: 0.8, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.24 }}
            >
              <header>
                <span>
                  {dualDeck
                    ? selectedDeck === "fortune"
                      ? t("Carte Destin", "Fortune card", "Thẻ Khí Vận")
                      : t("Carte Chance", "Chance card", "Thẻ Cơ Hội")
                    : t("Carte Surprise", "Luck card", "Thẻ Cơ Hội")}
                </span>
                <button
                  type="button"
                  className="icon-button luck-card-close"
                  aria-label={t(
                    "Retour aux cartes",
                    "Back to cards",
                    "Quay lại danh sách thẻ",
                  )}
                  onClick={() => setSelected(null)}
                >
                  <Icon name="close" />
                </button>
              </header>
              <CardArt className="luck-card-art" card={selected.card} />
              <div className="luck-card-copy">
                <h2 ref={heading} id={`${id}-title`} tabIndex={-1}>
                  {card.title}
                </h2>
                <strong className="luck-card-impact">{card.badge}</strong>
                <p id={`${id}-description`} className="luck-card-description">
                  {card.text}
                </p>
                <ul className="luck-card-notes">
                  {describeChanceCardDetails(selected.card, config).map(
                    (note) => (
                      <li key={note}>{note}</li>
                    ),
                  )}
                </ul>
                <button
                  type="button"
                  className="button blue luck-card-back"
                  onClick={() => setSelected(null)}
                >
                  {t(
                    "Retour aux cartes",
                    "Back to cards",
                    "Quay lại danh sách thẻ",
                  )}
                </button>
              </div>
            </motion.article>
          </dialog>,
          document.body,
        )}
    </>
  );
}
