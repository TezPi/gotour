import {
  lazy,
  Suspense,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { EXTRA_RULES, type ExtraRule } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import Icon from "./Icon.js";
import { ruleImage } from "./playground-art.js";
import "./PlaygroundRulesDialog.css";

const RuleBook = lazy(async () => ({
  default: (await import("./Playground.js")).RuleBook,
}));

export type RuleCategory =
  | "all"
  | "selected"
  | "loans"
  | "markets"
  | "invest"
  | "rivalry"
  | "society"
  | "finance"
  | "expansion";

type RuleMeta = {
  readonly number: number;
  readonly category: Exclude<RuleCategory, "all" | "selected">;
  readonly label: readonly [fr: string, en: string, vi: string];
  readonly summary: readonly [fr: string, en: string, vi: string];
};

export const SELECTABLE_EXTRA_RULES: readonly ExtraRule[] = EXTRA_RULES.filter(
  (rule) => rule !== "playgroundEvents" && rule !== "careers",
);

export const EXTRA_RULE_META: Readonly<
  Record<Exclude<ExtraRule, "playgroundEvents" | "careers">, RuleMeta>
> = {
  p2pLending: {
    number: 4,
    category: "loans",
    label: [
      "4. Prêt entre joueurs",
      "4. Peer-to-peer lending",
      "4. Cho vay ngang hàng",
    ],
    summary: [
      "Prêtez entre joueurs avec un terrain en garantie.",
      "Players lend to each other with property collateral.",
      "Người chơi tự cho nhau vay, thế chấp bằng ô đất.",
    ],
  },
  foreclosureAuction: {
    number: 5,
    category: "loans",
    label: [
      "5. Enchère de saisie",
      "5. Foreclosure auction",
      "5. Đấu giá phát mãi",
    ],
    summary: [
      "Les biens saisis sont mis aux enchères à 50%.",
      "Seized properties go to public auction from 50% value.",
      "Tài sản nợ xấu bị tịch thu được đấu giá từ 50% giá trị.",
    ],
  },
  cycles: {
    number: 6,
    category: "markets",
    label: ["6. Cycles économiques", "6. Economic cycles", "6. Chu kỳ kinh tế"],
    summary: [
      "3 doubles font basculer entre Surchauffe, Récession et Normal.",
      "3 doubles switch between Boom, Recession and Stable markets.",
      "3 lần đổ đôi xoay vòng Sốt đất (+50% thuê) và Suy thoái (-50%).",
    ],
  },
  bubbles: {
    number: 7,
    category: "markets",
    label: [
      "7. Bulle immobilière",
      "7. Property bubble",
      "7. Bong bóng bất động sản",
    ],
    summary: [
      "Un groupe à 3 hôtels risque d'éclater (-70% loyer sur 2 tours).",
      "A 3-Hotel colour set can burst (-70% rent for 2 laps).",
      "Cụm màu có 3 khách sạn dễ vỡ bong bóng (-70% thuê trong 2 vòng).",
    ],
  },
  infrastructure: {
    number: 8,
    category: "markets",
    label: [
      "8. Effet infrastructure",
      "8. Infrastructure synergy",
      "8. Sốt đất theo hạ tầng",
    ],
    summary: [
      "Les villes voisines de vos plages gagnent +30% de loyer.",
      "Cities adjacent to a beach you own earn +30% rent.",
      "Đất kề bên Ga/bãi biển bạn sở hữu tăng thêm 30% tiền thuê.",
    ],
  },
  inflation: {
    number: 9,
    category: "markets",
    label: ["9. Inflation", "9. Inflation", "9. Lạm phát"],
    summary: [
      "Tous les 5 tours, salaires, coûts et loyers grimpent de 10%.",
      "Every 5 laps, salary, build costs and rents rise by 10%.",
      "Mỗi 5 vòng, lương qua Bắt Đầu, giá xây và tiền thuê tăng 10%.",
    ],
  },
  bonds: {
    number: 10,
    category: "markets",
    label: ["10. Obligations", "10. Bank bonds", "10. Trái phiếu ngân hàng"],
    summary: [
      "Achetez 100k d'obligations, recevez 15k par passage au Départ.",
      "Buy 100k bonds paying 15k every Start pass; sell back anytime.",
      "Mua trái phiếu 100k, nhận lãi 15k mỗi lần qua Bắt Đầu.",
    ],
  },
  mall: {
    number: 11,
    category: "invest",
    label: [
      "11. Centre commercial",
      "11. Commercial conversion",
      "11. Trung tâm thương mại",
    ],
    summary: [
      "Transformez un Hôtel en centre commercial (loyer x2 + 10k passage).",
      "Upgrade a Hotel to a mall: 2x rent plus 10k pass-by fee.",
      "Nâng Khách sạn thành TTTM: thuê x2, thu 10k cả khi đi lướt qua.",
    ],
  },
  jointVenture: {
    number: 12,
    category: "invest",
    label: ["12. Copropriété", "12. Joint venture", "12. Hùn vốn đồng sở hữu"],
    summary: [
      "Deux joueurs achètent ensemble et partagent le loyer 50/50.",
      "Two players co-own and build a city, splitting rent.",
      "Hai người cùng góp vốn mua và xây trên 1 ô đất, chia đôi tiền thuê.",
    ],
  },
  zoning: {
    number: 13,
    category: "invest",
    label: ["13. Reclassement", "13. Zoning", "13. Quy hoạch đổi màu đất"],
    summary: [
      "Déplacez une ville isolée dans un groupe de couleur voisin.",
      "Move a lone city into a neighbouring colour set.",
      "Chuyển 1 ô đất lẻ sang nhóm màu liền kề để ghép bộ độc quyền.",
    ],
  },
  eminentDomain: {
    number: 14,
    category: "invest",
    label: [
      "14. Expropriation",
      "14. Eminent domain",
      "14. Giải phóng mặt bằng",
    ],
    summary: [
      "Une autoroute reprend une ville contre 150% du terrain + 100% bâti.",
      "Highway clears a random city for 150% land + 100% buildings.",
      "Mở đường cao tốc qua 1 ô: đền bù 150% tiền đất và 100% tiền xây.",
    ],
  },
  sublease: {
    number: 15,
    category: "invest",
    label: ["15. Sous-location", "15. Subleasing", "15. Cho thuê lại đất"],
    summary: [
      "Louez votre terrain 3 tours : le locataire garde 70% des loyers.",
      "Lease land for 3 laps; tenant builds and keeps 70% of rent.",
      "Cho thuê lại đất 3 vòng: người thuê tự xây và hưởng 70% tiền thuê.",
    ],
  },
  maintenance: {
    number: 16,
    category: "invest",
    label: ["16. Entretien", "16. Maintenance cost", "16. Bảo trì công trình"],
    summary: [
      "3 jets impairs de suite coûtent 10k/maison, 40k/hôtel.",
      "3 odd rolls in a row charge 10k/house, 40k/Hotel upkeep.",
      "3 lượt đổ số lẻ liên tiếp: nộp 10k/nhà, 40k/KS phí bảo trì.",
    ],
  },
  takeover: {
    number: 17,
    category: "rivalry",
    label: ["17. OPA hostile", "17. Hostile takeover", "17. Thâu tóm thù địch"],
    summary: [
      "Rachetez un terrain nu adverse à 2,5x son prix hors monopole.",
      "Buy an opponent's empty land at 2.5x unless set is complete.",
      "Mua đứt đất trống của đối thủ giá 2,5 lần (trừ khi đủ bộ màu).",
    ],
  },
  insurance: {
    number: 18,
    category: "rivalry",
    label: ["18. Assurances", "18. Insurance policies", "18. Bảo hiểm rủi ro"],
    summary: [
      "30k/tour pour couvrir sinistres (80%) ou défaut (2 tours).",
      "Pay 30k/lap for disaster (80% back) or default protection.",
      "Đóng 30k/vòng: thiên tai đền 80%, vỡ nợ được gia hạn 2 vòng.",
    ],
  },
  reverseAuction: {
    number: 19,
    category: "rivalry",
    label: [
      "19. Enchère inversée",
      "19. Emergency auction",
      "19. Đấu giá ngược",
    ],
    summary: [
      "En manque de cash, mettez vite un bien aux enchères.",
      "Short of cash, auction one of your properties to players.",
      "Cần tiền gấp: mở đấu giá nhanh 1 tài sản cho bàn tranh mua.",
    ],
  },
  alliances: {
    number: 20,
    category: "rivalry",
    label: [
      "20. Cartel",
      "20. Real estate alliance",
      "20. Liên minh bất động sản",
    ],
    summary: [
      "Alliés voisins : +20% contre les autres, -50% entre alliés.",
      "Neighbouring allies charge others +20% and each other -50%.",
      "Liên minh 2 nhóm màu kề nhau: đối thủ +20% thuê, đồng minh -50%.",
    ],
  },
  communityService: {
    number: 21,
    category: "rivalry",
    label: [
      "21. Travaux d'intérêt général",
      "21. Community service",
      "21. Lao động công ích",
    ],
    summary: [
      "Quittez l'Île plus tôt en payant 10k/tour au plus pauvre.",
      "Leave Island early by paying 10k/turn to the poorest player.",
      "Nộp 10k mỗi lượt cho người ít tiền nhất để sớm rời Đảo Hoang.",
    ],
  },
  tolls: {
    number: 22,
    category: "rivalry",
    label: ["22. Péages", "22. Transit tolls", "22. Trạm thu phí"],
    summary: [
      "Avec 2 plages, encaissez 10k sur chaque joueur qui passe.",
      "Own 2+ beaches to collect 10k from every player passing them.",
      "Sở hữu từ 2 Ga/bãi biển: thu 10k từ mọi đối thủ đi ngang qua.",
    ],
  },
  progressiveTax: {
    number: 23,
    category: "society",
    label: ["23. Impôt progressif", "23. Progressive tax", "23. Thuế lũy tiến"],
    summary: [
      "Case Impôt : 0% sous 300k, 10% jusqu'à 700k, 20% au-delà.",
      "Tax tile scales by net worth: 0% (<300k), 10% (<=700k), 20%.",
      "Ô Thuế tính theo tài sản: <300k miễn, <=700k nộp 10%, >700k nộp 20%.",
    ],
  },
  vacantTax: {
    number: 24,
    category: "society",
    label: [
      "24. Taxe sur terrain vide",
      "24. Vacant land tax",
      "24. Thuế đất bỏ trống",
    ],
    summary: [
      "Un terrain vide depuis 3 tours paie 15k par tour.",
      "Unbuilt land held for 3 laps pays a 15k penalty each lap.",
      "Đất mua bỏ trống quá 3 vòng không xây bị phạt 15k mỗi vòng.",
    ],
  },
  inheritance: {
    number: 25,
    category: "society",
    label: ["25. Héritage", "25. Inheritance card", "25. Thẻ Di sản thừa kế"],
    summary: [
      "Héritez d'une ville vide pour seulement 30% de son prix.",
      "Claim an unbuilt city for 30% of its market price.",
      "Thừa kế 1 ô đất chưa xây với giá ưu đãi chỉ 30%.",
    ],
  },
  communityFund: {
    number: 26,
    category: "society",
    label: [
      "26. Fonds solidaire",
      "26. Community relief fund",
      "26. Quỹ phúc lợi cộng đồng",
    ],
    summary: [
      "Impôts et amendes vont dans un pot remis au plus pauvre.",
      "Taxes and fines pool into a relief fund for the poorest player.",
      "Tiền thuế và phạt gom vào Quỹ giữa bàn, chia cho người nghèo nhất.",
    ],
  },
  deposits: {
    number: 27,
    category: "finance",
    label: [
      "27. Dépôt à terme",
      "27. Fixed deposit",
      "27. Tiết kiệm có kỳ hạn",
    ],
    summary: [
      "Bloquez 100k+ sur 2 tours pour +20% (retrait anticipé -15%).",
      "Lock 100k+ for 2 laps to earn +20% (early withdrawal -15%).",
      "Gửi tiết kiệm tối thiểu 100k khóa 2 vòng nhận lãi 20%.",
    ],
  },
  venture: {
    number: 28,
    category: "finance",
    label: [
      "28. Capital-risque",
      "28. Venture capital",
      "28. Quỹ đầu tư mạo hiểm",
    ],
    summary: [
      "Misez 50k et lancez un dé : 1 perd, 4-5 x2, 6 x4.",
      "Stake 50k and roll a die: 1 loses, 2-3 even, 4-5 x2, 6 x4.",
      "Góp 50k tung 1 xúc xắc: ra 1 mất, 2-3 hòa, 4-5 thắng x2, 6 thắng x4.",
    ],
  },
  chapter11: {
    number: 29,
    category: "finance",
    label: [
      "29. Protection de faillite",
      "29. Bankruptcy protection",
      "29. Bảo hộ phá sản",
    ],
    summary: [
      "Gèle vos dettes 2 tours sans pouvoir acheter ni construire.",
      "Freeze debts for 2 laps; no buying or building meanwhile.",
      "Đóng băng nợ 2 vòng, đổi lại tạm ngừng mua đất và xây nhà.",
    ],
  },
  choiHui: {
    number: 31,
    category: "finance",
    label: ["31. Tontine", "31. Savings circle", "31. Chơi hụi"],
    summary: [
      "Cotisez 20k au Départ, enchérissez pour remporter la cagnotte.",
      "Pay 20k at Start, bid interest for the pot, repay 25k/lap.",
      "Góp 20k qua Bắt Đầu, đấu lãi hốt hụi; người hốt chót hưởng trọn lãi.",
    ],
  },
  bankLoans: {
    number: 32,
    category: "loans",
    label: [
      "32. Prêt bancaire",
      "32. Bank cash loan",
      "32. Vay tiền ngân hàng",
    ],
    summary: [
      "Empruntez du cash avant de lancer selon votre note de crédit.",
      "Borrow cash proactively by credit tier (collateral or tier S).",
      "Chủ động vay tiền mặt ngân hàng trước khi đổ theo hạng tín dụng.",
    ],
  },
  cornerGoldLand: {
    number: 33,
    category: "expansion",
    label: [
      "33. Terrain d'angle",
      "33. Corner gold land",
      "33. Đất vàng 2 mặt tiền",
    ],
    summary: [
      "Les cases près des coins rapportent +25% loyer (+20% coût bâti).",
      "Corner-adjacent cities earn +25% rent and cost +20% to build.",
      "Ô đất sát 4 góc bàn cờ tăng +25% tiền thuê, chi phí xây +20%.",
    ],
  },
  homestay: {
    number: 34,
    category: "expansion",
    label: ["34. Homestay", "34. Homestay / Airbnb", "34. Homestay / Airbnb"],
    summary: [
      "Investissez 40k : recevez 20k à chaque jet de 7 ou 11.",
      "Pay 40k on a built city: earn 20k whenever anyone rolls 7 or 11.",
      "Đầu tư 40k trên ô đã xây: ai đổ tổng 7 hoặc 11 nhận ngay 20k.",
    ],
  },
  heritageZone: {
    number: 35,
    category: "expansion",
    label: ["35. Phố Cổ", "35. Heritage zone", "35. Bảo tồn Phố Cổ"],
    summary: [
      "50k : +40% loyer et immunité rachat/séisme, sans Hôtel.",
      "Pay 50k: +40% rent & buyout/quake immunity, capped below Hotel.",
      "Chi 50k: tăng 40% thuê, miễn mua lại/động đất, không xây KS.",
    ],
  },
  compoundEstate: {
    number: 36,
    category: "expansion",
    label: ["36. Compound", "36. Compound estate", "36. Khu đô thị Compound"],
    summary: [
      "80k sur un groupe bâti : +20% loyer et anti-rachat/échange.",
      "Pay 80k on a built set: +20% rent and buyout/swap immunity.",
      "Chi 80k khóa bộ màu từ 2 nhà/ô: +20% thuê, miễn mua lại/tráo đất.",
    ],
  },
  foundationCollapse: {
    number: 37,
    category: "expansion",
    label: ["37. Sập móng", "37. Foundation risk", "37. Sự cố sập móng"],
    summary: [
      "Monter 2+ niveaux d'un coup lance un dé de sécurité (1 = -1 niveau ou 40k).",
      "Building 2+ levels at once rolls safety die: 1 costs 40k or -1 level.",
      "Xây vượt 2+ cấp 1 lượt phải tung kiểm định: ra 1 mất 40k hoặc tụt 1 cấp.",
    ],
  },
  residentialZoning: {
    number: 38,
    category: "expansion",
    label: ["38. Zonage", "38. Residential zoning", "38. Lên thổ cư"],
    summary: [
      "Terrain nu -30% mais 2 tours d'attente + 30k avant de bâtir.",
      "Raw land costs 30% less; wait 2 rounds + 30k to zone before building.",
      "Mua đất nông nghiệp rẻ 30%, chờ 2 vòng + 30k lên thổ cư mới được xây.",
    ],
  },
  hotLoan: {
    number: 39,
    category: "loans",
    label: ["39. Prêt express", "39. Hot loan", "39. Vay vốn nóng"],
    summary: [
      "100k immédiat avant de jouer, remboursable +20%/tour après 2 tours.",
      "Borrow 100k instantly before rolling; repay +20%/lap after 2 laps.",
      "Vay nóng 100k tức thì trước khi đổ, trả lãi 20%/vòng sau 2 vòng.",
    ],
  },
};

const CATEGORIES: readonly {
  readonly id: RuleCategory;
  readonly label: readonly [fr: string, en: string, vi: string];
}[] = [
  { id: "all", label: ["Toutes", "All", "Tất cả"] },
  { id: "selected", label: ["Actives", "Enabled", "Đang bật"] },
  {
    id: "loans",
    label: ["Prêts & Crédit", "Loans & Credit", "Vay & Tín dụng"],
  },
  { id: "markets", label: ["Marché", "Market", "Thị trường"] },
  { id: "invest", label: ["Immobilier", "Real Estate", "Đầu tư & Xây dựng"] },
  { id: "rivalry", label: ["Tactique", "Tactics", "Đối kháng"] },
  {
    id: "society",
    label: ["Taxes & Social", "Tax & Society", "Thuế & Xã hội"],
  },
  { id: "finance", label: ["Finances", "Finance", "Tài chính"] },
  { id: "expansion", label: ["Extension Pro", "Pro Expansion", "Mở rộng Pro"] },
];

/** Strip Vietnamese & Latin diacritics so typing "thue" matches "Thuế". */
function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export default function PlaygroundRulesDialog({
  enabled,
  disabled,
  onChange,
  onClose,
}: {
  enabled: readonly ExtraRule[];
  disabled: boolean;
  onChange: (next: ExtraRule[]) => void;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const [category, setCategory] = useState<RuleCategory>("all");
  const [query, setQuery] = useState("");
  const [previewRule, setPreviewRule] = useState<ExtraRule | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const enabledSet = useMemo(() => new Set(enabled), [enabled]);
  const selectableEnabledCount = useMemo(
    () => SELECTABLE_EXTRA_RULES.filter((r) => enabledSet.has(r)).length,
    [enabledSet],
  );

  // Ordered by canonical card number (#4 -> #39) for effortless scanning.
  const orderedRules = useMemo(
    () =>
      [...SELECTABLE_EXTRA_RULES].sort(
        (a, b) =>
          EXTRA_RULE_META[a as keyof typeof EXTRA_RULE_META].number -
          EXTRA_RULE_META[b as keyof typeof EXTRA_RULE_META].number,
      ),
    [],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<RuleCategory, number> = {
      all: orderedRules.length,
      selected: selectableEnabledCount,
      loans: 0,
      markets: 0,
      invest: 0,
      rivalry: 0,
      society: 0,
      finance: 0,
      expansion: 0,
    };
    for (const rule of orderedRules) {
      const cat =
        EXTRA_RULE_META[rule as keyof typeof EXTRA_RULE_META].category;
      counts[cat] += 1;
    }
    return counts;
  }, [orderedRules, selectableEnabledCount]);

  const filteredRules = useMemo(() => {
    const needle = foldText(query.trim());
    return orderedRules.filter((rule) => {
      const meta = EXTRA_RULE_META[rule as keyof typeof EXTRA_RULE_META];
      if (category === "selected" && !enabledSet.has(rule)) return false;
      if (
        category !== "all" &&
        category !== "selected" &&
        meta.category !== category
      )
        return false;
      if (!needle) return true;
      const haystack = foldText(
        `${meta.number} ${t(...meta.label)} ${t(...meta.summary)}`,
      );
      return haystack.includes(needle);
    });
  }, [orderedRules, category, query, enabledSet, t]);

  useLayoutEffect(() => {
    const opener = document.activeElement;
    const element = dialogRef.current;
    element?.showModal();
    searchRef.current?.focus({ preventScroll: true });
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);

  const toggleRule = (rule: ExtraRule) => {
    if (disabled) return;
    if (enabledSet.has(rule)) {
      onChange(enabled.filter((item) => item !== rule));
    } else {
      onChange([...enabled, rule]);
    }
  };

  const applyToFiltered = (enable: boolean) => {
    if (disabled || filteredRules.length === 0) return;
    const next = new Set(enabled);
    for (const rule of filteredRules) {
      if (enable) next.add(rule);
      else next.delete(rule);
    }
    onChange(EXTRA_RULES.filter((rule) => next.has(rule)));
  };

  const clearAllRules = () => {
    if (disabled) return;
    onChange(
      enabled.filter(
        (rule) => rule === "careers" || rule === "playgroundEvents",
      ),
    );
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="pg-rules-dialog"
      aria-label={t(
        "Sélectionner les règles du Terrain de jeu",
        "Select Playground rules",
        "Chọn Luật Sân Chơi",
      )}
      onKeyDown={(event) => {
        event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!previewRule) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="pg-rules-shell">
        <header className="pg-rules-header">
          <div className="pg-rules-title-group">
            <h2>
              {t("Luật Sân Chơi", "Playground Rules", "Chọn Luật Sân Chơi")}
            </h2>
            <span className="pg-rules-badge">
              {t(
                `${selectableEnabledCount}/${orderedRules.length} actives`,
                `${selectableEnabledCount}/${orderedRules.length} enabled`,
                `Đã bật ${selectableEnabledCount}/${orderedRules.length} luật`,
              )}
            </span>
          </div>
          <button
            type="button"
            className="pg-rules-close"
            aria-label={t("Fermer", "Close", "Đóng")}
            onClick={onClose}
          >
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className="pg-rules-toolbar">
          <div className="pg-rules-search-row">
            <label className="pg-rules-search">
              <Icon name="search" size={16} />
              <input
                ref={searchRef}
                type="search"
                value={query}
                placeholder={t(
                  "Rechercher par nom, numéro ou mot-clé…",
                  "Search by name, number or keyword…",
                  "Tìm theo tên, số luật hoặc từ khóa (vd: thuế, vay, 33…)",
                )}
                onChange={(event) => setQuery(event.currentTarget.value)}
              />
              {query && (
                <button
                  type="button"
                  className="pg-rules-search-clear"
                  aria-label={t(
                    "Effacer la recherche",
                    "Clear search",
                    "Xóa tìm kiếm",
                  )}
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </label>

            {!disabled && (
              <div className="pg-rules-bulk">
                <button
                  type="button"
                  className="pg-rules-bulk-btn"
                  disabled={filteredRules.length === 0}
                  onClick={() => applyToFiltered(true)}
                >
                  {t("Tout cocher", "Enable shown", "Bật tất cả đang lọc")}
                </button>
                <button
                  type="button"
                  className="pg-rules-bulk-btn"
                  disabled={filteredRules.length === 0}
                  onClick={() => applyToFiltered(false)}
                >
                  {t("Tout décocher", "Disable shown", "Bỏ đang lọc")}
                </button>
                {selectableEnabledCount > 0 && (
                  <button
                    type="button"
                    className="pg-rules-bulk-btn pg-rules-bulk-btn--danger"
                    onClick={clearAllRules}
                  >
                    {t("Réinitialiser", "Clear all", "Bỏ hết")}
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            className="pg-rules-filters"
            role="tablist"
            aria-label={t(
              "Catégories de règles",
              "Rule categories",
              "Bộ lọc nhóm luật",
            )}
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                className="pg-rules-chip"
                data-active={category === cat.id}
                onClick={() => setCategory(cat.id)}
              >
                <span>{t(...cat.label)}</span>
                <span className="pg-rules-chip-count">
                  {categoryCounts[cat.id]}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="pg-rules-body">
          {filteredRules.length === 0 ? (
            <div className="pg-rules-empty">
              <p>
                {t(
                  "Aucune règle ne correspond à ce filtre.",
                  "No rules match your current filter.",
                  "Không tìm thấy luật nào khớp với bộ lọc hiện tại.",
                )}
              </p>
              <button
                type="button"
                className="pg-rules-bulk-btn"
                onClick={() => {
                  setCategory("all");
                  setQuery("");
                }}
              >
                {t(
                  "Afficher toutes les règles",
                  "Show all rules",
                  "Xem tất cả luật",
                )}
              </button>
            </div>
          ) : (
            <div className="pg-rules-grid">
              {filteredRules.map((rule) => {
                const meta =
                  EXTRA_RULE_META[rule as keyof typeof EXTRA_RULE_META];
                const checked = enabledSet.has(rule);
                const img = ruleImage(rule);
                const label = t(...meta.label);
                return (
                  <div
                    key={rule}
                    className="pg-rule-card"
                    data-checked={checked}
                    data-disabled={disabled}
                  >
                    <label className="pg-rule-card-main">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleRule(rule)}
                      />
                      {img && (
                        <img
                          className="pg-rule-thumb"
                          src={img}
                          alt=""
                          loading="lazy"
                        />
                      )}
                      <div className="pg-rule-text">
                        <div className="pg-rule-heading">
                          <span className="pg-rule-num">#{meta.number}</span>
                          <strong className="pg-rule-name">
                            {label.replace(/^\d+\.\s*/, "")}
                          </strong>
                        </div>
                        <p className="pg-rule-desc">{t(...meta.summary)}</p>
                      </div>
                    </label>
                    <button
                      type="button"
                      className="pg-rule-inspect"
                      title={t(
                        "Voir la carte",
                        "Inspect rule card",
                        "Xem chi tiết thẻ luật",
                      )}
                      aria-label={`${t("Voir la carte", "Inspect rule card", "Xem chi tiết")} - ${label}`}
                      onClick={() => setPreviewRule(rule)}
                    >
                      <Icon name="book" size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <footer className="pg-rules-footer">
          <span className="pg-rules-footer-info">
            {t(
              `Affichage : ${filteredRules.length}/${orderedRules.length} · ${selectableEnabledCount} activées`,
              `Showing ${filteredRules.length}/${orderedRules.length} · ${selectableEnabledCount} enabled`,
              `Đang hiện ${filteredRules.length}/${orderedRules.length} luật · Đã chọn ${selectableEnabledCount}`,
            )}
          </span>
          <button
            type="button"
            className="button primary pg-rules-done"
            onClick={onClose}
          >
            {t("Terminer", "Done", "Xong")}
          </button>
        </footer>

        {previewRule && (
          <Suspense fallback={null}>
            <RuleBook
              start={previewRule}
              onClose={() => setPreviewRule(null)}
            />
          </Suspense>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
