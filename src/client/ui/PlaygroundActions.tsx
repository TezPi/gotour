import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Action, PublicState } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import Icon from "./Icon.js";
import type { RuleKey } from "./playground-art.js";
import RulePrint from "./RulePrint.js";

const OFFER_RULES = {
  loan: "p2pLending",
  venture: "jointVenture",
  lease: "sublease",
  alliance: "alliances",
} as const;

export function decisionRule(
  pending: PublicState["pending"],
  action?: Action,
): RuleKey | null {
  switch (pending?.kind) {
    case "career":
      return "careers";
    case "loan-due":
      return "refinance";
    case "offer":
      return OFFER_RULES[pending.offer.type];
    case "hui":
      return "choiHui";
    case "auction":
      return pending.seller === null ? "foreclosureAuction" : "reverseAuction";
    case "island":
      return action?.type === "CommunityService" ? "communityService" : null;
    case "build":
      if (action?.type === "BuildMall") return "mall";
      if (action?.type === "Reclassify") return "zoning";
      return action?.type === "Build" && action.loan
        ? "constructionLoans"
        : null;
    default:
      return null;
  }
}

function operationRule(action: Action): RuleKey | null {
  switch (action.type) {
    case "TakeBankLoan":
    case "RepayLoan":
      return "bankLoans";
    case "BuyBond":
    case "SellBond":
      return "bonds";
    case "Deposit":
    case "Withdraw":
      return "deposits";
    case "BuyCover":
      return "insurance";
    case "Venture":
      return "venture";
    case "Chapter11":
      return "chapter11";
    case "UseCareerSkill":
      return "careers";
    case "PlaygroundEstate":
      return action.kind === "homestay"
        ? "homestay"
        : action.kind === "heritage"
          ? "heritageZone"
          : action.kind === "compound"
            ? "compoundEstate"
            : "residentialZoning";
    case "TakeHotLoan":
      return "hotLoan";
    case "DrawPlaygroundCard":
      return "playgroundEvents";
    case "Propose":
      return OFFER_RULES[action.offer.type];
    default:
      return null;
  }
}

type Operation = { action: Action; label: string; key: string };
type Props = {
  operations: Operation[];
  disabled: boolean;
  disabledReason?: string;
  act: (action: Action) => void;
};

/** Group optional actions so a long list of possible offers never hides Roll. */
export default function PlaygroundActions({
  operations,
  disabled,
  disabledReason,
  act,
}: Props) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, [open]);
  const current = operations.find((item) => item.key === key) ?? operations[0];
  if (!current) return null;
  const rule = operationRule(current.action);
  const title = t("Opérations", "Transactions", "Giao dịch");
  return (
    <>
      <ActionButton
        type="button"
        className="button roll-extra"
        disabled={disabled}
        disabledReason={disabledReason}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="bank" size={18} />
        {title}
      </ActionButton>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className="playground-dialog operations-dialog"
            aria-labelledby={id}
            onKeyDown={(event) => event.stopPropagation()}
            onCancel={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }}
          >
            <header className="playground-header">
              <Icon name="bank" size={24} />
              <h2 id={id}>{title}</h2>
              <button
                type="button"
                aria-label={t("Fermer", "Close", "Đóng")}
                onClick={() => setOpen(false)}
              >
                <Icon name="close" size={22} />
              </button>
            </header>
            <div className="playground-body" data-illustrated={rule !== null}>
              {rule && (
                <div className="playground-stage">
                  <RulePrint key={rule} rule={rule} title={current.label} />
                </div>
              )}
              <div className="operations-panel">
                <div className="playground-list">
                  {operations.map((item) => (
                    <button
                      type="button"
                      key={item.key}
                      aria-pressed={current === item}
                      onClick={() => setKey(item.key)}
                    >
                      <strong>{item.label}</strong>
                      {current === item && <Icon name="check" size={18} />}
                    </button>
                  ))}
                </div>
                <ActionButton
                  type="button"
                  className="button primary"
                  disabled={disabled}
                  disabledReason={disabledReason}
                  onClick={() => {
                    setOpen(false);
                    act(current.action);
                  }}
                >
                  {current.label}
                  <Icon name="arrow" size={20} />
                </ActionButton>
              </div>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
