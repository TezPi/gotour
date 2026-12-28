import type { PlaygroundCardId } from "../../shared/engine/index.js";

export type PlaygroundCardCategory =
  | "market"
  | "finance"
  | "planning"
  | "legal"
  | "macro";

export type PlaygroundCardInfo = {
  readonly id: PlaygroundCardId;
  readonly number: number;
  readonly category: PlaygroundCardCategory;
  readonly icon:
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
  readonly title: readonly [fr: string, en: string, vi: string];
  readonly body: readonly [fr: string, en: string, vi: string];
  readonly synergy: readonly [fr: string, en: string, vi: string];
};

export const PLAYGROUND_CARD_CATEGORIES: readonly {
  readonly id: PlaygroundCardCategory | "all";
  readonly label: readonly [fr: string, en: string, vi: string];
}[] = [
  { id: "all", label: ["Toutes (50)", "All (50)", "Tất cả (50)"] },
  { id: "market", label: ["Marché", "Market", "Thị trường"] },
  { id: "finance", label: ["Finance", "Finance", "Tài chính"] },
  { id: "planning", label: ["Urbanisme", "Planning", "Quy hoạch"] },
  { id: "legal", label: ["Juridique", "Legal", "Pháp lý"] },
  { id: "macro", label: ["Macro", "Macro", "Vĩ mô"] },
];

export const PLAYGROUND_CARD_INFO: Readonly<
  Record<PlaygroundCardId, PlaygroundCardInfo>
> = {
  depositFlip: {
    id: "depositFlip",
    number: 1,
    category: "market",
    icon: "coin",
    title: ["Acompte spéculatif", "Deposit Flip", "Đặt Cọc Lướt Sóng"],
    body: [
      "Réservez votre prochain achat de terrain avec -15 % de remise.",
      "Lock a -15% deposit waiver on your next unowned land purchase.",
      "Giữ suất đặt cọc lướt sóng: giảm 15% cho lần mua ô đất trống kế tiếp.",
    ],
    synergy: [
      "Évaluateur (+20k), Commissaire-priseur (+15k), Courtier (sans frais).",
      "Appraiser (+20k), Auctioneer (+15k), Broker (free deposit).",
      "Thẩm Định Viên (+20k), Đấu Giá Viên (+15k), Cò Đất (miễn phí cọc).",
    ],
  },
  subdivideLot: {
    id: "subdivideLot",
    number: 2,
    category: "market",
    icon: "house",
    title: ["Lotissement", "Subdivide Lot", "Phân Lô Bán Nền"],
    body: [
      "Encaissez 50 % du prix d'un terrain nu possédé en le lotissant.",
      "Cash out 50% of an empty city lot's land price by subdividing it.",
      "Phân lô 1 ô đất trống của bạn: thu ngay 50% giá trị tiền đất từ Ngân hàng.",
    ],
    synergy: [
      "Évaluateur (+15 % valeur), Courtier (+10 %), Inspecteur (+10k frais).",
      "Appraiser (+15% value), Broker (+10%), Inspector (+10k fee).",
      "Thẩm Định (+15% giá trị), Cò Đất (+10%), Thanh Tra (thu 10k phí duyệt).",
    ],
  },
  ghostProject: {
    id: "ghostProject",
    number: 3,
    category: "market",
    icon: "megaphone",
    title: ["Projet fantôme", "Ghost Project", "Dự Án Ma / Treo Biển"],
    body: [
      "Payez 20 000 : tout rachat adverse sur votre terrain nu paie 30 000 de frais d'audit.",
      "Pay 20,000: a rival buying out your empty lot pays 30,000 survey fee.",
      "Chi 20.000đ treo biển dự án trên đất trống: đối thủ mua lại phải nộp thêm 30.000đ phí thẩm định.",
    ],
    synergy: [
      "Courtier / KOL (-50 % coût), Inspecteur / Détective (immunisés).",
      "Broker / KOL (-50% cost), Inspector / Appraiser / Detective (immune).",
      "Cò Đất / KOL (-50% chi phí), Thanh Tra / Thẩm Định / Thám Tử (miễn phí kiểm).",
    ],
  },
  cheapContractor: {
    id: "cheapContractor",
    number: 4,
    category: "planning",
    icon: "house",
    title: ["Sous-traitant low-cost", "Cheap Contractor", "Thầu Phụ Giá Rẻ"],
    body: [
      "Ajoutez 1 niveau gratuit à une ville, mais son loyer baisse de 20 % (malfaçon).",
      "Add 1 free house level to an owned city, but its rent drops 20% (shoddy build).",
      "Xây miễn phí 1 cấp nhà trên đất của bạn, nhưng công trình kém chất lượng (-20% tiền thuê).",
    ],
    synergy: [
      "Entrepreneur (aucune baisse), Détective / Avocat (+30k prime).",
      "Contractor (no rent penalty), Detective / Lawyer (+30k bounty).",
      "Nhà Thầu (không bị giảm thuê), Thám Tử / Luật Sư (+30k tiền tố cáo).",
    ],
  },
  shortSellMarket: {
    id: "shortSellMarket",
    number: 5,
    category: "finance",
    icon: "chart",
    title: ["Vente à découvert", "Short Sell Market", "Bán Khống Chứng Khoán"],
    body: [
      "Lancez 1 dé : 4-6 gagne 40 000 ; 1-3 perd 20 000.",
      "Roll 1 die: 4-6 wins 40,000; 1-3 loses 20,000.",
      "Tung 1 xúc xắc: ra 4-6 thắng ngay 40.000đ; ra 1-3 thua 20.000đ.",
    ],
    synergy: [
      "Requin Boursier (x2 gains = 80k), Avocat (annule la perte).",
      "Stock Shark (x2 payout = 80k), Lawyer (waives loss).",
      "Cá Mập Chứng Khoán (nhận 80k), Luật Sư (miễn khoản lỗ).",
    ],
  },
  cryptoCrash: {
    id: "cryptoCrash",
    number: 6,
    category: "finance",
    icon: "chart",
    title: ["Krach crypto", "Crypto Crash", "Sập Sàn Coin Rác"],
    body: [
      "Chaque joueur paie 15 000 de pertes sur les actifs numériques.",
      "Every player pays 15,000 in collapsed token losses.",
      "Toàn bàn cờ chịu lỗ 15.000đ do sàn coin rác sụp đổ.",
    ],
    synergy: [
      "Requin Boursier (+20k achat bas), Fondateur IA (-50 %), Détective (immunisé).",
      "Stock Shark (+20k buy-the-dip), AI Founder (-50%), Detective (immune).",
      "Cá Mập CK (+20k bắt đáy), Founder AI (giảm 50%), Thám Tử (miễn lỗ).",
    ],
  },
  creditLine: {
    id: "creditLine",
    number: 7,
    category: "finance",
    icon: "bank",
    title: ["Ligne de crédit VIP", "VIP Credit Line", "Hạn Mức Tín Dụng"],
    body: [
      "Active un bouclier VIP contre le prochain contrôle fiscal.",
      "Grants VIP credit status shielding your next tax audit.",
      "Mở hạn mức tín dụng VIP: miễn phạt lần Kiểm Toán Thuế kế tiếp.",
    ],
    synergy: [
      "Banquier / Prêteur (+20k bonus), Comptable (1er tour sans intérêt).",
      "Banker / Pawnbroker (+20k bonus), Accountant (first loan lap interest-free).",
      "Ngân Hàng / Cầm Đồ (+20k thưởng), Kế Toán Trưởng (miễn lãi vòng vay đầu).",
    ],
  },
  forcedBuyout: {
    id: "forcedBuyout",
    number: 8,
    category: "finance",
    icon: "gavel",
    title: ["Rachat forcé", "Forced Buyout", "Mua Đứt Bán Đoạn"],
    body: [
      "Rachetez à 150 % un terrain nu appartenant à un joueur endetté.",
      "Buy out an empty city owned by an indebted rival at 150% land price.",
      "Mua đứt ô đất trống của đối thủ đang mang nợ với giá 150% giá gốc.",
    ],
    synergy: [
      "Requin Boursier (130 %), Évaluateur (160 %), Courtier (+15k commission).",
      "Stock Shark (130%), Appraiser (160%), Broker (+15k commission).",
      "Cá Mập CK (giá 130%), Thẩm Định (bảo vệ 160%), Cò Đất (+15k hoa hồng).",
    ],
  },
  angelFund: {
    id: "angelFund",
    number: 9,
    category: "finance",
    icon: "coin",
    title: ["Fonds providentiel", "Angel Fund", "Quỹ Đầu Tư Thiên Thần"],
    body: [
      "Investissez 50 000 dans une propriété adverse pour recevoir 30 % de ses loyers.",
      "Invest 50,000 into a rival's property to collect 30% of its future rents.",
      "Đầu tư 50.000đ vào 1 ô đất đối thủ để hưởng 30% tiền thuê lâu dài.",
    ],
    synergy: [
      "Fondateur IA (40 % part), Mécène (coût 35k).",
      "AI Founder (40% share), Philanthropist (35k cost).",
      "Founder AI (chia 40% cổ phần), Tài Trợ Cộng Đồng (chỉ tốn 35k).",
    ],
  },
  freezeAccount: {
    id: "freezeAccount",
    number: 10,
    category: "legal",
    icon: "gavel",
    title: ["Gel de compte", "Freeze Account", "Đóng Băng Tài Khoản"],
    body: [
      "Le rival le plus riche ne peut ni acheter ni construire pendant 2 tours.",
      "The richest opponent cannot buy or build for 2 rounds.",
      "Đối thủ nhiều tiền nhất bị đóng băng giao dịch mua/xây trong 2 vòng.",
    ],
    synergy: [
      "Avocat (immunisé), Banquier (+10k frais de dossier).",
      "Lawyer (immune), Banker (+10k handling fee).",
      "Luật Sư (miễn bị đóng băng), Ngân Hàng (+10k phí quản lý).",
    ],
  },
  recordDividend: {
    id: "recordDividend",
    number: 11,
    category: "finance",
    icon: "coin",
    title: ["Dividende record", "Record Dividend", "Cổ Tức Kỷ Lục"],
    body: [
      "Si vous possédez une gare/plage, recevez 35 000 de dividendes.",
      "If you own a beach/station, collect a 35,000 record dividend.",
      "Sở hữu ít nhất 1 Ga/Bãi biển: nhận ngay 35.000đ cổ tức kỷ lục.",
    ],
    synergy: [
      "Requin Boursier (50k), Logistique (+10k), Énergie Verte (+15k).",
      "Stock Shark (50k), Logistics (+10k), Green Energy (+15k).",
      "Cá Mập CK (nhận 50k), Logistics (+10k), Năng Lượng Xanh (+15k).",
    ],
  },
  highwayPlan: {
    id: "highwayPlan",
    number: 12,
    category: "planning",
    icon: "train",
    title: ["Plan autoroutier", "Highway Plan", "Quy Hoạch Đường Cao Tốc"],
    body: [
      "Toutes les gares/plages et cases adjacentes gagnent +30 % de loyer.",
      "All resorts and their adjacent cities earn +30% rent permanently.",
      "Quy hoạch cao tốc: toàn bộ ô Ga/Bãi biển và các ô kề bên tăng 30% tiền thuê.",
    ],
    synergy: [
      "Entrepreneur (+55k contrat), Courtier (+15k bonus).",
      "Contractor (+55k contract), Broker (+15k bonus).",
      "Nhà Thầu (+55k gói thầu), Cò Đất (+15k tiền môi giới).",
    ],
  },
  buildPermit: {
    id: "buildPermit",
    number: 13,
    category: "planning",
    icon: "house",
    title: ["Permis de construire", "Build Permit", "Cấp Phép Xây Dựng"],
    body: [
      "Réduit de 15 % votre prochaine construction.",
      "Reduces your next construction cost by 15%.",
      "Cấp phép siêu tốc: giảm 15% chi phí cho lần xây nhà tiếp theo.",
    ],
    synergy: [
      "Architecte (-30 %), Entrepreneur / Inspecteur (+1 niveau gratuit).",
      "Architect (-30%), Contractor / Inspector (+1 free house upgrade).",
      "Kiến Trúc Sư (giảm 30%), Nhà Thầu / Thanh Tra (+1 cấp nhà miễn phí).",
    ],
  },
  greenProject: {
    id: "greenProject",
    number: 14,
    category: "planning",
    icon: "bolt",
    title: ["Projet vert", "Green Standard Project", "Dự Án Xanh Tiêu Chuẩn"],
    body: [
      "Payez 30 000 pour certifier vert une ville bâtie : +25 % de loyer.",
      "Pay 30,000 to certify a built city green: +25% rent permanently.",
      "Chi 30.000đ đạt chuẩn Xanh cho 1 ô đất đã xây: tăng 25% tiền thuê vĩnh viễn.",
    ],
    synergy: [
      "Énergie Verte (gratuit), Architecte (-50 %), Mécène (+10k prestige).",
      "Green Energy (free), Architect (-50%), Philanthropist (+10k prestige).",
      "Năng Lượng Xanh (miễn phí), Kiến Trúc Sư (giảm 50%), Tài Trợ CĐ (+10k danh tiếng).",
    ],
  },
  buildingInspection: {
    id: "buildingInspection",
    number: 15,
    category: "legal",
    icon: "gavel",
    title: [
      "Inspection du chantier",
      "Building Inspection",
      "Thanh Tra Xây Dựng",
    ],
    body: [
      "Inflige 40 000 d'amende à un chantier adverse (priorité aux malfaçons).",
      "Fines an opponent's built property 40,000 (targets shoddy builds first).",
      "Thanh tra phạt 40.000đ công trình của đối thủ (ưu tiên công trình kém chất lượng).",
    ],
    synergy: [
      "Inspecteur (encaisse l'amende), Entrepreneur (immunisé), Avocat (-50 %).",
      "Inspector (keeps the fine), Contractor (immune), Lawyer (-50%).",
      "Thanh Tra (thu thẳng tiền phạt), Nhà Thầu (miễn phạt), Luật Sư (giảm 50%).",
    ],
  },
  busRoute: {
    id: "busRoute",
    number: 16,
    category: "planning",
    icon: "train",
    title: ["Ligne de bus", "Bus Route Change", "Thay Đổi Lộ Trình Xe Buýt"],
    body: [
      "Payez 15 000 pour placer un arrêt : +10 % loyer et +15 000 par arrêt.",
      "Pay 15,000 to add a bus stop: +10% rent and +15,000 per rival stop.",
      "Chi 15.000đ đặt trạm xe buýt: tăng 10% thuê và thu thêm 15.000đ mỗi khách dừng chân.",
    ],
    synergy: [
      "Architecte (gratuit), Logistique (+10k), F&B (+5k).",
      "Architect (free), Logistics (+10k stop fee), F&B (+5k).",
      "Kiến Trúc Sư (miễn phí), Logistics (+10k phí), F&B (+5k doanh thu).",
    ],
  },
  publicWorks: {
    id: "publicWorks",
    number: 17,
    category: "planning",
    icon: "house",
    title: ["Travaux publics", "Public Works", "Công Trình Công Cộng"],
    body: [
      "Payez 30 000 : tout votre côté gagne +15 % loyer et 20 000 de subvention.",
      "Pay 30,000: your entire board side gets +15% rent plus 20,000 rebate.",
      "Đóng góp 30.000đ xây công viên/trường học: cả hàng ô tăng 15% thuê, nhận hoàn 20.000đ.",
    ],
    synergy: [
      "Entrepreneur (coût 15k), Mécène (+35k subvention).",
      "Contractor (15k cost), Philanthropist (35k rebate).",
      "Nhà Thầu (chỉ tốn 15k), Tài Trợ Cộng Đồng (nhận hoàn 35k).",
    ],
  },
  reclaimVacant: {
    id: "reclaimVacant",
    number: 18,
    category: "legal",
    icon: "gavel",
    title: [
      "Reprise de friche",
      "Reclaim Vacant Land",
      "Trưng Mua Đất Bỏ Hoang",
    ],
    body: [
      "Rachetez au prix d'origine un terrain laissé vide 3+ tours ; son propriétaire paie 10 000.",
      "Buy a rival lot left empty 3+ laps at base land price; owner pays 10,000 fine.",
      "Trưng mua ô đất đối thủ bỏ hoang từ 3 vòng trở lên theo giá gốc; chủ cũ bị phạt 10.000đ.",
    ],
    synergy: [
      "Courtier (+10k commission).",
      "Broker (+10k commission).",
      "Cò Đất (+10k hoa hồng giao dịch).",
    ],
  },
  stalledZoning: {
    id: "stalledZoning",
    number: 19,
    category: "planning",
    icon: "shield",
    title: ["Zonage suspendu", "Stalled Zoning", "Quy Hoạch Treo"],
    body: [
      "Interdit toute construction sur le côté suivant du plateau pendant 2 tours.",
      "Freezes all building on the next board side for 2 rounds.",
      "Quy hoạch treo 1 cạnh bàn cờ trong 2 vòng: tạm cấm xây nhà mới tại khu vực đó.",
    ],
    synergy: [
      "Inspecteur / Avocat (surveillance réglementaire).",
      "Inspector / Lawyer (regulatory oversight).",
      "Thanh Tra / Luật Sư (kiểm soát quy hoạch khu vực).",
    ],
  },
  illegalFloor: {
    id: "illegalFloor",
    number: 20,
    category: "planning",
    icon: "house",
    title: ["Étage illégal", "Illegal Extra Floor", "Xây Vượt Tầng Trái Phép"],
    body: [
      "Ajoutez 1 étage à moitié prix, mais l'immeuble perd 20 % de loyer (non conforme).",
      "Build +1 floor at 50% land cost, flagged as non-compliant (-20% rent).",
      "Xây thêm 1 cấp với giá bằng 50% giá đất, nhưng bị đánh dấu vi phạm (-20% tiền thuê).",
    ],
    synergy: [
      "Entrepreneur (aucune pénalité), Détective (+20k prime).",
      "Contractor (no penalty), Detective (+20k whistleblower bounty).",
      "Nhà Thầu (không bị phạt thuê), Thám Tử (+20k tiền phát giác).",
    ],
  },
  taxAudit: {
    id: "taxAudit",
    number: 21,
    category: "legal",
    icon: "gavel",
    title: ["Contrôle fiscal", "Tax Audit", "Kiểm Toán Thuế"],
    body: [
      "Tous les joueurs paient 25 000 de redressement fiscal.",
      "Every player pays a 25,000 tax audit assessment.",
      "Toàn bàn cờ bị kiểm toán thuế, mỗi người nộp 25.000đ tiền truy thu.",
    ],
    synergy: [
      "Comptable (immunisé), Avocat (-50 %), Ligne VIP (bouclier).",
      "Accountant (immune), Lawyer (-50%), VIP Credit (blocks once).",
      "Kế Toán Trưởng (miễn phạt), Luật Sư (giảm 50%), Hạn Mức VIP (chặn 1 lần).",
    ],
  },
  landDispute: {
    id: "landDispute",
    number: 22,
    category: "legal",
    icon: "gavel",
    title: ["Litige foncier", "Land Dispute", "Tranh Chấp Đất Đai"],
    body: [
      "Met sous scellés une propriété adverse (loyer 0) pendant 2 tours.",
      "Seals an opponent's property (zero rent, no build) for 2 rounds.",
      "Phong tỏa 1 ô đất của đối thủ (ngưng thu thuê và xây dựng) trong 2 vòng.",
    ],
    synergy: [
      "Avocat (gagne +15k au lieu d'être scellé), Évaluateur (1 tour), Détective (+10k).",
      "Lawyer (wins +15k instead), Appraiser (1 round), Detective (+10k evidence).",
      "Luật Sư (thắng kiện +15k), Thẩm Định (chỉ 1 vòng), Thám Tử (+10k chứng cứ).",
    ],
  },
  fireIncident: {
    id: "fireIncident",
    number: 23,
    category: "legal",
    icon: "bolt",
    title: ["Incendie", "Fire Incident", "Sự Cố Cháy Nổ"],
    body: [
      "Un bâtiment paie 20 000 de réparation ou perd 1 niveau.",
      "A built property pays 20,000 for fire repair or loses 1 building level.",
      "1 công trình trên bàn cờ gặp sự cố cháy nổ: nộp 20.000đ sửa chữa hoặc giảm 1 cấp nhà.",
    ],
    synergy: [
      "Inspecteur (immunisé), Entrepreneur (-50 %), Mécène (+10k soutien).",
      "Inspector (immune), Contractor (-50%), Philanthropist (+10k relief).",
      "Thanh Tra (miễn thiệt hại), Nhà Thầu (giảm 50% phí sửa), Tài Trợ CĐ (+10k).",
    ],
  },
  propertyInsurance: {
    id: "propertyInsurance",
    number: 24,
    category: "legal",
    icon: "shield",
    title: ["Assurance immobilière", "Property Insurance", "Bảo Hiểm Tài Sản"],
    body: [
      "Payez 15 000 pour protéger jusqu'à 2 propriétés pendant 4 tours.",
      "Pay 15,000 to insure up to 2 owned properties for 4 rounds.",
      "Chi 15.000đ mua bảo hiểm bảo vệ tối đa 2 ô đất của bạn trong 4 vòng.",
    ],
    synergy: [
      "Banquier (10k), Comptable (+5k déduction fiscale).",
      "Banker (10k cost), Accountant (+5k tax deduction).",
      "Ngân Hàng (giá 10k), Kế Toán Trưởng (+5k hoàn thuế).",
    ],
  },
  economicCourt: {
    id: "economicCourt",
    number: 25,
    category: "legal",
    icon: "gavel",
    title: ["Tribunal économique", "Economic Court", "Tòa Án Kinh Tế"],
    body: [
      "Procès contre le rival le plus riche : 4-6 gagne 25 000 (il paie 35 000), sinon inverse.",
      "Lawsuit against the richest rival: 4-6 wins 25,000 (they pay 35,000), else reversed.",
      "Kiện tụng với đối thủ giàu nhất: đổ 4-6 thắng nhận 25.000đ (đối thủ phạt 35.000đ), 1-3 ngược lại.",
    ],
    synergy: [
      "Avocat (+1 dé & +15k), Détective (+10k preuves).",
      "Lawyer (+1 die & +15k), Detective (+10k evidence).",
      "Luật Sư (+1 điểm xúc xắc & +15k), Thám Tử (+10k chứng cứ).",
    ],
  },
  newLandLaw: {
    id: "newLandLaw",
    number: 26,
    category: "planning",
    icon: "house",
    title: ["Nouvelle loi foncière", "New Land Law", "Luật Đất Đai Mới"],
    body: [
      "Fusionnez 2 villes adjacentes en complexe commercial : +35 % de loyer.",
      "Merge 2 adjacent owned cities into a Commercial Complex (+35% rent).",
      "Hợp thửa 2 ô đất liền kề thành Tổ Hợp Thương Mại: tăng 35% tiền thuê cả 2 ô.",
    ],
    synergy: [
      "Courtier (+10k commission).",
      "Broker (+10k commission).",
      "Cò Đất (+10k hoa hồng hợp thửa).",
    ],
  },
  urbanFee: {
    id: "urbanFee",
    number: 27,
    category: "macro",
    icon: "bank",
    title: ["Taxe urbaine", "Urban Management Fee", "Phí Quản Lý Đô Thị"],
    body: [
      "Chaque joueur paie 5 000 par bâtiment (plafonné à 25 000).",
      "Every player pays 5,000 per built property (capped at 25,000).",
      "Mỗi người chơi nộp 5.000đ cho mỗi ô đã xây nhà (tối đa 25.000đ).",
    ],
    synergy: [
      "Architecte (2 bâtiments exonérés), Entrepreneur (-50 %).",
      "Architect (first 2 buildings exempt), Contractor (-50%).",
      "Kiến Trúc Sư (miễn 2 công trình đầu), Nhà Thầu (giảm 50% phí).",
    ],
  },
  reclaimLease: {
    id: "reclaimLease",
    number: 28,
    category: "legal",
    icon: "gavel",
    title: ["Reprise de bail", "Reclaim Leased Premises", "Lấy Lại Mặt Bằng"],
    body: [
      "Résiliez un bail actif sur votre terrain et recevez 20 000 d'indemnité.",
      "End an active sublease on your lot early and collect 20,000 compensation.",
      "Thu hồi mặt bằng đang cho thuê sớm và nhận 20.000đ tiền bồi thường hợp đồng.",
    ],
    synergy: [
      "Évaluateur (+25k indemnité), Avocat (locataire exonéré).",
      "Appraiser (25k compensation), Lawyer (tenant pays nothing).",
      "Thẩm Định (nhận 25k), Luật Sư (bên thuê được miễn bồi thường).",
    ],
  },
  assetSeizure: {
    id: "assetSeizure",
    number: 29,
    category: "legal",
    icon: "shield",
    title: ["Saisie conservatoire", "Asset Seizure", "Niêm Phong Tài Sản"],
    body: [
      "Scelle 1 propriété d'un adversaire endetté pendant 2 tours.",
      "Seals 1 property of an indebted opponent for 2 rounds.",
      "Niêm phong 1 ô đất của đối thủ đang mang nợ trong 2 vòng (không thu được tiền thuê).",
    ],
    synergy: [
      "Avocat (immunisé), Commissaire-priseur (+10k frais).",
      "Lawyer (immune), Auctioneer (+10k fee).",
      "Luật Sư (chặn niêm phong), Đấu Giá Viên (+10k phí xử lý).",
    ],
  },
  villageCharter: {
    id: "villageCharter",
    number: 30,
    category: "market",
    icon: "house",
    title: ["Charte locale", "Village Charter", "Hương Ước / Luật Làng"],
    body: [
      "Payez 10 000 : recevez 15 000 par ville possédée sur le 1er côté.",
      "Pay 10,000: collect 15,000 tourism bonus per owned city on side 1.",
      "Chi 10.000đ tổ chức lễ hội làng: nhận 15.000đ cho mỗi ô đất sở hữu ở cạnh đầu tiên.",
    ],
    synergy: [
      "Mécène (+20k), F&B (+5k).",
      "Philanthropist (+20k), F&B (+5k).",
      "Tài Trợ Cộng Đồng (+20k), F&B (+5k ẩm thực).",
    ],
  },
  expandPremises: {
    id: "expandPremises",
    number: 31,
    category: "market",
    icon: "house",
    title: ["Extension commerciale", "Expand Premises", "Mở Rộng Mặt Bằng"],
    body: [
      "Payez 25 000 pour agrandir une ville bâtie : +25 % de loyer.",
      "Pay 25,000 to expand a built city: +25% rent permanently.",
      "Chi 25.000đ mở rộng mặt bằng 1 ô đã xây: tăng 25% tiền thuê vĩnh viễn.",
    ],
    synergy: [
      "Architecte (gratuit), Courtier (15k).",
      "Architect (free), Broker (15k cost).",
      "Kiến Trúc Sư (miễn phí thiết kế), Cò Đất (chỉ tốn 15k).",
    ],
  },
  strategicPartner: {
    id: "strategicPartner",
    number: 32,
    category: "market",
    icon: "globe",
    title: [
      "Partenaire stratégique",
      "Strategic Partner",
      "Đối Tác Chiến Lược",
    ],
    body: [
      "Associez un allié à votre gare/plage pour partager les revenus.",
      "Link a strategic co-investor to your beach/station to boost returns.",
      "Ký đối tác chiến lược tại 1 Ga/Bãi biển của bạn để khai thác đồng sở hữu.",
    ],
    synergy: [
      "Requin Boursier (+20k), Logistique (+10k).",
      "Stock Shark (+20k bonus), Logistics (+10k).",
      "Cá Mập CK (+20k tiền ký kết), Logistics (+10k vận hành).",
    ],
  },
  materialSurge: {
    id: "materialSurge",
    number: 33,
    category: "macro",
    icon: "bolt",
    title: [
      "Flambée des matériaux",
      "Material Price Surge",
      "Bão Giá Vật Liệu",
    ],
    body: [
      "Coût de construction +50 % pendant 2 tours ; chantiers en cours paient 15 000.",
      "Build costs rise +50% for 2 rounds; players with mid-tier cities pay 15,000.",
      "Giá vật liệu tăng 50% trong 2 vòng; chủ công trình đang xây dở nộp thêm 15.000đ.",
    ],
    synergy: [
      "Entrepreneur (immunisé), Architecte (+20 % au lieu de +50 %), Comptable (-5k).",
      "Contractor (immune), Architect (+20% instead of +50%), Accountant (-5k).",
      "Nhà Thầu (miễn bão giá), Kiến Trúc Sư (chỉ tăng 20%), Kế Toán (-5k).",
    ],
  },
  mediaPromo: {
    id: "mediaPromo",
    number: 34,
    category: "market",
    icon: "megaphone",
    title: ["Campagne média", "Media Promotion", "Quảng Cáo Truyền Thông"],
    body: [
      "Payez 15 000 : tout adversaire s'arrêtant sur cette case paie +10 000.",
      "Pay 15,000: every rival landing on this property pays +10,000 service fee.",
      "Chi 15.000đ chạy quảng cáo: tất cả đối thủ dừng chân tại ô đất này nộp thêm 10.000đ phí dịch vụ.",
    ],
    synergy: [
      "Fondateur IA (+20k), F&B (+10k), Mécène (gratuit).",
      "AI Founder (+20k revenue), F&B (+10k), Philanthropist (free).",
      "Founder AI (+20k doanh thu), F&B (+10k khách hàng), Tài Trợ CĐ (miễn phí 100%).",
    ],
  },
  nationalGrid: {
    id: "nationalGrid",
    number: 35,
    category: "planning",
    icon: "bolt",
    title: ["Réseau électrique", "National Power Grid", "Điện Lưới Quốc Gia"],
    body: [
      "Améliore une gare/utilité : +15 000 à chaque arrêt adverse.",
      "Upgrades an owned beach/utility: +15,000 bonus every rival landing.",
      "Nâng cấp Công ty Điện Lực/ô tiện ích: thu thêm 15.000đ mỗi khi đối thủ dừng tại đây.",
    ],
    synergy: [
      "Énergie Verte (+25k par arrêt).",
      "Green Energy (+25k per stop).",
      "Đại Gia Năng Lượng Xanh (thu thêm 25k/lượt).",
    ],
  },
  trademarkSet: {
    id: "trademarkSet",
    number: 36,
    category: "market",
    icon: "shield",
    title: ["Marque déposée", "Trademark Registration", "Đăng Ký Thương Hiệu"],
    body: [
      "Payez 10 000 pour déposer un groupe de couleur : +20 % de loyer.",
      "Pay 10,000 to trademark an owned color group: +20% rent across the set.",
      "Chi 10.000đ đăng ký thương hiệu cho 1 chuỗi ô đất cùng màu: tăng 20% tiền thuê.",
    ],
    synergy: [
      "Avocat (gratuit), Fondateur IA (+15k prestige).",
      "Lawyer (free), AI Founder (+15k brand bonus).",
      "Luật Sư (miễn phí đăng ký), Founder AI (+15k danh tiếng).",
    ],
  },
  streetFestival: {
    id: "streetFestival",
    number: 37,
    category: "macro",
    icon: "megaphone",
    title: ["Festival de rue", "Street Festival", "Sự Kiện Lễ Hội"],
    body: [
      "Organisez un festival de rue et encaissez immédiatement 30 000.",
      "Host a lively street festival and collect 30,000 immediately.",
      "Tổ chức sự kiện lễ hội đường phố: nhận ngay 30.000đ doanh thu du lịch.",
    ],
    synergy: [
      "F&B (+15k), Mécène (+10k).",
      "F&B (+15k), Philanthropist (+10k).",
      "F&B (+15k ẩm thực), Tài Trợ Cộng Đồng (+10k danh tiếng).",
    ],
  },
  transitHub: {
    id: "transitHub",
    number: 38,
    category: "planning",
    icon: "train",
    title: ["Pôle ferroviaire", "Transit Hub Upgrade", "Nâng Cấp Ga Tàu"],
    body: [
      "Payez 30 000 pour doubler le loyer d'une gare/plage (x2).",
      "Pay 30,000 to upgrade a beach/station into a Transit Hub (x2 rent).",
      "Chi 30.000đ nâng cấp 1 Ga/Bãi biển lên cấp độ Trung tâm: tiền thuê x2 vĩnh viễn.",
    ],
    synergy: [
      "Logistique (coût réduit à 15k).",
      "Logistics (half price: 15k).",
      "Trùm Logistics (chỉ tốn 15k nâng cấp).",
    ],
  },
  laborStrike: {
    id: "laborStrike",
    number: 39,
    category: "macro",
    icon: "bolt",
    title: ["Grève du bâtiment", "Labor Strike", "Đình Công"],
    body: [
      "Construction bloquée 2 tours et 15 000 de frais de médiation.",
      "Building locked for 2 rounds plus a 15,000 mediation fee.",
      "Đình công công trường: tạm dừng xây nhà 2 vòng và nộp 15.000đ chi phí hòa giải.",
    ],
    synergy: [
      "Entrepreneur / Avocat (immunisés), Comptable (sans frais).",
      "Contractor / Lawyer (immune), Accountant (fee waived).",
      "Nhà Thầu / Luật Sư (miễn đình công), Kế Toán Trưởng (miễn phí 15k).",
    ],
  },
  digitalTransform: {
    id: "digitalTransform",
    number: 40,
    category: "market",
    icon: "bolt",
    title: [
      "Transformation digitale",
      "Digital Transformation",
      "Công Nghệ Chuyển Đổi Số",
    ],
    body: [
      "Payez 20 000 : toutes vos propriétés gagnent +15 000 de loyer fixe.",
      "Pay 20,000: all your properties gain a permanent +15,000 digital rent bonus.",
      "Chi 20.000đ số hóa quản lý: toàn bộ ô đất của bạn được cộng thêm 15.000đ tiền thuê.",
    ],
    synergy: [
      "Fondateur IA (gratuit), Banquier (+5k cashback).",
      "AI Founder (free), Banker (+5k cashback).",
      "Founder AI (miễn phí 100%), Ngân Hàng (+5k hoàn tiền).",
    ],
  },
  globalFund: {
    id: "globalFund",
    number: 41,
    category: "macro",
    icon: "globe",
    title: ["Fonds mondial", "Global Investment Fund", "Quỹ Đầu Tư Quốc Tế"],
    body: [
      "Subvention internationale : recevez immédiatement 40 000.",
      "Receive a 40,000 international investment grant immediately.",
      "Thu hút nguồn vốn ngoại: nhận ngay 40.000đ giải ngân từ Quỹ Đầu Tư Quốc Tế.",
    ],
    synergy: [
      "Requin Boursier (+20k), Fondateur IA (+15k), Logistique (+10k).",
      "Stock Shark (+20k), AI Founder (+15k), Logistics (+10k).",
      "Cá Mập CK (+20k), Founder AI (+15k), Logistics (+10k).",
    ],
  },
  energyCrisis: {
    id: "energyCrisis",
    number: 42,
    category: "macro",
    icon: "bolt",
    title: ["Crise énergétique", "Energy Crisis", "Khủng Hoảng Năng Lượng"],
    body: [
      "Tous les joueurs paient 15 000 de surcoût énergétique.",
      "Every player pays a 15,000 energy surcharge.",
      "Khủng hoảng năng lượng toàn cầu: mỗi người chơi nộp 15.000đ phí vận hành.",
    ],
    synergy: [
      "Énergie Verte (+30k profit), Comptable (immunisé), Entrepreneur (5k).",
      "Green Energy (+30k windfall), Accountant (immune), Contractor (5k).",
      "Năng Lượng Xanh (lãi ngược +30k), Kế Toán (miễn phí), Nhà Thầu (chỉ nộp 5k).",
    ],
  },
  backTax: {
    id: "backTax",
    number: 43,
    category: "legal",
    icon: "bank",
    title: ["Rappel d'impôt foncier", "Back Property Tax", "Truy Thu Thuế Đất"],
    body: [
      "5 000 par terrain nu et 10 000 par ville bâtie pour toute la table.",
      "Every player pays 5,000 per empty lot and 10,000 per built property.",
      "Truy thu toàn bàn: nộp 5.000đ/ô đất trống và 10.000đ/ô đã xây công trình.",
    ],
    synergy: [
      "Avocat (immunisé), Comptable (-50 %), Évaluateur (1ère case exonérée).",
      "Lawyer (immune), Accountant (-50%), Appraiser (1 property exempt).",
      "Luật Sư (miễn truy thu), Kế Toán (giảm 50%), Thẩm Định (miễn 1 ô đất).",
    ],
  },
  urbanLockdown: {
    id: "urbanLockdown",
    number: 44,
    category: "macro",
    icon: "shield",
    title: ["Confinement urbain", "Urban Lockdown", "Phong Tỏa Đô Thị"],
    body: [
      "Un côté entier du plateau est verrouillé 2 tours (loyer 0, achat/construction bloqués).",
      "Locks down one board side for 2 rounds (zero rent, no buy or build).",
      "Phong tỏa 1 cạnh bàn cờ trong 2 vòng: ngưng thu tiền thuê và cấm mua/xây tại đó.",
    ],
    synergy: [
      "Logistique (continue de percevoir le loyer pendant le confinement).",
      "Logistics (still collects rent during lockdown).",
      "Trùm Logistics (vẫn được thu tiền thuê xuyên phong tỏa).",
    ],
  },
  floodDisaster: {
    id: "floodDisaster",
    number: 45,
    category: "macro",
    icon: "bolt",
    title: ["Inondation", "Flood Disaster", "Thiên Tai / Lũ Lụt"],
    body: [
      "Les bâtiments du 1er côté paient 20 000 de réparation ou perdent 1 niveau ; terrains nus épargnés.",
      "Built cities on side 1 pay 20,000 repair or lose 1 house; empty lots are untouched.",
      "Toàn bộ nhà ở khu vực trũng bị sập 1 cấp hoặc nộp 20.000đ sửa chữa; đất trống không ảnh hưởng.",
    ],
    synergy: [
      "Entrepreneur (+15k contrat), Mécène (+10k prestige), Avocat (immunisé).",
      "Contractor (+15k repair contract), Philanthropist (+10k), Lawyer (immune).",
      "Nhà Thầu (nhận 15k sửa chữa), Tài Trợ CĐ (+10k danh tiếng), Luật Sư (miễn phí bảo hiểm).",
    ],
  },
  worldExpo: {
    id: "worldExpo",
    number: 46,
    category: "macro",
    icon: "globe",
    title: [
      "Exposition universelle",
      "World Expo",
      "Hội Chợ Triển Lãm Quốc Tế",
    ],
    body: [
      "Si vous possédez une gare/plage, recevez 35 000 de parrainage World Expo.",
      "Host World Expo at your beach/station: receive 35,000 sponsorship.",
      "Tổ chức World Expo tại Ga Tàu/Bãi biển của bạn: nhận ngay 35.000đ tài trợ.",
    ],
    synergy: [
      "Logistique (+15k), F&B (+15k), Mécène (+10k).",
      "Logistics (+15k), F&B (+15k), Philanthropist (+10k).",
      "Trùm Logistics (+15k vận chuyển), F&B (+15k ẩm thực), Tài Trợ CĐ (+10k danh tiếng).",
    ],
  },
  megaSports: {
    id: "megaSports",
    number: 47,
    category: "macro",
    icon: "megaphone",
    title: [
      "Grand événement sportif",
      "Mega Sports Event",
      "Sự Kiện Thể Thao Lớn",
    ],
    body: [
      "Votre côté du plateau gagne +40 % de loyer pendant 3 tours + 20 000 tourisme.",
      "Your board side earns +40% rent for 3 rounds plus 20,000 tourism bonus.",
      "Đô thị đăng cai sự kiện lớn: 1 hàng ô đất tăng 40% tiền thuê trong 3 vòng; nhận 20.000đ du lịch.",
    ],
    synergy: [
      "F&B (+15k), Commissaire-priseur (+10k droits).",
      "F&B (+15k), Auctioneer (+10k rights).",
      "F&B (+15k), Đấu Giá Viên (+10k bản quyền).",
    ],
  },
  nationalAudit: {
    id: "nationalAudit",
    number: 48,
    category: "macro",
    icon: "bank",
    title: ["Audit national", "National Audit", "Kiểm Toán Quốc Gia"],
    body: [
      "Le plus riche paie 30 000 d'impôt spécial ; tous les prêts sont prolongés de 2 tours.",
      "Richest player pays 30,000 special tax; all active bank loans extend by 2 laps.",
      "Kiểm tra sổ sách toàn bàn: Người giàu nhất nộp 30.000đ thuế đặc biệt; người vay được gia hạn nợ 2 vòng.",
    ],
    synergy: [
      "Comptable (immunisé), Banquier (+10k), Avocat (-50 % taxe).",
      "Accountant (immune), Banker (+10k), Lawyer (-50% tax).",
      "Kế Toán Trưởng (miễn phạt), Ngân Hàng (hoa hồng 10k), Luật Sư (giảm 50% thuế).",
    ],
  },
  marketFreeze: {
    id: "marketFreeze",
    number: 49,
    category: "macro",
    icon: "shield",
    title: ["Gel immobilier", "Real Estate Freeze", "Bất Động Sản Đóng Băng"],
    body: [
      "Pendant 3 tours : rachats interdits entre joueurs et coût de construction x2.",
      "For 3 rounds: rival buyouts are frozen and construction costs double.",
      "Thị trường bất động sản đóng băng 3 vòng: Cấm mua lại đất giữa người chơi; giá xây nhà gấp đôi.",
    ],
    synergy: [
      "Courtier (+15k aide de soutien).",
      "Broker (+15k market relief).",
      "Cò Đất (nhận 15k hỗ trợ thị trường).",
    ],
  },
  smartCityEra: {
    id: "smartCityEra",
    number: 50,
    category: "macro",
    icon: "globe",
    title: ["Ère Smart City", "Smart City Era", "Kỷ Nguyên Đô Thị Thông Minh"],
    body: [
      "Chaque Hôtel/Mall/Complexe reçoit 50 000 de dividende et +15 000 par arrêt adverse.",
      "Every Hotel/Mall/Complex pays 50,000 dividend plus +15,000 per rival stop.",
      "Tất cả ô có Khách sạn/Trung tâm/Tổ hợp nhận ngay 50.000đ cổ tức; đối thủ dừng chân nộp thêm 15.000đ.",
    ],
    synergy: [
      "Fondateur IA (+30k), Énergie Verte (+20k), Architecte (+15k).",
      "AI Founder (+30k), Green Energy (+20k), Architect (+15k).",
      "Founder AI (+30k), Đại Gia Năng Lượng Xanh (+20k), Kiến Trúc Sư (+15k).",
    ],
  },
};

export const PLAYGROUND_CARD_LIST: readonly PlaygroundCardInfo[] =
  Object.values(PLAYGROUND_CARD_INFO).sort((a, b) => a.number - b.number);
