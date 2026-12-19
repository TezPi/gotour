import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";
import { type RuleKey, ruleImage } from "./playground-art.js";
import "./RulePrint.css";

export default function RulePrint({
  rule,
  title,
}: {
  rule: RuleKey;
  title: string;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const print = ruleImage(rule);
  const zoom = t("Agrandir la carte", "Enlarge card", "Phóng to thẻ");
  if (!print || failed) return null;
  return (
    <>
      <button
        type="button"
        className="rule-print"
        aria-haspopup="dialog"
        aria-label={`${zoom} - ${title}`}
        title={zoom}
        onClick={() => setOpen(true)}
      >
        <img
          src={print}
          alt={title}
          lang="vi"
          decoding="async"
          onError={() => setFailed(true)}
        />
        <span>
          <Icon name="fullscreen" size={17} />
          {zoom}
        </span>
      </button>
      {open &&
        createPortal(
          <PrintViewer
            src={print}
            title={title}
            close={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

function PrintViewer({
  src,
  title,
  close,
}: {
  src: string;
  title: string;
  close: () => void;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const [original, setOriginal] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="print-viewer"
      aria-label={title}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <div className="print-controls">
        <button type="button" onClick={() => setOriginal(!original)}>
          <Icon name={original ? "fullscreen" : "search"} size={18} />
          {original ? t("Ajuster", "Fit", "Vừa màn hình") : "100%"}
        </button>
        <button
          type="button"
          onClick={close}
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
        <img src={src} alt={title} lang="vi" />
      </div>
    </dialog>
  );
}
