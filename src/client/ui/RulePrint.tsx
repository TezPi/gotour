import { AnimatePresence, motion, useAnimate } from "motion/react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "../i18n.js";
import { useResolvedReducedMotion } from "../settings/store.js";
import Icon from "./Icon.js";
import { type RuleKey, ruleImage } from "./playground-art.js";
import "./RulePrint.css";

const DEAL = {
  raised: (direction: number) => ({
    x: 42 * direction,
    y: -14,
    rotate: 5 * direction,
    rotateY: -18 * direction,
    scale: 1.025,
    opacity: 0,
  }),
  resting: {
    x: 0,
    y: 0,
    rotate: 0,
    rotateY: 0,
    scale: 1,
    opacity: 1,
    transition: { duration: 0.34, ease: [0.18, 0.78, 0.22, 1] as const },
  },
  discarded: (direction: number) => ({
    x: -64 * direction,
    y: 7,
    rotate: -7 * direction,
    rotateY: 14 * direction,
    scale: 0.95,
    opacity: 0,
    transition: { duration: 0.18, ease: "easeIn" as const },
  }),
};

export default function RulePrint({
  rule,
  src: srcOverride,
  title,
  direction = 1,
  children,
}: {
  rule: RuleKey;
  /** Optional direct image URL (for individual Career or 50-card Playground prints). */
  src?: string;
  title: string;
  direction?: number;
  children?: ReactNode;
}) {
  const { t } = useLocale();
  const reduced = useResolvedReducedMotion();
  const [origin, setOrigin] = useState<HTMLSpanElement | null>(null);
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const stack = useRef<HTMLSpanElement>(null);
  const src = srcOverride ?? ruleImage(rule);
  const zoom = t("Agrandir la carte", "Enlarge card", "Phóng to thẻ");
  if (!src)
    return (
      <div className="rule-print-fallback">
        {children ?? <p role="status">{title}</p>}
      </div>
    );
  const ready = loaded === src;
  if (failed === src)
    return (
      <div className="rule-print-fallback">
        {children ?? <p role="status">{title}</p>}
        <button type="button" onClick={() => setFailed(undefined)}>
          <Icon name="reset" size={16} />
          {t("Recharger l’image", "Retry image", "Tải lại ảnh gốc")}
        </button>
      </div>
    );
  return (
    <>
      <motion.button
        whileHover={reduced ? undefined : { y: -3 }}
        whileTap={reduced ? undefined : { scale: 0.99 }}
        type="button"
        className="rule-print"
        aria-haspopup="dialog"
        aria-label={`${zoom} - ${title}`}
        title={zoom}
        aria-busy={!ready}
        aria-disabled={!ready}
        onClick={() => ready && setOrigin(stack.current)}
      >
        <span className="rule-print-surface">
          <span className="rule-print-stack" ref={stack} data-current={src}>
            <AnimatePresence custom={direction}>
              <motion.img
                key={src}
                src={src}
                alt={title}
                lang="vi"
                decoding="async"
                custom={direction}
                variants={DEAL}
                initial={reduced ? false : "raised"}
                animate={ready || reduced ? "resting" : "raised"}
                exit={reduced ? undefined : "discarded"}
                onLoad={() => {
                  if (stack.current?.dataset.current === src) setLoaded(src);
                }}
                onError={() => {
                  if (stack.current?.dataset.current === src) setFailed(src);
                }}
              />
            </AnimatePresence>
          </span>
        </span>
        <span className="rule-print-caption">
          <Icon name="fullscreen" size={17} />
          {zoom}
        </span>
      </motion.button>
      {origin &&
        createPortal(
          <PrintViewer
            src={src}
            title={title}
            origin={origin}
            reduced={reduced}
            close={() => setOrigin(null)}
          />,
          document.body,
        )}
    </>
  );
}

// Measure both surfaces after the native dialog has entered the top layer.
function displacement(origin: HTMLElement, image: HTMLElement) {
  const from = origin.getBoundingClientRect();
  const to = image.getBoundingClientRect();
  return {
    x: from.left + from.width / 2 - to.left - to.width / 2,
    y: from.top + from.height / 2 - to.top - to.height / 2,
    scale: from.width / Math.max(1, to.width),
  };
}

function PrintViewer({
  src,
  title,
  origin,
  reduced,
  close,
}: {
  src: string;
  title: string;
  origin: HTMLSpanElement;
  reduced: boolean;
  close: () => void;
}) {
  const { t } = useLocale();
  const [image, animate] = useAnimate<HTMLImageElement>();
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const [original, setOriginal] = useState(false);
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const element = dialog.current;
    element?.showModal();
    if (!reduced) {
      const start = displacement(origin, image.current);
      animate(
        image.current,
        { x: [start.x, 0], y: [start.y, 0], scale: [start.scale, 1] },
        { duration: 0.28, ease: [0.18, 0.8, 0.22, 1] },
      );
    }
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [origin, reduced, animate, image]);

  async function dismiss() {
    if (closing.current) return;
    closing.current = true;
    if (!reduced) {
      await animate(image.current, displacement(origin, image.current), {
        duration: 0.18,
        ease: "easeIn",
      });
    }
    close();
  }

  return (
    <dialog
      ref={dialog}
      className="print-viewer"
      aria-label={title}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void dismiss();
      }}
    >
      <div className="print-controls">
        <button type="button" onClick={() => setOriginal(!original)}>
          <Icon name={original ? "fullscreen" : "search"} size={18} />
          {original ? t("Ajuster", "Fit", "Vừa màn hình") : "100%"}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("Fermer", "Close", "Đóng")}
        >
          <Icon name="close" size={22} />
        </button>
      </div>
      <div
        className="print-scroll"
        data-original={original}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Scroll the original print with a keyboard.
        tabIndex={0}
      >
        <img
          ref={image}
          width={864}
          height={1152}
          src={src}
          alt={title}
          lang="vi"
        />
      </div>
    </dialog>
  );
}
