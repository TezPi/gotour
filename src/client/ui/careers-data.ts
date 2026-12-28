import type { Career } from "../../shared/engine/index.js";

export type LocalizedTriple = readonly [fr: string, en: string, vi: string];

export type CareerCategory =
  | "finance"
  | "property"
  | "law"
  | "media"
  | "industry";

export type CareerInfo = {
  readonly id: Career;
  readonly number: number;
  readonly category: CareerCategory;
  readonly accent: string;
  readonly badge: string;
  readonly name: LocalizedTriple;
  readonly tagline: LocalizedTriple;
  readonly passive: LocalizedTriple;
  readonly skillName: LocalizedTriple;
  readonly skill: LocalizedTriple;
  readonly weakness: LocalizedTriple;
};

export const CAREER_CATEGORIES: readonly {
  readonly id: CareerCategory | "all";
  readonly label: LocalizedTriple;
}[] = [
  { id: "all", label: ["Tous (20)", "All (20)", "Tất cả (20)"] },
  { id: "finance", label: ["Finance", "Finance", "Tài chính"] },
  { id: "property", label: ["Immobilier", "Property", "Bất động sản"] },
  { id: "law", label: ["Droit", "Law & Audit", "Pháp lý"] },
  { id: "media", label: ["Média", "Media & Social", "Truyền thông"] },
  { id: "industry", label: ["Industrie", "Tech & Ops", "Dịch vụ & CN"] },
];

export const CAREER_LIST: readonly CareerInfo[] = [
  {
    id: "hui_master",
    number: 1,
    category: "finance",
    accent: "#7c3aed",
    badge: "HỤI",
    name: ["Chef de Tontine", "Urban Hui Master", "Chủ Hụi Phố Thị"],
    tagline: [
      "Commission sur chaque tontine et prêt P2P",
      "Earns commission on Hui & P2P loans",
      "Hoa hồng góp Hụi & vay P2P",
    ],
    passive: [
      "Perçoit 5 000 de commission à chaque cotisation de tontine ou prêt P2P.",
      "Collects 5,000 commission on every Hui contribution or P2P loan.",
      "Thu 5.000đ hoa hồng mỗi lượt góp Hụi hoặc vay P2P.",
    ],
    skillName: [
      "Levée de tontine / Prêt express",
      "Early Hui / Hot Loan",
      "Hốt Hụi gấp / Vay nóng",
    ],
    skill: [
      "Ouvre la tontine en avance ou prélève un intérêt express (max 30 %, 30 000).",
      "Opens an early Hui auction or collects hot-loan interest (up to 30%, max 30,000).",
      "Mở phiên Hốt Hụi gấp hoặc cho vay nóng (tối đa 30%, 30.000đ).",
    ],
    weakness: [
      "Si la tontine craque (faillite), indemnise 30 000 au joueur le plus pauvre.",
      "If a member collapses with an active Hui pot, pays 30,000 to the poorest player.",
      "Bể hụi phải đền trước 30.000đ cho người nghèo nhất.",
    ],
  },
  {
    id: "broker",
    number: 2,
    category: "property",
    accent: "#d97706",
    badge: "BĐS",
    name: ["Agent Immobilier", "Real Estate Broker", "Cò Đất / Môi Giới"],
    tagline: [
      "Rachats -15 % et 10 % de commission",
      "Buyouts -15% & 10% deal commission",
      "Mua lại rẻ 15% & hoa hồng 10%",
    ],
    passive: [
      "Réduction de 15 % sur les rachats adverses; 10 % de commission sur les ventes.",
      "15% off opponent buyouts; earns 10% brokerage commission on others' buyouts & auctions.",
      "Giảm 15% mua đất đối thủ; ăn 10% hoa hồng môi giới.",
    ],
    skillName: [
      "Option gratuite / Enchère forcée",
      "Free Deposit / Force Auction",
      "Đặt cọc lướt sóng / Ép đấu giá",
    ],
    skill: [
      "Met un terrain libre aux enchères ou obtient -15 % sur son prochain achat.",
      "Forces an unowned lot to public auction, or locks -15% deposit off your next buy.",
      "Đặt cọc lướt sóng miễn phí (-15%) hoặc ép đất trống ra đấu giá.",
    ],
    weakness: [
      "Paie le double de taxe sur les terrains vacants après 3 tours.",
      "Pays double Vacant Land Tax on empty cities held past 3 laps.",
      "Đóng gấp đôi Thuế Đất Bỏ Hoang nếu ôm quá 3 vòng.",
    ],
  },
  {
    id: "contractor",
    number: 3,
    category: "property",
    accent: "#ea580c",
    badge: "XD",
    name: ["Entrepreneur BTP", "Building Contractor", "Nhà Thầu Xây Dựng"],
    tagline: [
      "Construction -20 % et 1er tour sans intérêt",
      "Build -20% & 1st loan lap interest-free",
      "Xây nhà rẻ 20%, miễn lãi vòng đầu",
    ],
    passive: [
      "Construction 20 % moins chère; premier tour de prêt travaux sans intérêt.",
      "20% off construction costs; first Start pass on construction loans is interest-free.",
      "Giảm 20% chi phí xây nhà; miễn lãi vòng đầu vay xây.",
    ],
    skillName: ["Chantier sous-traité", "Contract Build", "Xây hộ đối thủ"],
    skill: [
      "Construit 1 niveau chez un adversaire (-15 %) et encaisse 15 000 de main-d'oeuvre.",
      "Upgrades an opponent's city by 1 house at -15% cost and collects a 15,000 labor fee.",
      "Xây hộ đối thủ (giảm 15%), bạn thu 15.000đ/nhà tiền công.",
    ],
    weakness: [
      "Amendes d'entretien et de dégâts structurels augmentées de 20 %.",
      "Maintenance and structural disaster penalties increase by 20%.",
      "Phạt tăng 20% khi gặp Sập Móng, bảo trì hoặc Đứt Gãy Chuỗi.",
    ],
  },
  {
    id: "banker",
    number: 4,
    category: "finance",
    accent: "#0f766e",
    badge: "NH",
    name: ["Directeur de Banque", "Bank Director", "Giám Đốc Ngân Hàng"],
    tagline: [
      "Plafond de prêt x2 et taux divisé par 2",
      "2x loan limit & 50% lower bank interest",
      "Hạn mức vay x2, lãi suất giảm 50%",
    ],
    passive: [
      "Plafond de prêt bancaire doublé; taux d'intérêt bancaire réduit de 50 %.",
      "Bank loan limit doubled; bank loan interest rate always cut by 50%.",
      "Hạn mức vay x2; lãi suất vay ngân hàng luôn giảm 50%.",
    ],
    skillName: [
      "Taux directeur / Rachat créance",
      "Shift Rate Cycle / Bad Debt",
      "Đổi Lãi Suất / Mua nợ xấu",
    ],
    skill: [
      "Décale le cycle économique (+/-1) ou reçoit 25 000, plus -10 % sur le prochain rachat.",
      "Shifts the economic cycle +/-1 step (or earns 25,000) and grants -10% off next buyout.",
      "Đổi Lãi Suất Thả Nổi +/-1 bậc (hoặc nhận 25.000đ) và mua nợ xấu giảm thêm 10%.",
    ],
    weakness: [
      "Tranche d'impôt sur le revenu augmentée de +5 %.",
      "Pays +5% extra rate on Tax and Progressive Income Tax.",
      "Tăng thêm 5% mức đóng ở Thuế Thu Nhập Lũy Tiến.",
    ],
  },
  {
    id: "lawyer",
    number: 5,
    category: "law",
    accent: "#4338ca",
    badge: "LS",
    name: ["Avocat d'Affaires", "Litigation Lawyer", "Luật Sư Tranh Tụng"],
    tagline: [
      "Sortie d'île et zonage gratuits",
      "Free Island exit, free zoning & +1 escape die",
      "Miễn phí ra Đảo, Công Chứng & +1 xúc xắc",
    ],
    passive: [
      "Zonage gratuit, sortie d'île gratuite et marge +/-1 au dé pour s'évader.",
      "Free zoning/notary, free Island exit, and +/-1 die margin on escape rolls.",
      "Miễn phí Công Chứng & ra Đảo; +1 xúc xắc khi kiện hoặc kháng án thoát Đảo.",
    ],
    skillName: [
      "Injonction juridique",
      "Legal Injunction",
      "Kháng án miễn phạt",
    ],
    skill: [
      "Active un bouclier juridique qui annule la prochaine amende, taxe ou carte négative.",
      "Raises a legal shield that auto-cancels the next fine, tax or bad-card charge.",
      "Hủy 1 khoản phạt, thuế hoặc 1 thẻ xấu tiếp theo.",
    ],
    weakness: [
      "Interdit de spéculation risquée (Venture) et de prêts P2P gris.",
      "Forbidden from risky Venture speculation and grey-market P2P loans.",
      "Cấm giao dịch Chợ Đen, mạo hiểm (Venture) và vay P2P.",
    ],
  },
  {
    id: "inspector",
    number: 6,
    category: "law",
    accent: "#1e40af",
    badge: "TT",
    name: ["Inspecteur Urbanisme", "Planning Inspector", "Thanh Tra Quy Hoạch"],
    tagline: [
      "Zéro entretien; taxe 10 000 par hôtel/zonage",
      "No upkeep fines; 10,000 fee on hotels/zoning",
      "Miễn phạt PCCC; thu 10.000đ khi lên thổ cư",
    ],
    passive: [
      "Dispensé de frais d'entretien/PCCC; reçoit 10 000 quand un adversaire rezone ou bâtit un hôtel.",
      "Immune to upkeep & repair fines; collects 10,000 when rivals rezone or build a Hotel.",
      "Miễn phạt PCCC & bảo trì; thu 10.000đ phí khi đối thủ lên thổ cư/Khách sạn.",
    ],
    skillName: ["Mise sous scellés", "Seal Property", "Niêm phong 1 ô đất"],
    skill: [
      "Scelle une propriété adverse pendant 1 tour : loyer nul et travaux bloqués.",
      "Seals an opponent's property for 1 round: zero rent and construction halted.",
      "Niêm phong 1 ô đất đối thủ trong 1 vòng (không thu thuê, cấm xây).",
    ],
    weakness: [
      "Limite stricte à 2 hôtels maximum.",
      "Strict cap of at most 2 Hotels owned simultaneously.",
      "Cấm dùng Bôi Trơn; giới hạn tối đa 2 khách sạn.",
    ],
  },
  {
    id: "kol",
    number: 7,
    category: "media",
    accent: "#db2777",
    badge: "KOL",
    name: ["KOL / Mogul Média", "Media Mogul / KOL", "KOL / Trùm Truyền Thông"],
    tagline: [
      "Promo -50 % et boost tendance +40 %",
      "Promo fees -50% & +40% viral rent boost",
      "Giảm 50% phí PR; đẩy trend +40% thuê",
    ],
    passive: [
      "Réduction de 50 % sur les frais de championnat et cartes médiatiques.",
      "50% off championship hosting and media/scandal card penalties.",
      "Giảm 50% phí quảng cáo, đại hội, seeding, bóc phốt và xử lý phốt.",
    ],
    skillName: [
      "Tendance virale",
      "Viral Check-in Trend",
      "Đẩy trend check-in",
    ],
    skill: [
      "Booste le loyer d'une de vos propriétés de +40 % pendant 2 tours.",
      "Boosts one owned property's rent by +40% for 2 rounds.",
      "Đẩy trend check-in tăng +40% tiền thuê 1 ô đất trong 2 vòng.",
    ],
    weakness: [
      "Amendes fiscales et procès (Audit, Fisc) doublés.",
      "Audit and legal fines are doubled when caught.",
      "Bị kiện thắng tội tung tin giả / kiểm toán phải nộp phạt gấp đôi.",
    ],
  },
  {
    id: "stock_shark",
    number: 8,
    category: "finance",
    accent: "#0284c7",
    badge: "CK",
    name: ["Requin de Bourse", "Stock Market Shark", "Cá Mập Chứng Khoán"],
    tagline: [
      "Venture -50 % + relance et vente à découvert x2,5",
      "Venture -50% + reroll & x2.5 Short Sell",
      "Sàn CK giảm 50%, tung lại & Bán Khống x2,5",
    ],
    passive: [
      "Mise Venture réduite de 50 % et relance automatique si le dé donne 1.",
      "50% lower Venture stake with an automatic reroll whenever you roll a 1.",
      "Giảm 50% phí Sàn Chứng Khoán; được tung lại 1 lần khi đầu tư mạo hiểm ra 1.",
    ],
    skillName: [
      "Vente à découvert x2,5",
      "Exclusive Short Sell",
      "Bán Khống độc quyền",
    ],
    skill: [
      "Mise 50 000 à découvert : gain x2,5 (125 000) sur 4-6 (ou 3-6 en récession).",
      "Stakes 50,000 to short the market: wins x2.5 (125,000) on 4-6 (3-6 in recession).",
      "Cược 50.000đ Bán Khống độc quyền với tỷ lệ thưởng x2,5 (125.000đ).",
    ],
    weakness: [
      "Loyer des terrains nus sans maison réduit de 20 %.",
      "Rent collected from unbuilt empty lots is reduced by 20%.",
      "Tiền thuê từ đất trống chưa xây nhà bị giảm 20%.",
    ],
  },
  {
    id: "logistics",
    number: 9,
    category: "industry",
    accent: "#0369a1",
    badge: "LOG",
    name: ["Magnat Logistique", "Logistics Tycoon", "Ông Trùm Logistics"],
    tagline: [
      "Péage actif dès 1 gare et contrôle dés +/-2",
      "1-hub tolls, +50% hub rent & +/-2 dice control",
      "1 Ga Tàu đã thu phí; điều phối xúc xắc +/-2",
    ],
    passive: [
      "1 seule gare/plage suffit pour encaisser le péage; loyer gare +50 % et vol -50 %.",
      "Just 1 hub/resort collects passing tolls; +50% hub rent & 50% off World Tour.",
      "Sở hữu 1 Ga Tàu/Khu Du Lịch đã được thu phí (+50% thuê); giảm 50% phí Du Lịch.",
    ],
    skillName: [
      "Dispatching de dés",
      "Route Dispatch (+/-2)",
      "Điều phối xúc xắc +/-2",
    ],
    skill: [
      "Ajoute ou retire 1 ou 2 points à votre prochain lancer de dés.",
      "Adds or subtracts 1 or 2 steps on your next movement roll.",
      "Cộng/trừ tối đa 2 điểm vào xúc xắc của bản thân ở lượt đổ tiếp theo.",
    ],
    weakness: [
      "Construire sur un terrain non voisin d'une gare coûte 10 % plus cher.",
      "Building on cities not adjacent to a hub/resort costs 10% more.",
      "Chi phí xây nhà ở ô không kề Ga Tàu / Khu Du Lịch đắt hơn 10%.",
    ],
  },
  {
    id: "architect",
    number: 10,
    category: "property",
    accent: "#0d9488",
    badge: "KTS",
    name: [
      "Architecte & Tourisme",
      "Architect & Tourism",
      "Kiến Trúc Sư & Du Lịch",
    ],
    tagline: [
      "Hôtels/TTTM -30 % et haute saison +40 %",
      "Hotels/Malls -30% & +40% color-set season",
      "Giảm 30% phí TTTM/Khách sạn; +40% bộ màu",
    ],
    passive: [
      "Réduction de 30 % sur les hôtels, centres commerciaux (TTTM) et championnats.",
      "30% off Hotel upgrades, Shopping Malls and Championship hosting.",
      "Giảm 30% phí mở Homestay, nâng Khách sạn, lập Di Sản và nâng cấp TTTM.",
    ],
    skillName: [
      "Haute Saison Touristique",
      "Peak Tourism Season",
      "Mùa Du Lịch Cao Điểm",
    ],
    skill: [
      "Active +40 % de loyer pendant 2 tours sur tout le groupe de couleur choisi.",
      "Boosts rent by +40% for 2 rounds across an entire owned color group.",
      "Mở Mùa Du Lịch Cao Điểm cho 1 bộ màu (+40% thuê trong 2 vòng).",
    ],
    weakness: [
      "Frais d'entretien augmentés de +5 000 par maison.",
      "Building maintenance upkeep costs +5,000 extra per house.",
      "Phí Bảo Trì Công Trình tăng thêm 5.000đ/nhà.",
    ],
  },
  {
    id: "appraiser",
    number: 11,
    category: "property",
    accent: "#b45309",
    badge: "TĐ",
    name: ["Expert Immobilier", "Real Estate Appraiser", "Thẩm Định Viên BĐS"],
    tagline: [
      "Hypothèque +15 % et réévaluation +/-20 %",
      "+15% loan collateral & +/-20% buyout revalue",
      "Tăng 15% hạn mức cầm cố; tái định giá +/-20%",
    ],
    passive: [
      "Réévaluation augmentant de +15 % le montant d'emprunt et la revente sur vos terrains.",
      "Appraisal boosts mortgage LTV and sell-back refund on your properties by +15%.",
      "Định giá lại giúp tăng +15% tiền vay/cầm cố và giá bán lại trên đất của mình.",
    ],
    skillName: [
      "Réévaluation d'Actif",
      "Asset Revaluation (+/-20%)",
      "Tái Định Giá +/-20%",
    ],
    skill: [
      "Augmente ou baisse de 20 % le prix de rachat et d'enchère d'un terrain pendant 2 tours.",
      "Raises or lowers any city's buyout & auction value by 20% for 2 rounds.",
      "Tái Định Giá: Tăng/giảm 20% giá khởi điểm đấu giá hoặc giá chuyển nhượng 1 ô đất.",
    ],
    weakness: [
      "Paie 10 000 de frais juridiques supplémentaires sur toute amende/audit.",
      "Pays +10,000 extra legal fees whenever fined or audited.",
      "Phải nộp thêm 10.000đ án phí nếu bị phạt / kiện tụng thua.",
    ],
  },
  {
    id: "fnb_owner",
    number: 12,
    category: "industry",
    accent: "#c2410c",
    badge: "F&B",
    name: ["Patron Chaîne F&B", "F&B Chain Owner", "Ông Chủ Chuỗi F&B"],
    tagline: [
      "+10 000 sur et autour de vos maisons + kiosque",
      "+10,000 drinks near your houses & pop-up booth",
      "Thu thêm 10.000đ ô/kề nhà; mở chi nhánh +15k",
    ],
    passive: [
      "Encaisse +10 000 quand un adversaire s'arrête sur ou à côté de vos terrains bâtis.",
      "Collects +10,000 for drinks whenever a rival stops on or adjacent to your built lots.",
      "Đối thủ dừng ở ô có nhà hoặc ô liền kề đất có nhà của bạn, thu thêm 10.000đ đồ uống.",
    ],
    skillName: [
      "Ouverture de Kiosque F&B",
      "Open F&B Branch",
      "Khai Trương Chi Nhánh",
    ],
    skill: [
      "Place un stand F&B sur un terrain (le vôtre ou adverse) pour gagner 15 000/arrêt (2 tours).",
      "Places an F&B booth on any owned tile to collect 15,000 per rival stop for 2 rounds.",
      "Đặt quầy F&B lên đất mình hoặc đối thủ để thu 15.000đ trong 2 vòng.",
    ],
    weakness: [
      "En cas de bulle ou récession, la baisse de loyer est aggravée de 10 %.",
      "During bubble bursts or recessions, rent drops an extra 10%.",
      "Khi bị Bóc Phốt, bong bóng hay suy thoái, mức giảm tiền thuê nặng hơn 10%.",
    ],
  },
  {
    id: "insurer",
    number: 13,
    category: "finance",
    accent: "#15803d",
    badge: "BH",
    name: ["Magnat Assurance", "Insurance Mogul", "Trùm Bảo Hiểm"],
    tagline: [
      "Dégâts -50 %, commission 10 000 et contrats",
      "Disaster damage -50%, 10k fees & sell policies",
      "Giảm 50% thiệt hại; bán gói bảo hiểm 25.000đ",
    ],
    passive: [
      "Dégâts de crises et séismes réduits de 50 %; 10 000 de commission par police vendue.",
      "50% less damage from quakes, upkeep & crises; earns 10,000 when rivals buy cover.",
      "Giảm 50% thiệt hại Động Đất, Sập Móng, Khủng Hoảng; thu 10.000đ hoa hồng bảo hiểm.",
    ],
    skillName: [
      "Contrat de Protection",
      "Sell Insurance Policy",
      "Ký Hợp Đồng Bảo Hiểm",
    ],
    skill: [
      "Vend une assurance à un adversaire (25 000) couvrant 80 % des séismes pendant 2 tours.",
      "Sells a 2-round protection contract to a rival for 25,000 covering 80% quake loss.",
      "Bán gói bảo vệ cho 1 đối thủ (thu 25.000đ), đền 80% rủi ro trong 2 vòng.",
    ],
    weakness: [
      "Interdit de spéculation à haut risque (Venture).",
      "Cannot participate in high-risk Venture speculation.",
      "Không được tham gia đầu cơ Coin Rác, mạo hiểm hoặc Bán Khống.",
    ],
  },
  {
    id: "pawnbroker",
    number: 14,
    category: "finance",
    accent: "#9a3412",
    badge: "CĐ",
    name: ["Prêteur sur Gages", "Pawnshop Owner", "Chủ Tiệm Cầm Đồ"],
    tagline: [
      "Prêts sur gages à 25 % d'intérêt",
      "Fast 25%-interest pawn loans secured by land",
      "Giải ngân cầm đồ lãi 25%, siết sổ đỏ quá hạn",
    ],
    passive: [
      "Peut nantir les titres adverses en prêt P2P à taux majoré de 25 %.",
      "Lends against rival deeds directly at a boosted 25% pawn interest rate.",
      "Được đứng ra cầm sổ đỏ đối thủ thay Ngân hàng; hưởng trọn lãi suất cầm đồ 25%.",
    ],
    skillName: [
      "Décaissement Express",
      "Instant Pawn Loan",
      "Giải Ngân Siêu Tốc",
    ],
    skill: [
      "Prête 100 000 à 150 000 (intérêt 25 %, 2 tours) sur gage d'un terrain adverse.",
      "Disburses 100,000-150,000 (25% interest, 2 laps) secured on a rival's top property.",
      "Cho vay nóng 100.000-150.000đ (lãi 25%, 2 vòng) hoặc siết tài sản cầm quá hạn.",
    ],
    weakness: [
      "Score de crédit réduit d'un rang lors d'un emprunt direct à la Banque.",
      "Credit tier is lowered by 1 rank when borrowing directly from the Bank.",
      "Bị giảm 1 bậc Điểm Tín Dụng khi vay trực tiếp từ Ngân hàng.",
    ],
  },
  {
    id: "ai_founder",
    number: 15,
    category: "industry",
    accent: "#2563eb",
    badge: "AI",
    name: [
      "Fondateur Tech / AI",
      "Tech / AI Founder",
      "Founder Công Nghệ / AI",
    ],
    tagline: [
      "Entretien -50 %, obligations +10 % et Smart AI",
      "Upkeep -50%, +5% rent & Smart AI +25% boost",
      "Giảm 50% bảo trì; gắn Smart AI +25% thuê",
    ],
    passive: [
      "Entretien -50 %, loyers optimisés +5 % et intérêts d'obligations +10 %.",
      "50% lower upkeep, +5% automated rent efficiency and +10% bond yields.",
      "Giảm 50% phí bảo trì; tự động thu thuê tối ưu (+5%) và tăng 10% lãi trái phiếu.",
    ],
    skillName: ["Module Smart AI", "Install Smart AI", "Nâng Cấp Smart AI"],
    skill: [
      "Installe l'IA sur un terrain bâti pendant 3 tours (+25 % loyer, immunisé pannes/bulles).",
      "Upgrades an owned built lot with Smart AI for 3 rounds (+25% rent, immune to outages).",
      "Gắn Smart AI vào 1 ô đất có nhà trong 3 vòng (+25% tiền thuê, miễn cắt điện/bong bóng).",
    ],
    weakness: [
      "Lors d'une crise ou récession, paie 30 000 de frais serveurs.",
      "Pays 30,000 server upkeep whenever a black-swan crisis or recession hits.",
      "Khi gặp Biến Cố Thiên Nga Đen / suy thoái, nộp 30.000đ phí duy trì máy chủ.",
    ],
  },
  {
    id: "detective",
    number: 16,
    category: "law",
    accent: "#475569",
    badge: "TĐT",
    name: ["Détective Privé", "Private Investigator", "Thám Tử Điều Tra"],
    tagline: [
      "Primes 30 000 et blocage de compétence adverse",
      "30k bounty on violations & locks rival skills",
      "Thưởng 30.000đ tố cáo; khóa kỹ năng đối thủ",
    ],
    passive: [
      "Immunisé aux scandales; reçoit 30 000 de la Banque à chaque défaut ou fraude.",
      "Immune to scandals; earns 30,000 bank bounty whenever rivals default or go bankrupt.",
      "Miễn nhiễm Bóc Phốt; nhận 30.000đ từ Ngân hàng mỗi khi tố cáo / phát hiện vi phạm.",
    ],
    skillName: ["Ouverture de Dossier", "Expose Dossier", "Phanh Phui Hồ Sơ"],
    skill: [
      "Verrouille la compétence d'un adversaire pendant 1 tour (+30 000 s'il a cartes/dettes).",
      "Locks a rival's career skill for 1 round and earns 30,000 if they hold cards or debt.",
      "Khóa kỹ năng của 1 đối thủ trong 1 vòng (+30.000đ nếu họ giữ thẻ hoặc đang vay nợ).",
    ],
    weakness: [
      "Interdit de zonage créatif et de protection Chapitre 11.",
      "Forbidden from grey loopholes (Zoning reclassification & Chapter 11).",
      "Cấm dùng các luật mập mờ (Đổi quy hoạch, Bảo hộ phá sản / Lách Thuế).",
    ],
  },
  {
    id: "auctioneer",
    number: 17,
    category: "property",
    accent: "#9333ea",
    badge: "ĐG",
    name: ["Commissaire-Priseur", "Auction Specialist", "Chuyên Gia Đấu Giá"],
    tagline: [
      "10 % sur chaque enchère et pas réduit à 5 %",
      "10% commission on all auctions & -20% floor",
      "Ăn 10% mọi phiên đấu giá; mở sàn giảm 20%",
    ],
    passive: [
      "Reçoit 10 % de commission sur toute enchère conclue et enchérit par paliers de 5 %.",
      "Earns 10% commission on every auction settled and bids with smaller 5% steps.",
      "Thu 10% hoa hồng trên mọi phiên đấu giá; bước nhảy trả giá ưu đãi chỉ 5%.",
    ],
    skillName: [
      "Salle Exclusive (-20 %)",
      "Exclusive Auction Floor",
      "Mở Sàn Độc Quyền",
    ],
    skill: [
      "Force un terrain libre ou saisi aux enchères publiques à prix d'appel -20 %.",
      "Forces an unowned lot or foreclosed deed to auction at -20% opening price.",
      "Ép 1 ô đất trống chưa chủ hoặc tài sản nợ quá hạn lên sàn đấu giá giảm 20%.",
    ],
    weakness: [
      "Acheter un terrain directement à la Banque coûte 10 % plus cher.",
      "Buying land directly from the Bank (outside auctions) costs 10% more.",
      "Khi mua đất trực tiếp từ Ngân hàng (không qua đấu giá), phải trả đắt hơn 10%.",
    ],
  },
  {
    id: "accountant",
    number: 18,
    category: "finance",
    accent: "#047857",
    badge: "KT",
    name: ["Chef Comptable", "Chief Accountant", "Kế Toán Trưởng"],
    tagline: [
      "Tous les impôts -50 % et audit croisé +35 000",
      "All taxes -50%, +5% deposit & 35k cross-audit",
      "Giảm 50% mọi loại thuế; kiểm toán thu 35.000đ",
    ],
    passive: [
      "Réduction de 50 % sur tous les impôts et taxes; +5 % de bonus sur les dépôts.",
      "50% off every tax (Income, Progressive, Vacant) plus +5% extra Deposit interest.",
      "Giảm 50% mọi khoản thuế (Thuế Lũy Tiến, Đất Bỏ Hoang); tăng 5% lãi Tiết Kiệm.",
    ],
    skillName: ["Audit Croisé", "Cross-Audit", "Kiểm Toán Chéo"],
    skill: [
      "Audite un adversaire : s'il a un prêt ou terrain vacant, encaisse 35 000.",
      "Audits a rival: collects 35,000 immediately if they hold loans or vacant land.",
      "Soi tài chính 1 đối thủ; nếu họ đang nợ xấu hoặc đất bỏ hoang, thu ngay 35.000đ.",
    ],
    weakness: [
      "Coûte 15 000 de frais sur chaque opération spéculative ou emprunt rapide.",
      "Pays +15,000 extra fee on hot-money loans and Venture stakes.",
      "Tốn thêm 15.000đ mỗi khi tham gia giao dịch Vốn Nóng / Vay / Mạo Hiểm.",
    ],
  },
  {
    id: "philanthropist",
    number: 19,
    category: "media",
    accent: "#be123c",
    badge: "CĐ",
    name: [
      "Mécène Communautaire",
      "Community Sponsor",
      "Nhà Tài Trợ Cộng Đồng",
    ],
    tagline: [
      "Immunisé boycott; +25 000 par fonds & loyer offert",
      "Scandal-proof; +25k fund fame & free-rent relief",
      "Miễn Tẩy Chay; +25k Quỹ Phúc Lợi; gói cứu trợ",
    ],
    passive: [
      "Immunisé aux scandales; reçoit 25 000 de prestige à chaque versement du Fonds.",
      "Immune to scandals; collects 25,000 fame bonus whenever the Community Fund pays out.",
      "Miễn nhiễm Tẩy Chay & Bóc Phốt; khi Quỹ Phúc Lợi giải ngân nhận 25.000đ danh tiếng.",
    ],
    skillName: [
      "Aide Stratégique",
      "Strategic Relief Package",
      "Gói Cứu Trợ Chiến Lược",
    ],
    skill: [
      "Offre 40 000 au plus pauvre en échange d'une exonération de loyer au prochain arrêt.",
      "Donates 40,000 to the poorest rival in exchange for 1 Free-Rent pass on your next stop.",
      "Tặng 40.000đ cho người nghèo nhất đổi lấy 1 lượt Miễn Thuê tiếp theo.",
    ],
    weakness: [
      "Ne peut pas racheter de force le terrain d'un joueur moins riche.",
      "Cannot perform hostile Buyouts against players with lower net worth.",
      "Không được dùng Thâu Tóm Thù Địch / Mua lại vào người nghèo hơn mình.",
    ],
  },
  {
    id: "green_energy",
    number: 20,
    category: "industry",
    accent: "#16a34a",
    badge: "XANH",
    name: [
      "Baron Énergie Verte",
      "Green Energy Tycoon",
      "Đại Gia Năng Lượng Xanh",
    ],
    tagline: [
      "Bonus 15 000/dé sur gares et réseau vert",
      "+15k/die resort bonus & Green Grid payout",
      "Thưởng 15.000đ/xúc xắc; lắp Lưới Điện Xanh",
    ],
    passive: [
      "Bonus +15 000 par point de dé sur vos plages/gares; zéro amende d'entretien.",
      "+15,000 x dice roll bonus rent on owned resorts; immune to maintenance fines.",
      "Sở hữu Khu Du Lịch/Tiện ích kích hoạt thưởng 15.000đ/xúc xắc; miễn phạt bảo trì.",
    ],
    skillName: [
      "Réseau Électrique Vert",
      "Install Green Grid",
      "Lắp Đặt Lưới Điện Xanh",
    ],
    skill: [
      "Pose une borne verte sur votre terrain et encaisse 15 000 par bâtiment sur le même côté.",
      "Installs a Green Grid on your lot (removing build surcharge) & earns 15,000 per built lot on that side.",
      "Đặt Trạm Sạc tại đất mình để thu 15.000đ từ mỗi công trình trên cùng cạnh.",
    ],
    weakness: [
      "Construire sur un terrain sans label Vert coûte 10 % plus cher.",
      "Building on properties without a Green Grid label costs 10% more.",
      "Chi phí xây nhà truyền thống (chưa gắn nhãn Xanh) đắt hơn 10%.",
    ],
  },
];

export const CAREER_INFO: Readonly<Record<Career, CareerInfo>> =
  Object.fromEntries(CAREER_LIST.map((item) => [item.id, item])) as Record<
    Career,
    CareerInfo
  >;
