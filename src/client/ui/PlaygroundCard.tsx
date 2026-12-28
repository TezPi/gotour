import type { CSSProperties } from "react";
import type { PlaygroundCardId } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { playgroundCardImage } from "./playground-art.js";
import {
  PLAYGROUND_CARD_INFO,
  type PlaygroundCardInfo,
} from "./playground-cards-data.js";
import RulePrint from "./RulePrint.js";
import "./PlaygroundCard.css";

function PlaygroundEmblem({ icon }: { icon: PlaygroundCardInfo["icon"] }) {
  const paths: Record<PlaygroundCardInfo["icon"], string> = {
    coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v10m-3-7.5c0-1.4 1.3-2.5 3-2.5s3 1.1 3 2.5-1.3 2.2-3 2.5-3 1.1-3 2.5 1.3 2.5 3 2.5 3-1.1 3-2.5",
    house:
      "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z",
    bank: "M3 9 12 4l9 5H3Zm2 2v7m4-7v7m6-7v7m4-7v7M2 20h20",
    gavel: "M14 4 20 10l-3 3-6-6 3-3Zm-4 7 3 3-7 7-3-3 7-7ZM4 21h9",
    bolt: "M13 2 5 13h6l-1 9 9-12h-6l0-8Z",
    globe:
      "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18",
    shield: "M12 3 4 6v6c0 4.5 3.4 7.8 8 9 4.6-1.2 8-4.5 8-9V6l-8-3Z",
    chart: "M3 19h18M5 15l4-5 4 3 6-8m0 0h-4m4 0v4",
    train:
      "M5 6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6Zm0 6h14M8 20l2-3m6 3-2-3",
    megaphone:
      "M4 11v2l11 4V7L4 11Zm11-2c2 .5 3.5 1.8 3.5 3s-1.5 2.5-3.5 3M7 14l1 5h3l-1-4",
  };
  return (
    <svg
      className="pg-card-emblem"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[icon]} />
    </svg>
  );
}

/** Illustrated emerald-green & antique-gold "SAN CHOI" card with click-to-zoom artwork. */
export function PlaygroundCard({
  card,
  custom,
  compact = false,
}: {
  card?: PlaygroundCardId;
  custom?: {
    readonly number: number;
    readonly icon: PlaygroundCardInfo["icon"];
    readonly title: string;
    readonly body: string;
    readonly synergy?: string;
  };
  compact?: boolean;
}) {
  const { t } = useLocale();
  const info = card ? PLAYGROUND_CARD_INFO[card] : null;
  const num = info ? info.number : (custom?.number ?? 1);
  const icon = info ? info.icon : (custom?.icon ?? "globe");
  const title = info ? t(...info.title) : (custom?.title ?? "");
  const body = info ? t(...info.body) : (custom?.body ?? "");
  const synergy = info ? t(...info.synergy) : custom?.synergy;
  const fallback = (
    <article
      className="pg-card-ornate"
      data-compact={compact}
      style={{ "--pg-accent": "#155d38" } as CSSProperties}
    >
      <div className="pg-card-frame">
        <div className="pg-card-banner">
          <span>{t("TERRAIN DE JEU", "PLAYGROUND", "SÂN CHƠI")}</span>
        </div>
        <div className="pg-card-medallion">
          <div className="pg-card-medallion-inner">
            <PlaygroundEmblem icon={icon} />
          </div>
        </div>
        <h3 className="pg-card-title">{title}</h3>
        <p className="pg-card-body">{body}</p>
        {synergy && (
          <p className="pg-card-synergy">
            <strong>{t("Métiers :", "Careers:", "Nghề:")}</strong> {synergy}
          </p>
        )}
        <div className="pg-card-footer">
          <span>{`GOTOUR · #${String(num).padStart(2, "0")}`}</span>
        </div>
      </div>
    </article>
  );
  if (!card) return fallback;
  return (
    <div className="pg-card-print-wrap" data-compact={compact}>
      <RulePrint
        rule="playgroundEvents"
        src={playgroundCardImage(card)}
        title={title}
      >
        {fallback}
      </RulePrint>
    </div>
  );
}
