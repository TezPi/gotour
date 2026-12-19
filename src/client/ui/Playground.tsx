import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LOAN_RULES } from "../../shared/board/index.js";
import { useLocale } from "../i18n.js";
import { money } from "./board-display.js";
import Icon from "./Icon.js";
import { type RuleKey, ruleImage } from "./playground-art.js";
import RuleCard from "./RuleCard.js";
import RulePrint from "./RulePrint.js";
import "./Playground.css";

// "Sân Chơi": the expanded rule book. Each of the 30 rules says whether it can
// be played today (and where to switch it on) or is still coming.

type Text = readonly [fr: string, en: string, vi: string];
type Rule = {
  readonly key: RuleKey;
  readonly title: Text;
  /** English stands in for French until the French copy is written. */
  readonly text: readonly [en: string, vi: string];
  readonly live?: true;
};
type Group = { readonly title: Text; readonly rules: readonly Rule[] };

const B = LOAN_RULES.tiers;
const GROUPS: readonly Group[] = [
  {
    title: [
      "Prêts et crédit bancaire",
      "Bank loans and credit",
      "Hệ thống vay vốn & tín dụng ngân hàng",
    ],
    rules: [
      {
        key: "constructionLoans",
        live: true,
        title: [
          "Prêt de construction",
          "Construction loan",
          "Vay ngân hàng xây nhà",
        ],
        text: [
          `Short of cash when you build on your own city, the bank lends up to ${B.B.loanToValuePercent}% of the cost. Interest is added each pass of Start; the loan is due after ${LOAN_RULES.termLaps} laps. An unpaid loan lets the bank seize the houses and freeze the land until the debt plus ${LOAN_RULES.foreclosurePenaltyPercent}% is paid.`,
          `Thiếu tiền khi xây trên đất của mình, ngân hàng cho vay tối đa ${B.B.loanToValuePercent}% chi phí xây. Mỗi lần qua Bắt Đầu cộng lãi; phải tất toán sau ${LOAN_RULES.termLaps} vòng. Nợ xấu: ngân hàng tịch thu nhà và phong tỏa đất (không thu tiền thuê) cho đến khi trả đủ nợ kèm phạt ${LOAN_RULES.foreclosurePenaltyPercent}%.`,
        ],
      },
      {
        key: "creditRating",
        live: true,
        title: [
          "Note de crédit",
          "Credit score and limit",
          "Điểm tín dụng & hạn mức vay",
        ],
        text: [
          `Everyone starts at B (${money(B.B.limit)}, ${B.B.ratePercent}%). ${LOAN_RULES.onTimeForA} on-time repayments give A (${money(B.A.limit)}, ${B.A.ratePercent}%), ${LOAN_RULES.onTimeForS} give S (${money(B.S.limit)}, the whole cost without collateral). A default drops you to C (${money(B.C.limit)}, ${B.C.ratePercent}%, no Hotels).`,
          `Mọi người bắt đầu hạng B (${money(B.B.limit)}, lãi ${B.B.ratePercent}%). Trả đúng hạn ${LOAN_RULES.onTimeForA} lần lên A (${money(B.A.limit)}, ${B.A.ratePercent}%), ${LOAN_RULES.onTimeForS} lần lên S (${money(B.S.limit)}, vay đủ 100% không cần thế chấp). Nợ xấu xuống C (${money(B.C.limit)}, ${B.C.ratePercent}%, không được xây Khách sạn).`,
        ],
      },
      {
        key: "refinance",
        live: true,
        title: [
          "Refinancement",
          "Debt refinancing",
          "Tái cấu trúc nợ & Đảo nợ",
        ],
        text: [
          `When a loan falls due and you cannot repay it, pay the interest so far to extend it ${LOAN_RULES.refinanceLaps} laps; its rate rises by ${LOAN_RULES.refinanceRatePercent} points. Your buildings keep earning rent.`,
          `Đến hạn mà không đủ tiền: trả ngay phần lãi phát sinh để gia hạn thêm ${LOAN_RULES.refinanceLaps} vòng, lãi suất tăng thêm ${LOAN_RULES.refinanceRatePercent}%. Tài sản không bị phát mãi, vẫn thu tiền thuê.`,
        ],
      },
      {
        key: "p2pLending",
        live: true,
        title: [
          "Prêt entre joueurs",
          "Peer-to-peer lending",
          "Cho vay ngang hàng",
        ],
        text: [
          "Players lend to each other on their own terms, with a property as collateral that passes to the lender on default.",
          "Người chơi tự cho vay lẫn nhau, tự thỏa thuận tiền, lãi và tài sản thế chấp; vỡ nợ thì tài sản về tay người cho vay.",
        ],
      },
      {
        key: "foreclosureAuction",
        live: true,
        title: [
          "Enchère de saisie",
          "Foreclosure auction",
          "Đấu thầu nợ xấu & phát mãi",
        ],
        text: [
          "Seized property goes to a public auction starting at 50% of its value.",
          "Tài sản bị tịch thu được đấu giá công khai, giá khởi điểm 50% giá trị thực.",
        ],
      },
    ],
  },
  {
    title: [
      "Marché et cycles",
      "Markets and economic cycles",
      "Biến động thị trường & chu kỳ kinh tế",
    ],
    rules: [
      {
        key: "cycles",
        live: true,
        title: [
          "Cycles économiques",
          "Economic cycles",
          "Chu kỳ kinh tế toàn cờ",
        ],
        text: [
          "Three doubles in a row switch the economy between Boom (cheaper building, +50% rent), Recession (-50% rent, dearer loans) and Stable.",
          "Mỗi khi có 3 lần đổ đôi liên tiếp, kinh tế chuyển giữa Sốt đất (xây rẻ 20%, thuê +50%), Suy thoái (thuê -50%, lãi vay 20%) và Bình thường.",
        ],
      },
      {
        key: "bubbles",
        live: true,
        title: [
          "Bulle immobilière",
          "Property bubble",
          "Bong bóng bất động sản",
        ],
        text: [
          "A colour set with three Hotels becomes a bubble; when it bursts its rent falls 70% for two laps.",
          "Khu vực màu có từ 3 khách sạn rơi vào bong bóng; khi vỡ, tiền thuê giảm 70% trong 2 vòng.",
        ],
      },
      {
        key: "infrastructure",
        live: true,
        title: [
          "Effet infrastructure",
          "Infrastructure synergy",
          "Sốt đất theo hạ tầng",
        ],
        text: [
          "Cities next to a beach you own earn 30% more rent.",
          "Lô đất kề bên Ga/bãi biển của bạn được cộng thêm 30% tiền thuê.",
        ],
      },
      {
        key: "inflation",
        live: true,
        title: ["Inflation", "Inflation", "Lạm phát & trượt giá"],
        text: [
          "Every five laps the salary, building costs and rents all rise by 10%.",
          "Cứ mỗi 5 vòng, tiền thưởng qua Bắt Đầu, giá xây và tiền thuê đều tăng 10%.",
        ],
      },
      {
        key: "bonds",
        live: true,
        title: ["Obligations", "Bank bonds", "Trái phiếu ngân hàng"],
        text: [
          "Buy 100,000 bonds that pay 15,000 on each pass of Start and sell back at face value.",
          "Mua trái phiếu 100.000đ, nhận lãi 15.000đ mỗi lần qua Bắt Đầu, bán lại giá gốc bất cứ lúc nào.",
        ],
      },
    ],
  },
  {
    title: [
      "Investir et aménager",
      "Investment and planning",
      "Đầu tư, nâng cấp & quy hoạch",
    ],
    rules: [
      {
        key: "mall",
        live: true,
        title: [
          "Centre commercial",
          "Commercial conversion",
          "Cải tạo công năng tài sản",
        ],
        text: [
          "Turn a Hotel into a mall: double rent and a 10,000 fee even from players passing by.",
          "Nâng Khách sạn thành Trung tâm thương mại: tiền thuê gấp đôi, thu thêm 10.000đ phí dịch vụ cả khi đối thủ đi lướt qua.",
        ],
      },
      {
        key: "jointVenture",
        live: true,
        title: ["Copropriété", "Joint venture", "Hùn vốn đồng sở hữu"],
        text: [
          "Two players buy and build together and share the rent.",
          "Hai người cùng góp vốn mua và xây trên một khu đất, chia đôi tiền thuê.",
        ],
      },
      {
        key: "zoning",
        live: true,
        title: [
          "Reclassement",
          "Zoning and reclassification",
          "Quy hoạch & đổi màu đất",
        ],
        text: [
          "Move a lone city into a neighbouring colour set to complete it.",
          "Gộp hoặc chuyển 1 ô đất lẻ sang nhóm màu liền kề để tạo chuỗi độc quyền.",
        ],
      },
      {
        key: "eminentDomain",
        live: true,
        title: ["Expropriation", "Eminent domain", "Giải phóng mặt bằng"],
        text: [
          "A highway takes a random city: the owner gets 150% of the land and 100% of the buildings.",
          "Quy hoạch đường cao tốc qua 1 ô ngẫu nhiên: chủ đất được đền bù 150% giá đất, 100% giá xây.",
        ],
      },
      {
        key: "sublease",
        live: true,
        title: ["Sous-location", "Subleasing", "Cho thuê lại bất động sản"],
        text: [
          "Lease your land for three laps; the tenant builds and keeps 70% of the rent.",
          "Cho người khác thuê đất 3 vòng: người thuê tự xây, hưởng 70% tiền thuê, trả 30% cho chủ đất.",
        ],
      },
      {
        key: "maintenance",
        live: true,
        title: ["Entretien", "Maintenance cost", "Bảo trì & xuống cấp"],
        text: [
          "Three odd rolls in a row cost 10,000 per house and 40,000 per Hotel, or the building loses a level.",
          "Đổ ra số lẻ 3 lượt liên tiếp: trả 10.000đ/nhà, 40.000đ/khách sạn tiền bảo trì, không trả thì hạ 1 cấp.",
        ],
      },
    ],
  },
  {
    title: [
      "Rivalités",
      "Rivalry and tactics",
      "Tương tác đối kháng & chiến thuật",
    ],
    rules: [
      {
        key: "takeover",
        live: true,
        title: ["OPA hostile", "Hostile takeover", "Thâu tóm thù địch"],
        text: [
          "Buy an opponent's empty land at 2.5 times its price unless they own the whole set.",
          "Mua đứt ô đất trống của đối thủ với giá gấp 2,5 lần, trừ khi họ sở hữu trọn bộ màu.",
        ],
      },
      {
        key: "insurance",
        live: true,
        title: ["Assurances", "Insurance policies", "Bảo hiểm rủi ro đa dạng"],
        text: [
          "Pay 30,000 a lap for disaster cover (80% back) or default cover (two interest-free laps).",
          "Mua bảo hiểm 30.000đ/vòng: thiên tai đền 80%, vỡ nợ được gia hạn không lãi 2 vòng.",
        ],
      },
      {
        key: "reverseAuction",
        live: true,
        title: [
          "Enchère inversée",
          "Emergency reverse auction",
          "Đấu giá ngược khi cần tiền gấp",
        ],
        text: [
          "Short of cash, auction one of your properties to the table.",
          "Cần tiền gấp, mở đấu giá ngược 1 tài sản cho người chơi khác tranh mua.",
        ],
      },
      {
        key: "alliances",
        live: true,
        title: ["Cartel", "Real estate alliance", "Liên minh bất động sản"],
        text: [
          "Allies with neighbouring sets charge others 20% more and each other 50% less.",
          "Hai người có nhóm màu liền kề ký liên minh: đối thủ trả thêm 20%, thành viên được giảm 50%.",
        ],
      },
      {
        key: "communityService",
        live: true,
        title: [
          "Travaux d’intérêt général",
          "Bail and community service",
          "Lao động công ích",
        ],
        text: [
          "Leave the Island early by paying 10,000 a turn to the poorest player.",
          "Ở Đảo có thể nộp bảo lãnh, hoặc mỗi lượt trả 10.000đ cho người nghèo nhất để ra sớm.",
        ],
      },
      {
        key: "tolls",
        live: true,
        title: ["Péages", "Transit tolls", "Trạm thu phí"],
        text: [
          "With two beaches you charge 10,000 to everyone passing them.",
          "Sở hữu từ 2 Ga/bãi biển được đặt trạm thu phí: ai đi ngang qua đều nộp 10.000đ.",
        ],
      },
    ],
  },
  {
    title: [
      "Société et risques",
      "Society and risk",
      "Sự kiện xã hội & quản trị rủi ro",
    ],
    rules: [
      {
        key: "progressiveTax",
        live: true,
        title: [
          "Impôt progressif",
          "Progressive tax",
          "Thuế thu nhập lũy tiến",
        ],
        text: [
          "The Tax office takes nothing below 300,000, 10% up to 700,000 and 20% above.",
          "Ô Thuế: tài sản dưới 300.000đ miễn thuế, đến 700.000đ thuế 10%, trên đó 20%.",
        ],
      },
      {
        key: "vacantTax",
        live: true,
        title: [
          "Taxe sur terrain vide",
          "Vacant land tax",
          "Thuế đất bỏ trống",
        ],
        text: [
          "Land left empty for three laps pays 15,000 a lap.",
          "Đất mua để trống quá 3 vòng không xây bị phạt 15.000đ mỗi vòng.",
        ],
      },
      {
        key: "inheritance",
        live: true,
        title: ["Héritage", "Inheritance", "Di sản & thừa kế"],
        text: [
          "Inherit an empty city at 30% of its price.",
          "Chọn 1 ô đất chưa xây của người khác hoặc ngân hàng, nhận thừa kế với giá 30%.",
        ],
      },
      {
        key: "communityFund",
        live: true,
        title: [
          "Fonds solidaire",
          "Community relief fund",
          "Quỹ phúc lợi cộng đồng",
        ],
        text: [
          "Taxes and fines collect in a central fund that goes to the poorest player.",
          "Tiền thuế, phạt, phí bảo trì gom vào Quỹ phúc lợi giữa bàn, trao cho người nghèo nhất.",
        ],
      },
    ],
  },
  {
    title: [
      "Finances personnelles",
      "Personal finance",
      "Tài chính cá nhân & chiến thuật đặc biệt",
    ],
    rules: [
      {
        key: "deposits",
        live: true,
        title: ["Dépôt à terme", "Fixed deposit", "Tiết kiệm có kỳ hạn"],
        text: [
          "Lock at least 100,000 for two laps and earn 20%; early withdrawal costs 15%.",
          "Gửi tối thiểu 100.000đ khóa 2 vòng, nhận lãi 20%; rút trước hạn phạt 15%.",
        ],
      },
      {
        key: "venture",
        live: true,
        title: [
          "Capital-risque",
          "Venture capital roll",
          "Quỹ đầu tư mạo hiểm",
        ],
        text: [
          "Stake 50,000 and roll: 1 loses it, 2-3 returns it, 4-5 doubles it, 6 quadruples it.",
          "Góp 50.000đ rồi tung xúc xắc: 1 mất trắng, 2-3 hòa vốn, 4-5 thắng x2, 6 thắng x4.",
        ],
      },
      {
        key: "chapter11",
        live: true,
        title: [
          "Protection de faillite",
          "Bankruptcy protection",
          "Bảo hộ phá sản",
        ],
        text: [
          "Freeze your debts for two laps, but buy and build nothing meanwhile.",
          "Đóng băng nợ 2 vòng, đổi lại không được mua đất hay xây nhà mới trong thời gian đó.",
        ],
      },
      {
        key: "careers",
        live: true,
        title: ["Métiers", "Career cards", "Thẻ đặc quyền nghề nghiệp"],
        text: [
          "Pick a career at the start: Contractor, Banker, Broker or Lawyer, each with its own perk.",
          "Đầu trận chọn 1 nghề: Nhà thầu, Chủ ngân hàng, Môi giới hoặc Luật sư, mỗi nghề có đặc quyền riêng.",
        ],
      },
    ],
  },
];

const BONUS: Rule = {
  key: "choiHui",
  title: ["Tontine", "Savings circle", "Chơi hụi"],
  text: [
    "A preview of the savings circle card. Players contribute when passing Start and bid for a turn to collect the pool. This card is not in play.",
    "Mỗi lần qua Bắt Đầu, người chơi góp tiền vào quỹ hụi. Người cần tiền có thể đấu lãi để hốt hụi. Lá này chỉ để xem, chưa áp dụng trong ván chơi.",
  ],
};
const RULES = GROUPS.flatMap((group) => group.rules);
const DECK = [...RULES, BONUS];
const SECTIONS: readonly Text[] = [
  ["Crédit", "Banking", "Tín dụng"],
  ["Marché", "Markets", "Thị trường"],
  ["Projets", "Investment", "Đầu tư"],
  ["Stratégie", "Tactics", "Chiến thuật"],
  ["Société", "Society", "Xã hội"],
  ["Finances", "Finance", "Tài chính"],
];

export default function Playground({ compact = false }: { compact?: boolean }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const label = t("Terrain de jeu", "Playground", "Sân Chơi");
  return (
    <>
      <button
        type="button"
        className={compact ? "game-tool-button playground-tool" : "text-button"}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="book" size={18} />
        <span>{label}</span>
      </button>
      {open && <RuleBook onClose={() => setOpen(false)} />}
    </>
  );
}

export function RuleBook({
  start = "constructionLoans",
  onClose,
}: {
  start?: RuleKey;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const id = useId();
  const [selected, setSelected] = useState(start);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [direction, setDirection] = useState(1);
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const element = dialog.current;
    element?.showModal();
    heading.current?.focus();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);

  const index = DECK.findIndex((item) => item.key === selected);
  const rule = DECK[index];
  const bonus = rule === BONUS;
  const section = bonus
    ? GROUPS.length - 1
    : GROUPS.findIndex((group) => group.rules.includes(rule));
  const group = GROUPS[section];
  const title = t(...rule.title);
  const description = t(rule.text[0], rule.text[0], rule.text[1]);
  const print = ruleImage(rule.key);
  const select = (item: Rule, move = DECK.indexOf(item) > index ? 1 : -1) => {
    if (item.key === selected) return;
    setDirection(move);
    setSelected(item.key);
  };
  const step = (move: number) => {
    select(DECK[(index + move + DECK.length) % DECK.length], move);
  };
  const status = bonus
    ? t("Aperçu", "Preview", "Xem trước")
    : rule.live
      ? t("Jouable", "Playable", "Đã chơi được")
      : t("Bientôt", "Coming soon", "Sắp ra mắt");

  return createPortal(
    <dialog
      ref={dialog}
      className="playground-dialog"
      aria-labelledby={id}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
          if (
            event.target instanceof HTMLElement &&
            event.target.closest(".playground-list, .rule-print")
          )
            heading.current?.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <header className="playground-header">
        <Icon name="book" size={26} />
        <h2 ref={heading} id={id} tabIndex={-1}>
          {t("Terrain de jeu", "Playground", "Sân Chơi")}
        </h2>
        <span>
          {t(
            `${RULES.length} règles`,
            `${RULES.length} rules`,
            `${RULES.length} luật`,
          )}{" "}
          ·{" "}
          {t(
            `${GROUPS.length} thèmes`,
            `${GROUPS.length} categories`,
            `${GROUPS.length} nhóm`,
          )}
        </span>
        <button
          type="button"
          aria-label={t("Fermer", "Close", "Đóng")}
          onClick={onClose}
        >
          <Icon name="close" size={22} />
        </button>
      </header>
      <div className="playground-body">
        <div className="playground-stage">
          <div className="playground-sheet">
            {print ? (
              <RulePrint rule={rule.key} title={title} direction={direction} />
            ) : (
              <RuleCard
                key={rule.key}
                scene={bonus ? GROUPS.length : section}
                number={bonus ? "+" : String(index + 1)}
                title={title}
                text={description}
                banner={t("TERRAIN", "PLAYGROUND", "SÂN CHƠI")}
              />
            )}
          </div>
          <div className="playground-pager">
            <button
              type="button"
              aria-label={t("Précédente", "Previous card", "Thẻ trước")}
              onClick={() => step(-1)}
            >
              <Icon name="arrow" size={20} />
            </button>
            <span>
              {bonus
                ? t("Bonus", "Bonus", "Thẻ thêm")
                : `${String(index + 1).padStart(2, "0")} / ${RULES.length}`}
            </span>
            <button
              type="button"
              aria-label={t("Suivante", "Next card", "Thẻ sau")}
              onClick={() => step(1)}
            >
              <Icon name="arrow" size={20} />
            </button>
          </div>
        </div>
        <div className="playground-index">
          <nav
            className="playground-sections"
            aria-label={t("Thèmes", "Categories", "Nhóm luật")}
          >
            {GROUPS.map((item, i) => (
              <button
                type="button"
                key={item.title[1]}
                aria-pressed={i === section}
                onClick={() => select(item.rules[0])}
              >
                {t(...SECTIONS[i])}
              </button>
            ))}
          </nav>
          <h3>{t(...group.title)}</h3>
          <div className="playground-list">
            {(section === GROUPS.length - 1
              ? [...group.rules, BONUS]
              : group.rules
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item === rule}
                onClick={() => select(item)}
              >
                <span>
                  {item === BONUS
                    ? "+"
                    : String(RULES.indexOf(item) + 1).padStart(2, "0")}
                </span>
                <strong>{t(...item.title)}</strong>
                {!item.live && (
                  <small>
                    {item === BONUS
                      ? t("Aperçu", "Preview", "Xem trước")
                      : t("Bientôt", "Coming soon", "Sắp ra mắt")}
                  </small>
                )}
                {item === rule && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
          <section
            className="playground-description"
            aria-live="polite"
            aria-atomic="true"
          >
            <h4>
              {bonus
                ? title
                : t("Règle du jeu", "In-game rule", "Luật trong game")}
              <span data-live={!!rule.live}>{status}</span>
            </h4>
            {print && <p>{description}</p>}
            {rule.live && (
              <small>
                {t(
                  "À activer dans les réglages de la salle.",
                  "Enable in room settings.",
                  "Bật luật này trong Cài đặt phòng.",
                )}
              </small>
            )}
          </section>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
