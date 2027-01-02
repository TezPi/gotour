import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LOAN_RULES } from "../../shared/board/index.js";
import {
  CAREERS,
  type Career,
  compatiblePlaygroundCards,
  EXTRA_RULES,
  type ExtraRule,
  PLAYGROUND_CARDS,
  type PlaygroundCardId,
} from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { money } from "./board-display.js";
import { CareerCard } from "./CareerCard.js";
import CareerChecklist, {
  nextCareerConfig,
  selectedCareers,
} from "./CareerChecklist.js";
import { CAREER_INFO } from "./careers-data.js";
import Icon from "./Icon.js";
import { PlaygroundCard } from "./PlaygroundCard.js";
import PlaygroundCardChecklist, {
  nextPlaygroundConfig,
  selectedPlaygroundCards,
} from "./PlaygroundCardChecklist.js";
import {
  careerImage,
  playgroundCardImage,
  type RuleKey,
} from "./playground-art.js";
import { PLAYGROUND_CARD_INFO } from "./playground-cards-data.js";
import RuleCard from "./RuleCard.js";
import RulePrint from "./RulePrint.js";
import "./Playground.css";

type Text = readonly [fr: string, en: string, vi: string];
type Rule = {
  readonly key: RuleKey;
  readonly title: Text;
  /** English stands in for French until the French copy is written. */
  readonly text: readonly [en: string, vi: string];
  /** Optional Profession synergy note displayed on emerald San Choi cards. */
  readonly synergy?: readonly [en: string, vi: string];
  /** Optional emerald card icon for new structural San Choi rules. */
  readonly cardIcon?:
    | "coin"
    | "house"
    | "bank"
    | "gavel"
    | "bolt"
    | "globe"
    | "shield"
    | "chart"
    | "train"
    | "megaphone";
  /** Override the fallback RuleCard illustration scene when the rule borrows another theme's art. */
  readonly scene?: number;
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
        title: ["Inflation", "Inflation", "Lạm phát & trượt giá"],
        text: [
          "Every five laps the salary, building costs and rents all rise by 10%.",
          "Cứ mỗi 5 vòng, tiền thưởng qua Bắt Đầu, giá xây và tiền thuê đều tăng 10%.",
        ],
      },
      {
        key: "bonds",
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
        title: ["Copropriété", "Joint venture", "Hùn vốn đồng sở hữu"],
        text: [
          "Two players buy and build together and share the rent.",
          "Hai người cùng góp vốn mua và xây trên một khu đất, chia đôi tiền thuê.",
        ],
      },
      {
        key: "zoning",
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
        title: ["Expropriation", "Eminent domain", "Giải phóng mặt bằng"],
        text: [
          "A highway takes a random city: the owner gets 150% of the land and 100% of the buildings.",
          "Quy hoạch đường cao tốc qua 1 ô ngẫu nhiên: chủ đất được đền bù 150% giá đất, 100% giá xây.",
        ],
      },
      {
        key: "sublease",
        title: ["Sous-location", "Subleasing", "Cho thuê lại bất động sản"],
        text: [
          "Lease your land for three laps; the tenant builds and keeps 70% of the rent.",
          "Cho người khác thuê đất 3 vòng: người thuê tự xây, hưởng 70% tiền thuê, trả 30% cho chủ đất.",
        ],
      },
      {
        key: "maintenance",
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
        title: ["OPA hostile", "Hostile takeover", "Thâu tóm thù địch"],
        text: [
          "Buy an opponent's empty land at 2.5 times its price unless they own the whole set.",
          "Mua đứt ô đất trống của đối thủ với giá gấp 2,5 lần, trừ khi họ sở hữu trọn bộ màu.",
        ],
      },
      {
        key: "insurance",
        title: ["Assurances", "Insurance policies", "Bảo hiểm rủi ro đa dạng"],
        text: [
          "Pay 30,000 a lap for disaster cover (80% back) or default cover (two interest-free laps).",
          "Mua bảo hiểm 30.000đ/vòng: thiên tai đền 80%, vỡ nợ được gia hạn không lãi 2 vòng.",
        ],
      },
      {
        key: "reverseAuction",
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
        title: ["Cartel", "Real estate alliance", "Liên minh bất động sản"],
        text: [
          "Allies with neighbouring sets charge others 20% more and each other 50% less.",
          "Hai người có nhóm màu liền kề ký liên minh: đối thủ trả thêm 20%, thành viên được giảm 50%.",
        ],
      },
      {
        key: "communityService",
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
        title: ["Héritage", "Inheritance", "Di sản & thừa kế"],
        text: [
          "Inherit an empty city at 30% of its price.",
          "Chọn 1 ô đất chưa xây của người khác hoặc ngân hàng, nhận thừa kế với giá 30%.",
        ],
      },
      {
        key: "communityFund",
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
        title: ["Dépôt à terme", "Fixed deposit", "Tiết kiệm có kỳ hạn"],
        text: [
          "Lock at least 100,000 for two laps and earn 20%; early withdrawal costs 15%.",
          "Gửi tối thiểu 100.000đ khóa 2 vòng, nhận lãi 20%; rút trước hạn phạt 15%.",
        ],
      },
      {
        key: "venture",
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
        title: [
          "Métiers (20)",
          "Career cards (20)",
          "Thẻ nghề nghiệp (20 nghề)",
        ],
        text: [
          "Pick 1 of 20 distinct professions before your first roll - each with a Passive perk, a 3-round Active Skill and a Weakness.",
          "Đầu trận chọn 1 trong 20 nghề nghiệp riêng biệt (Chủ Hụi, Môi Giới, Nhà Thầu, Giám Đốc Ngân Hàng, Luật Sư, Thanh Tra, KOL, Cá Mập CK, Logistics, Kiến Trúc Sư, Thẩm Định, F&B, Bảo Hiểm, Cầm Đồ, Founder AI, Thám Tử, Đấu Giá, Kế Toán, Tài Trợ CĐ, Năng Lượng Xanh) - mỗi nghề có Nội tại, Kỹ năng hồi 3 vòng và Điểm yếu riêng.",
        ],
      },
      {
        key: "choiHui",
        title: ["Tontine", "Savings circle", "Chơi hụi"],
        text: [
          "Pay 20,000 at Start. Once everyone pays, bid for the pot. Winners pay 25,000 per lap. The last member gets the pot and saved interest. Missed payments trigger property sales.",
          "Qua Bắt Đầu góp 20.000đ. Khi đủ người góp, đấu lãi để hốt hụi. Đã hốt thì đóng 25.000đ mỗi vòng. Người hốt chót nhận cả quỹ và lãi. Thiếu tiền sẽ bị siết đất.",
        ],
      },
      {
        key: "bankLoans",
        scene: 0,
        title: ["Prêt bancaire", "Bank cash loan", "Vay tiền ngân hàng"],
        text: [
          `Borrow cash before rolling or when settling a debt using your credit tier: tiers B/A/C pledge one property (up to ${B.B.loanToValuePercent}% of its value and tier limit), tier S borrows up to ${money(B.S.limit)} unsecured. Repay early before rolling (at least one lap of interest) or after ${LOAN_RULES.termLaps} laps; refinance or face foreclosure/collection on default.`,
          `Chủ động vay tiền mặt ngân hàng trước khi đổ xúc xắc hoặc khi thiếu tiền tránh bán đất, theo hạng tín dụng: hạng B/A/C thế chấp 1 ô đất (tối đa ${B.B.loanToValuePercent}% giá trị và hạn mức hạng), hạng S vay tín chấp tới ${money(B.S.limit)} không cần thế chấp. Có thể trả nợ sớm trước khi đổ (tối thiểu 1 vòng lãi) hoặc tất toán sau ${LOAN_RULES.termLaps} vòng; đến hạn có thể đảo nợ hoặc bị tịch thu/truy thu.`,
        ],
      },
    ],
  },
  {
    title: [
      "Extensions Terrain de jeu Pro",
      "Playground Pro Expansion",
      "Mở rộng Sân Chơi Chuyên Sâu (57 thẻ)",
    ],
    rules: [
      {
        key: "cornerGoldLand",
        cardIcon: "house",
        title: [
          "Terrain d'angle doré",
          "Corner Gold Land",
          "Đất Vàng 2 Mặt Tiền",
        ],
        text: [
          "Cities immediately next to any board corner earn +25% rent (+35% Architect) and cost +20% to build (Contractor exempt).",
          "Các ô đất nằm sát 4 góc bàn cờ tăng 25% tiền thuê (Kiến Trúc Sư +35%) nhưng chi phí xây tăng 20% (Nhà Thầu miễn phí tăng).",
        ],
        synergy: [
          "Architect (+35% rent), Contractor (no +20% build), F&B (+15k drinks).",
          "Kiến Trúc Sư (+35% thuê), Nhà Thầu (miễn tăng phí xây), F&B (+15k đồ uống).",
        ],
      },
      {
        key: "homestay",
        cardIcon: "coin",
        title: ["Homestay / Airbnb", "Homestay / Airbnb", "Homestay / Airbnb"],
        text: [
          "Pay 40,000 (25,000 Architect) on any built city: earn 20,000 from the bank whenever anyone rolls 7 or 11 (9 too for AI Founder).",
          "Đầu tư 40.000đ (Kiến Trúc Sư 25.000đ) trên ô đã xây: mỗi khi bất kỳ ai đổ tổng 7 hoặc 11 (Founder AI thêm số 9), nhận ngay 20.000đ.",
        ],
        synergy: [
          "KOL (30k payout), F&B (+10k), Architect (25k setup), AI Founder (also hits 9).",
          "KOL (nhận 30k), F&B (+10k), Kiến Trúc Sư (phí 25k), Founder AI (ăn cả số 9).",
        ],
      },
      {
        key: "heritageZone",
        cardIcon: "shield",
        title: ["Quartier historique", "Heritage Zone", "Bảo Tồn Phố Cổ"],
        text: [
          "Pay 50,000 (50% off Architect) on a city with 1-3 houses: +40% rent, immune to buyout/earthquake/eminent domain, capped below Hotel.",
          "Chi 50.000đ (Kiến Trúc Sư giảm 50%) công nhận Phố Cổ: tăng 40% thuê, miễn mua lại/động đất/giải tỏa, nhưng không được xây Khách sạn.",
        ],
        synergy: [
          "Appraiser (+70% rent), Inspector (+50% rent), Architect (-50% cost).",
          "Thẩm Định (+70% thuê), Thanh Tra (+50% thuê), Kiến Trúc Sư (giảm 50% phí).",
        ],
      },
      {
        key: "compoundEstate",
        cardIcon: "globe",
        title: ["Résidence Compound", "Compound Estate", "Khu Đô Thị Compound"],
        text: [
          "On a complete colour set with 2+ houses each (1+ Architect/Contractor), pay 80,000 to enclose it: +20% rent (+30% AI/Green) and buyout/swap immunity.",
          "Khi đủ bộ màu có từ 2 nhà/ô (Kiến Trúc Sư/Nhà Thầu từ 1 nhà), chi 80.000đ nâng cấp Compound: +20% thuê (AI/Xanh +30%), miễn mua lại/tráo đất.",
        ],
        synergy: [
          "AI Founder / Green Energy (60k cost & +30% rent), Architect / Contractor (1+ house).",
          "Founder AI / Năng Lượng Xanh (phí 60k, +30% thuê), Kiến Trúc Sư / Nhà Thầu (từ 1 nhà).",
        ],
      },
      {
        key: "foundationCollapse",
        cardIcon: "bolt",
        title: [
          "Affaissement de chantier",
          "Foundation Collapse",
          "Sự Cố Sập Móng",
        ],
        text: [
          "Raising 2+ levels in a single build rolls a safety die: on 1, pay 40,000 or lose 1 level (Contractor rerolls 1 once; Insurer/insured immune).",
          "Xây vượt từ 2 cấp trong 1 lượt phải tung xúc xắc kiểm định: ra 1 phải nộp 40.000đ gia cố hoặc sập 1 cấp nhà (Nhà Thầu tung lại 1 lần; Bảo Hiểm miễn).",
        ],
        synergy: [
          "Insurer / Insured (immune), Contractor (rerolls 1 once).",
          "Bảo Hiểm / Đã mua bảo hiểm (miễn sự cố), Nhà Thầu (đổ lại số 1 một lần).",
        ],
      },
      {
        key: "residentialZoning",
        cardIcon: "gavel",
        title: ["Changement de zonage", "Residential Zoning", "Lên Thổ Cư"],
        text: [
          "Unowned cities cost 30% less as raw land, but wait 2 rounds and pay 30,000 (15,000 Appraiser, free/instant Inspector) to zone before building.",
          "Mua ô đất trống rẻ hơn 30% (đất nông nghiệp), nhưng phải chờ 2 vòng và nộp 30.000đ lên thổ cư mới được xây nhà.",
        ],
        synergy: [
          "Inspector (instant & free zoning), Appraiser (15k zoning fee).",
          "Thanh Tra (lên thổ cư miễn phí & tức thì), Thẩm Định (phí chỉ 15k).",
        ],
      },
      {
        key: "hotLoan",
        cardIcon: "bank",
        title: ["Prêt express", "Hot Cash Loan", "Vay Vốn Nóng"],
        text: [
          "Borrow 100,000 instantly (130,000 Banker) before rolling; repay +20%/lap (10% Pawnbroker) after 2 laps (3 laps Accountant) or drop credit tier.",
          "Vay nóng 100.000đ ngay lập tức (Ngân Hàng 130.000đ), trả lãi 20%/vòng (Cầm Đồ 10%) sau 2 vòng (Kế Toán 3 vòng); trễ hạn hạ bậc tín dụng.",
        ],
        synergy: [
          "Banker (130k limit), Pawnbroker (10%/lap), Accountant (3-lap term).",
          "Ngân Hàng (vay 130k), Cầm Đồ (lãi 10%/vòng), Kế Toán Trưởng (kỳ hạn 3 vòng).",
        ],
      },
      {
        key: "playgroundEvents",
        cardIcon: "megaphone",
        title: [
          "Paquet 50 cartes Terrain",
          "50-Card Playground Deck",
          "Bộ 50 Thẻ Sự Kiện Sân Chơi",
        ],
        text: [
          "Once per round before rolling, draw 1 of 50 emerald Playground policy & event cards (market swings, urban planning, legal battles, macro shocks) with full 20-Profession synergies.",
          "Mỗi vòng trước khi đổ xúc xắc có thể rút 1 trong 50 thẻ Sân Chơi (Thị trường, Tài chính, Quy hoạch, Pháp lý, Vĩ mô) tương tác trực tiếp với cả 20 Nghề Nghiệp.",
        ],
      },
    ],
  },
];
const RULES = GROUPS.flatMap((group) => group.rules);
const SECTIONS: readonly Text[] = [
  ["Crédit", "Banking", "Tín dụng"],
  ["Marché", "Markets", "Thị trường"],
  ["Projets", "Investment", "Đầu tư"],
  ["Stratégie", "Tactics", "Chiến thuật"],
  ["Société", "Society", "Xã hội"],
  ["Finances", "Finance", "Tài chính"],
  ["Pro (57)", "Pro (57)", "Mở rộng (57)"],
];

type RoomRulesControl = {
  readonly extraRules: readonly ExtraRule[];
  readonly playgroundCards?: readonly PlaygroundCardId[];
  readonly enabledCareers?: readonly Career[];
  readonly onChange: (
    nextExtraRules: ExtraRule[],
    nextPlaygroundCards: PlaygroundCardId[] | undefined,
    nextEnabledCareers: Career[] | undefined,
  ) => void;
};
type QuickToggles = {
  roomRules?: RoomRulesControl;
};

function isExtraRule(key: RuleKey): key is ExtraRule {
  return (EXTRA_RULES as readonly string[]).includes(key);
}

export default function Playground({
  compact = false,
  roomRules,
}: {
  compact?: boolean;
} & QuickToggles) {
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
      {open && (
        <RuleBook roomRules={roomRules} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

export function RuleBook({
  start = "constructionLoans",
  roomRules,
  onClose,
}: {
  start?: RuleKey;
  onClose: () => void;
} & QuickToggles) {
  const { t } = useLocale();
  const id = useId();
  const [selected, setSelected] = useState(start);
  const [previewCareer, setPreviewCareer] = useState<Career>(CAREERS[0]);
  const [previewPgCard, setPreviewPgCard] = useState<PlaygroundCardId>(
    PLAYGROUND_CARDS[0],
  );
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

  const index = RULES.findIndex((item) => item.key === selected);
  const rule = RULES[index];
  const section = GROUPS.findIndex((group) => group.rules.includes(rule));
  const group = GROUPS[section];
  const title = t(...rule.title);
  const description = t(rule.text[0], rule.text[0], rule.text[1]);
  const select = (item: Rule, move = RULES.indexOf(item) > index ? 1 : -1) => {
    if (item.key === selected) return;
    setDirection(move);
    setSelected(item.key);
  };
  const step = (move: number) => {
    select(RULES[(index + move + RULES.length) % RULES.length], move);
  };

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
            {rule.key === "careers" ? (
              <RulePrint
                rule="careers"
                src={careerImage(previewCareer)}
                title={t(...CAREER_INFO[previewCareer].name)}
                direction={direction}
              >
                <CareerCard career={previewCareer} />
              </RulePrint>
            ) : rule.key === "playgroundEvents" ? (
              <RulePrint
                rule="playgroundEvents"
                src={playgroundCardImage(previewPgCard)}
                title={t(...PLAYGROUND_CARD_INFO[previewPgCard].title)}
                direction={direction}
              >
                <PlaygroundCard card={previewPgCard} />
              </RulePrint>
            ) : rule.cardIcon ? (
              <RulePrint rule={rule.key} title={title} direction={direction}>
                <PlaygroundCard
                  custom={{
                    number: index + 1,
                    icon: rule.cardIcon,
                    title,
                    body: description,
                    synergy: rule.synergy
                      ? t(rule.synergy[0], rule.synergy[0], rule.synergy[1])
                      : undefined,
                  }}
                />
              </RulePrint>
            ) : (
              <RulePrint rule={rule.key} title={title} direction={direction}>
                <RuleCard
                  key={rule.key}
                  scene={rule.scene ?? section}
                  number={String(index + 1)}
                  title={title}
                  text={description}
                  banner={t("TERRAIN", "PLAYGROUND", "SÂN CHƠI")}
                />
              </RulePrint>
            )}
          </div>
          {rule.key === "playgroundEvents" && (
            <div className="playground-pager">
              <button
                type="button"
                aria-label={t(
                  "Carte précédente",
                  "Previous event card",
                  "Thẻ sự kiện trước",
                )}
                onClick={() => {
                  setDirection(-1);
                  const i = PLAYGROUND_CARDS.indexOf(previewPgCard);
                  setPreviewPgCard(
                    PLAYGROUND_CARDS[
                      (i - 1 + PLAYGROUND_CARDS.length) %
                        PLAYGROUND_CARDS.length
                    ],
                  );
                }}
              >
                <Icon name="arrow" size={20} />
              </button>
              <span>
                {`${String(PLAYGROUND_CARDS.indexOf(previewPgCard) + 1).padStart(2, "0")} / ${PLAYGROUND_CARDS.length}`}
              </span>
              <button
                type="button"
                aria-label={t(
                  "Carte suivante",
                  "Next event card",
                  "Thẻ sự kiện sau",
                )}
                onClick={() => {
                  setDirection(1);
                  const i = PLAYGROUND_CARDS.indexOf(previewPgCard);
                  setPreviewPgCard(
                    PLAYGROUND_CARDS[(i + 1) % PLAYGROUND_CARDS.length],
                  );
                }}
              >
                <Icon name="arrow" size={20} />
              </button>
            </div>
          )}
          {rule.key === "careers" && (
            <div className="playground-pager">
              <button
                type="button"
                aria-label={t(
                  "Métier précédent",
                  "Previous career",
                  "Nghề trước",
                )}
                onClick={() => {
                  setDirection(-1);
                  const i = CAREERS.indexOf(previewCareer);
                  setPreviewCareer(
                    CAREERS[(i - 1 + CAREERS.length) % CAREERS.length],
                  );
                }}
              >
                <Icon name="arrow" size={20} />
              </button>
              <span>
                {`${String(CAREERS.indexOf(previewCareer) + 1).padStart(2, "0")} / ${CAREERS.length}`}
              </span>
              <button
                type="button"
                aria-label={t("Métier suivant", "Next career", "Nghề sau")}
                onClick={() => {
                  setDirection(1);
                  const i = CAREERS.indexOf(previewCareer);
                  setPreviewCareer(CAREERS[(i + 1) % CAREERS.length]);
                }}
              >
                <Icon name="arrow" size={20} />
              </button>
            </div>
          )}
          <div className="playground-pager">
            <button
              type="button"
              aria-label={t("Précédente", "Previous card", "Thẻ trước")}
              onClick={() => step(-1)}
            >
              <Icon name="arrow" size={20} />
            </button>
            <span>
              {`${String(index + 1).padStart(2, "0")} / ${RULES.length}`}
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
            {group.rules.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item === rule}
                onClick={() => select(item)}
              >
                <span>{String(RULES.indexOf(item) + 1).padStart(2, "0")}</span>
                <strong>{t(...item.title)}</strong>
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
              {rule.key === "careers"
                ? `${String(CAREER_INFO[previewCareer].number).padStart(2, "0")}. ${t(...CAREER_INFO[previewCareer].name)}`
                : rule.key === "playgroundEvents"
                  ? `${String(PLAYGROUND_CARD_INFO[previewPgCard].number).padStart(2, "0")}. ${t(...PLAYGROUND_CARD_INFO[previewPgCard].title)}`
                  : t("Règle du jeu", "In-game rule", "Luật trong game")}
              <span data-live="true">
                {t("Jouable", "Playable", "Đã chơi được")}
              </span>
            </h4>
            <p>
              {rule.key === "careers"
                ? `${t(...CAREER_INFO[previewCareer].passive)} | ${t(...CAREER_INFO[previewCareer].skillName)}: ${t(...CAREER_INFO[previewCareer].skill)}`
                : rule.key === "playgroundEvents"
                  ? `${t(...PLAYGROUND_CARD_INFO[previewPgCard].body)} (${t("Métiers :", "Careers:", "Nghề:")} ${t(...PLAYGROUND_CARD_INFO[previewPgCard].synergy)})`
                  : description}
            </p>
            {rule.key === "careers" ? (
              <CareerChecklist
                compact
                activeCareer={previewCareer}
                onPreview={(career) => {
                  const prevIdx = CAREERS.indexOf(previewCareer);
                  const nextIdx = CAREERS.indexOf(career);
                  setDirection(nextIdx >= prevIdx ? 1 : -1);
                  setPreviewCareer(career);
                }}
                selected={
                  roomRules
                    ? selectedCareers(
                        roomRules.extraRules,
                        roomRules.enabledCareers,
                      )
                    : CAREERS
                }
                onChange={
                  roomRules
                    ? (nextCareers) => {
                        const prevCareers = selectedCareers(
                          roomRules.extraRules,
                          roomRules.enabledCareers,
                        );
                        const added = nextCareers.filter(
                          (career) => !prevCareers.includes(career),
                        );
                        const updated = nextCareerConfig(
                          roomRules.extraRules,
                          nextCareers,
                        );
                        let extraRulesNext = updated.extraRules;
                        let pgCardsNext = roomRules.playgroundCards
                          ? [...roomRules.playgroundCards]
                          : undefined;
                        if (added.length > 0) {
                          const currentCards = selectedPlaygroundCards(
                            roomRules.extraRules,
                            roomRules.playgroundCards,
                          );
                          const mergedCards = new Set(currentCards);
                          for (const card of compatiblePlaygroundCards(added))
                            mergedCards.add(card);
                          const pgUpdated = nextPlaygroundConfig(
                            extraRulesNext,
                            [...mergedCards],
                          );
                          extraRulesNext = pgUpdated.extraRules;
                          pgCardsNext = pgUpdated.playgroundCards;
                        }
                        roomRules.onChange(
                          extraRulesNext,
                          pgCardsNext,
                          updated.enabledCareers,
                        );
                      }
                    : undefined
                }
              />
            ) : rule.key === "playgroundEvents" ? (
              <PlaygroundCardChecklist
                compact
                activeCard={previewPgCard}
                onPreview={(card) => {
                  const prevIdx = PLAYGROUND_CARDS.indexOf(previewPgCard);
                  const nextIdx = PLAYGROUND_CARDS.indexOf(card);
                  setDirection(nextIdx >= prevIdx ? 1 : -1);
                  setPreviewPgCard(card);
                }}
                selected={
                  roomRules
                    ? selectedPlaygroundCards(
                        roomRules.extraRules,
                        roomRules.playgroundCards,
                      )
                    : PLAYGROUND_CARDS
                }
                onChange={
                  roomRules
                    ? (nextCards) => {
                        const updated = nextPlaygroundConfig(
                          roomRules.extraRules,
                          nextCards,
                        );
                        roomRules.onChange(
                          updated.extraRules,
                          updated.playgroundCards,
                          roomRules.enabledCareers
                            ? [...roomRules.enabledCareers]
                            : undefined,
                        );
                      }
                    : undefined
                }
              />
            ) : roomRules && isExtraRule(rule.key) ? (
              <label className="hui-setting">
                <input
                  type="checkbox"
                  checked={roomRules.extraRules.includes(rule.key)}
                  onChange={(event) => {
                    const key = rule.key as ExtraRule;
                    const nextExtra = event.currentTarget.checked
                      ? [...new Set([...roomRules.extraRules, key])]
                      : roomRules.extraRules.filter((r) => r !== key);
                    roomRules.onChange(
                      nextExtra,
                      roomRules.playgroundCards
                        ? [...roomRules.playgroundCards]
                        : undefined,
                      roomRules.enabledCareers
                        ? [...roomRules.enabledCareers]
                        : undefined,
                    );
                  }}
                />
                {t(
                  `Activer « ${title} » pour la prochaine partie`,
                  `Enable "${title}" for the next game`,
                  `Bật "${title}" cho ván mới`,
                )}
              </label>
            ) : (
              <small>
                {t(
                  "À activer dans les réglages de la salle.",
                  "Enable in room settings.",
                  "Bật luật này trong phần Luật chơi của phòng chờ.",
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
