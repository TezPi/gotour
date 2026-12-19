import { CTP_AMOUNTS as A, CHANCE_AMOUNTS } from "../../shared/board/index.js";
import type { CtpCard, PolytourChanceCard } from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import { money } from "./board-display.js";
import { CTP_CARD_NAMES } from "./card-names.js";

// Copy for the Cờ Tỷ Phú Cơ Hội and Khí Vận decks. Each card borrows one of
// the game's own flat drawings; amounts come from the same config the engine
// pays from.

type Text = readonly [fr: string, en: string, vi: string];
type Entry = {
  readonly badge: Text;
  readonly text: () => Text;
  readonly tone: "gain" | "cost" | "travel" | "keep";
  readonly art: PolytourChanceCard;
};

const m = money;
const CARDS: Record<CtpCard, Entry> = {
  CtpLandFever: {
    badge: ["Loyer ×3", "Rent ×3", "Tiền thuê ×3"],
    text: () => [
      `Avancez jusqu’à l’une de vos propriétés. Jusqu’à votre prochain tour, son loyer est multiplié par ${A.feverMultiplier}.`,
      `Advance to any property you own. Until your next turn, its rent is multiplied by ${A.feverMultiplier}.`,
      `Tiến đến bất động sản bất kỳ của bạn. Đến lượt kế tiếp của bạn, ai dừng ở đó phải trả gấp ${A.feverMultiplier} lần tiền thuê.`,
    ],
    tone: "travel",
    art: "Patron",
  },
  CtpPositionSwap: {
    badge: ["Choisissez un joueur", "Pick a player", "Chọn người chơi"],
    text: () => [
      "Échangez votre pion avec celui d’un joueur de votre choix, sans passer par le Départ.",
      "Swap places with a player of your choice. Neither pawn passes Start.",
      "Đổi chỗ quân cờ của bạn với 1 người chơi tự chọn trên bàn cờ (không tính qua ô Bắt Đầu).",
    ],
    tone: "travel",
    art: "Land Swap",
  },
  CtpQuake: {
    badge: ["-1 niveau", "-1 level", "Sập 1 cấp"],
    text: () => [
      `Choisissez une ville adverse : ses bâtiments perdent un niveau, sans remboursement. Sans bâtiment, son propriétaire paie ${m(A.quakeFee)} de frais de catastrophe.`,
      `Pick an opponent's city: its buildings drop one level, with no refund. With no buildings, its owner pays a ${m(A.quakeFee)} disaster fee.`,
      `Chọn 1 khu bất động sản của đối thủ: toàn bộ nhà/khách sạn tại đó sập 1 cấp (không hoàn tiền). Nếu không có nhà, chủ đất trả ${m(A.quakeFee)} phí thiên tai.`,
    ],
    tone: "cost",
    art: "Earthquake",
  },
  CtpBlackFriday: {
    badge: ["-50 %", "-50%", "Giảm 50%"],
    text: () => [
      `Avancez jusqu’au prochain terrain libre et achetez-le à -${A.blackFridayDiscountPercent} %.`,
      `Advance to the nearest unowned property ahead and buy it at ${A.blackFridayDiscountPercent}% off.`,
      `Tiến thẳng đến ô đất chưa ai mua gần nhất phía trước và được mua với giá giảm ${A.blackFridayDiscountPercent}%.`,
    ],
    tone: "travel",
    art: "Coupon",
  },
  CtpZoning: {
    badge: ["Loyer gelé", "Rent frozen", "Đóng băng"],
    text: () => [
      `Choisissez une ville adverse : elle ne rapporte aucun loyer pendant ${CHANCE_AMOUNTS.powerCutLaps} tours de son propriétaire.`,
      `Pick an opponent's city: it earns no rent for its owner's next ${CHANCE_AMOUNTS.powerCutLaps} laps.`,
      `Chọn 1 khu đất của đối thủ. Khu đất này bị "đóng băng", không được thu tiền thuê trong ${CHANCE_AMOUNTS.powerCutLaps} vòng của chủ đất.`,
    ],
    tone: "cost",
    art: "Power Cut",
  },
  CtpFireSale: {
    badge: ["Prix du terrain", "Land price", "Giá gốc"],
    text: () => [
      "Choisissez un terrain adverse sans maison : son propriétaire doit vous le vendre au prix du terrain. Vous pouvez refuser.",
      "Pick an opponent's city with no houses: its owner must sell it to you at its land price. You may decline.",
      "Chọn 1 ô đất trống (chưa xây nhà) của đối thủ. Ép họ phải bán lại cho bạn với đúng giá gốc. Bạn có thể bỏ qua.",
    ],
    tone: "gain",
    art: "Forced Sale",
  },
  CtpGamble: {
    badge: ["Pair ou impair", "Even or odd", "Chẵn hay lẻ"],
    text: () => [
      `Lancez deux dés. Total pair : recevez ${m(A.gambleWin)}. Total impair : payez ${m(A.gambleLoss)} à la banque.`,
      `Roll two dice. Even total: collect ${m(A.gambleWin)}. Odd total: pay ${m(A.gambleLoss)} to the bank.`,
      `Đổ 2 xúc xắc. Tổng điểm CHẴN: nhận ${m(A.gambleWin)}. Tổng điểm LẺ: phạt ${m(A.gambleLoss)} nộp vào ngân hàng.`,
    ],
    tone: "cost",
    art: "Tailwind",
  },
  CtpVisitIsland: {
    badge: ["Simple visite", "Just visiting", "Thăm viếng"],
    text: () => [
      `Allez directement sur l’Île en simple visite. Chaque joueur retenu sur l’Île vous verse ${m(A.islandVisitFromEach)} ; s’il n’y en a aucun, la banque vous verse ${m(A.islandVisitFromBank)}.`,
      `Go straight to the Island, just visiting. Everyone stuck there pays you ${m(A.islandVisitFromEach)}; with nobody there, the bank pays ${m(A.islandVisitFromBank)}.`,
      `Di chuyển thẳng đến ô Đảo (chỉ thăm viếng, không bị kẹt). Nhận ${m(A.islandVisitFromEach)} từ mỗi người đang kẹt ở Đảo (hoặc ${m(A.islandVisitFromBank)} từ ngân hàng nếu không có ai).`,
    ],
    tone: "travel",
    art: "Rescue Boat",
  },
  CtpExpress: {
    badge: ["Plage la plus proche", "Nearest beach", "Bãi biển gần nhất"],
    text: () => [
      `Avancez jusqu’à la plage la plus proche. Libre, vous pouvez l’acheter ; sinon avancez encore de ${A.expressSteps} cases.`,
      `Advance to the nearest beach. If it is free you may buy it; otherwise move ${A.expressSteps} more spaces.`,
      `Di chuyển đến bãi biển gần nhất phía trước. Nếu chưa có chủ, bạn được mua; nếu đã có chủ, đi tiếp thêm ${A.expressSteps} ô.`,
    ],
    tone: "travel",
    art: "Jet Set",
  },
  CtpShakeUp: {
    badge: ["Tous donnent", "Everyone gives", "Mọi người chuyển đất"],
    text: () => [
      "Chaque joueur donne sa ville sans maison la moins chère au joueur suivant dans l’ordre des tours.",
      "Every player gives their cheapest city with no houses to the next player in turn order.",
      "Tất cả người chơi phải chuyển khu đất chưa xây nhà rẻ nhất của mình cho người chơi kế tiếp theo lượt.",
    ],
    tone: "cost",
    art: "Gift",
  },
  CtpViral: {
    badge: ["Par bâtiment", "Per building", "Theo số nhà"],
    text: () => [
      `Chaque autre joueur vous verse ${m(A.viralPerBuilding)} par maison et par hôtel que vous possédez.`,
      `Every other player pays you ${m(A.viralPerBuilding)} for each house and hotel you own.`,
      `Nhận ${m(A.viralPerBuilding)} từ mỗi người chơi cho mỗi ngôi nhà/khách sạn bạn đang sở hữu.`,
    ],
    tone: "gain",
    art: "Birthday",
  },
  CtpAssetSwap: {
    badge: ["Échange équilibré", "Fair swap", "Bù chênh lệch"],
    text: () => [
      "Votre ville sans maison la moins chère s’échange contre une ville adverse sans maison. Celui qui reçoit le terrain le plus cher paie la différence. Vous pouvez refuser.",
      "Your cheapest city with no houses is swapped for an opponent's city with no houses. Whoever gets the dearer land pays the difference. You may decline.",
      "Đổi 1 ô đất chưa xây nhà (rẻ nhất) của bạn lấy 1 ô đất chưa xây nhà của đối thủ. Ai nhận ô đắt hơn bù chênh lệch theo giá gốc. Bạn có thể bỏ qua.",
    ],
    tone: "gain",
    art: "Land Swap",
  },
  CtpRichSteal: {
    badge: [
      `${A.richStealPercent} % du plus riche`,
      `${A.richStealPercent}% of the richest`,
      `${A.richStealPercent}% của người giàu nhất`,
    ],
    text: () => [
      `Sautez sur la case de l’adversaire le plus riche et prenez ${A.richStealPercent} % de son argent.`,
      `Jump to the richest opponent's space and take ${A.richStealPercent}% of their cash.`,
      `Nhảy đến ô của người chơi đang giàu nhất và thu ngay ${A.richStealPercent}% số tiền mặt của họ.`,
    ],
    tone: "gain",
    art: "Charity",
  },
  CtpInsurance: {
    badge: ["À garder", "Keep", "Giữ thẻ này"],
    text: () => [
      "Gardez cette carte : elle annule entièrement votre prochain loyer.",
      "Keep this card: it cancels your next rent in full.",
      "Giữ thẻ này: miễn 100% tiền thuê nhà lần tới, bất kể số tiền bao nhiêu.",
    ],
    tone: "keep",
    art: "Guardian Angel",
  },
  CtpWorldTicket: {
    badge: ["Choisissez un coin", "Pick a corner", "Chọn ô góc"],
    text: () => [
      `Passez par le Départ (recevez ${m(A.worldTicketSalary)}) et arrêtez-vous sur le coin de votre choix.`,
      `Pass Start (collect ${m(A.worldTicketSalary)}) and stop on any corner you like.`,
      `Di chuyển qua ô Bắt Đầu (thu ${m(A.worldTicketSalary)}) và dừng lại ở ô góc bàn cờ bạn muốn.`,
    ],
    tone: "travel",
    art: "Grand Tour",
  },
  CtpMonopolyContract: {
    badge: ["Par joueur", "Per player", "Mỗi người"],
    text: () => [
      `Choisissez l’un de vos pays : chaque joueur arrêté sur une ville de ce pays vous verse ${m(A.contractFee)}.`,
      `Pick one of your countries: everyone standing on a city of that country pays you ${m(A.contractFee)}.`,
      `Chọn 1 nhóm màu đất bạn sở hữu. Bất kỳ ai đang đứng trên ô thuộc nhóm đó phải trả ngay cho bạn ${m(A.contractFee)}.`,
    ],
    tone: "gain",
    art: "Contractor",
  },
  CtpStormRide: {
    badge: [
      `Dés ×${A.stormMultiplier}`,
      `Dice ×${A.stormMultiplier}`,
      `Xúc xắc ×${A.stormMultiplier}`,
    ],
    text: () => [
      `Lancez les dés et avancez de ${A.stormMultiplier} fois leur total. Passer le Départ ne rapporte rien.`,
      `Roll the dice and move ${A.stormMultiplier} times their total. Passing Start pays nothing.`,
      `Đổ xúc xắc lại ngay, di chuyển bằng số nút ×${A.stormMultiplier}. Nếu qua ô Bắt Đầu không nhận tiền.`,
    ],
    tone: "travel",
    art: "Tailwind",
  },
  CtpGetaway: {
    badge: ["Case opposée", "Opposite space", "Ô đối diện"],
    text: () => [
      "Sautez sur la case opposée du plateau, à mi-chemin, et résolvez-la.",
      "Jump to the space directly across the board, half a lap away, and resolve it.",
      "Lập tức nhảy tới ô đối diện chéo trên bàn cờ (cách bạn đúng nửa bàn cờ).",
    ],
    tone: "travel",
    art: "Detour",
  },
  CtpAllyRelief: {
    badge: ["Choisissez un joueur", "Pick a player", "Chọn người chơi"],
    text: () => [
      `Choisissez un joueur : vous allez tous deux au Départ et recevez chacun ${m(A.allyRelief)}.`,
      `Pick a player: you both move to Start and each collect ${m(A.allyRelief)}.`,
      `Chỉ định 1 người chơi. Cả hai cùng di chuyển đến ô Bắt Đầu, mỗi người nhận ${m(A.allyRelief)}.`,
    ],
    tone: "gain",
    art: "Grand Tour",
  },
  CtpGoldenChance: {
    badge: ["Choisissez 1 sur 2", "Pick 1 of 2", "Chọn 1 trong 2"],
    text: () => [
      "Piochez deux autres cartes Chance, jouez-en une et défaussez l’autre.",
      "Draw two more Chance cards, play one and discard the other.",
      "Rút thêm 2 lá Cơ Hội nữa: chọn dùng 1 lá, lá còn lại bỏ xuống xấp bài.",
    ],
    tone: "gain",
    art: "Roll Again",
  },
  CtpMaterialStorm: {
    badge: ["-1 maison", "-1 house", "Dỡ 1 nhà"],
    text: () => [
      `Un adversaire démolit un niveau de bâtiment sur une ville de votre choix ; la banque lui rembourse ${A.houseSaleRefundPercent} % de ce niveau.`,
      `An opponent tears down one building level on a city you pick; the bank refunds them ${A.houseSaleRefundPercent}% of that level.`,
      `Buộc 1 đối thủ dỡ bỏ 1 ngôi nhà trên khu đất bạn chọn (ngân hàng hoàn trả ${A.houseSaleRefundPercent}% giá xây dựng).`,
    ],
    tone: "cost",
    art: "Earthquake",
  },
  CtpForcedHouseSale: {
    badge: [
      `${A.houseSaleRefundPercent} % du prix`,
      `${A.houseSaleRefundPercent}% of cost`,
      `${A.houseSaleRefundPercent}% giá gốc`,
    ],
    text: () => [
      `Choisissez une ville adverse bâtie : son propriétaire revend un niveau à la banque pour ${A.houseSaleRefundPercent} % de son prix.`,
      `Pick an opponent's built city: its owner sells one level to the bank for ${A.houseSaleRefundPercent}% of its cost.`,
      `Chọn 1 đối thủ: ép họ bán ngay 1 ngôi nhà trên khu đất bạn chọn cho Ngân hàng với ${A.houseSaleRefundPercent}% giá gốc.`,
    ],
    tone: "cost",
    art: "Forced Sale",
  },
  CtpJackpot: {
    badge: [`+${m(A.jackpot)}`, `+${m(A.jackpot)}`, `+${m(A.jackpot)}`],
    text: () => [
      `Recevez ${m(A.jackpot)} de la banque, puis donnez ${m(A.jackpotCharity)} à l’adversaire le plus pauvre.`,
      `Collect ${m(A.jackpot)} from the bank, then give ${m(A.jackpotCharity)} to the poorest opponent.`,
      `Thu ${m(A.jackpot)} từ ngân hàng, nhưng phải trích chia cho người chơi nghèo nhất ${m(A.jackpotCharity)} làm từ thiện.`,
    ],
    tone: "gain",
    art: "Windfall",
  },
  CtpStartup: {
    badge: ["Lancez un dé", "Roll a die", "Đổ xúc xắc"],
    text: () => [
      `Investissez ${m(A.startupStake)}. Dé de ${A.startupWinFrom} à 6 : vous recevez ${m(A.startupReturn)}.`,
      `Invest ${m(A.startupStake)}. A die of ${A.startupWinFrom}-6 returns ${m(A.startupReturn)}.`,
      `Trả ${m(A.startupStake)} đầu tư. Đổ xúc xắc: 1-${A.startupWinFrom - 1} thất bại, mất trắng; ${A.startupWinFrom}-6 thành công, thu về ${m(A.startupReturn)}.`,
    ],
    tone: "cost",
    art: "Tailwind",
  },
  CtpPropertyTax: {
    badge: ["Par bâtiment", "Per building", "Theo số nhà"],
    text: () => [
      `Payez ${m(A.taxPerHouse)} par maison et ${m(A.taxPerHotel)} par hôtel.`,
      `Pay ${m(A.taxPerHouse)} per house and ${m(A.taxPerHotel)} per hotel you own.`,
      `Trả ${m(A.taxPerHouse)} cho mỗi ngôi nhà, ${m(A.taxPerHotel)} cho mỗi khách sạn bạn đang sở hữu.`,
    ],
    tone: "cost",
    art: "Audit",
  },
  CtpDisasterFund: {
    badge: ["Pour le plus pauvre", "For the poorest", "Cho người nghèo nhất"],
    text: () => [
      `Chaque joueur verse ${m(A.disasterDonation)} au joueur au patrimoine le plus faible.`,
      `Every player donates ${m(A.disasterDonation)} to the player with the lowest net worth.`,
      `Mỗi người chơi quyên góp ${m(A.disasterDonation)}. Người chơi có tổng tài sản ít nhất được nhận toàn bộ số tiền này.`,
    ],
    tone: "cost",
    art: "Charity",
  },
  CtpDividend: {
    badge: [`+${m(A.dividend)}`, `+${m(A.dividend)}`, `+${m(A.dividend)}`],
    text: () => [
      `Recevez ${m(A.dividend)} de la banque ; chaque autre joueur reçoit ${m(A.dividendOthers)}.`,
      `Collect ${m(A.dividend)} from the bank; every other player collects ${m(A.dividendOthers)}.`,
      `Bạn nhận ${m(A.dividend)} từ ngân hàng. Mỗi người chơi khác cũng được nhận ${m(A.dividendOthers)}.`,
    ],
    tone: "gain",
    art: "Windfall",
  },
  CtpTaxRaid: {
    badge: [
      `${A.taxRaidPercent} % de l’argent`,
      `${A.taxRaidPercent}% of cash`,
      `${A.taxRaidPercent}% tiền mặt`,
    ],
    text: () => [
      `Payez ${A.taxRaidPercent} % de votre argent à la banque.`,
      `Pay ${A.taxRaidPercent}% of your cash to the bank.`,
      `Nộp phạt ${A.taxRaidPercent}% tổng số tiền mặt hiện có của bạn vào ngân hàng.`,
    ],
    tone: "cost",
    art: "Audit",
  },
  CtpSlushFund: {
    badge: [
      `+${m(A.slushFound - A.slushTax)}`,
      `+${m(A.slushFound - A.slushTax)}`,
      `+${m(A.slushFound - A.slushTax)}`,
    ],
    text: () => [
      `Vous trouvez ${m(A.slushFound)} cachés et payez ${m(A.slushTax)} d’impôt.`,
      `You find ${m(A.slushFound)} hidden away and pay ${m(A.slushTax)} in tax.`,
      `Bất ngờ tìm thấy ${m(A.slushFound)} giấu kín, nộp ${m(A.slushTax)} thuế quỹ. Nhận ròng ${m(A.slushFound - A.slushTax)}.`,
    ],
    tone: "gain",
    art: "Windfall",
  },
  CtpScandal: {
    badge: ["Par joueur", "Per player", "Mỗi người"],
    text: () => [
      `Une rumeur touche votre entreprise : versez ${m(A.scandalPerPlayer)} à chaque autre joueur.`,
      `A bad rumour hits your business: pay every other player ${m(A.scandalPerPlayer)} in compensation.`,
      `Doanh nghiệp dính tin đồn xấu. Phải trả cho mỗi người chơi khác ${m(A.scandalPerPlayer)} tiền bồi thường.`,
    ],
    tone: "cost",
    art: "Parking Fine",
  },
  CtpFarmRescue: {
    badge: ["Prochain loyer offert", "Next rent free", "Miễn thuê lần tới"],
    text: () => [
      `Payez ${m(A.farmRescue)}. La prochaine case où vous vous arrêtez ne vous coûte aucun loyer.`,
      `Pay ${m(A.farmRescue)}. The next space you stop on charges you no rent.`,
      `Đóng góp ${m(A.farmRescue)} giải cứu nông sản. Đổi lại bạn được MIỄN PHÍ tiền thuê ở ô tiếp theo bạn dừng chân.`,
    ],
    tone: "cost",
    art: "Coupon",
  },
  CtpStartupPartner: {
    badge: [
      `+${m(A.partnerGrant)} chacun`,
      `+${m(A.partnerGrant)} each`,
      `+${m(A.partnerGrant)} mỗi người`,
    ],
    text: () => [
      `Vous et le joueur qui joue juste avant vous recevez chacun ${m(A.partnerGrant)}.`,
      `You and the player who plays just before you each collect ${m(A.partnerGrant)}.`,
      `Bạn và người chơi ngồi bên phải (người đi ngay trước bạn) cùng nhận ${m(A.partnerGrant)} từ quỹ hợp tác kinh doanh.`,
    ],
    tone: "gain",
    art: "Patron",
  },
  CtpAppeal: {
    badge: ["À garder", "Keep", "Giữ thẻ này"],
    text: () => [
      "Gardez cette carte : elle vous libère gratuitement de l’Île.",
      "Keep this card: it frees you from the Island at no cost.",
      "Giữ thẻ này: dùng để rời Đảo miễn phí khi bị kẹt.",
    ],
    tone: "keep",
    art: "Escape",
  },
  CtpWedding: {
    badge: ["Cadeaux", "Gifts", "Mừng tiệc"],
    text: () => [
      `Payez ${m(A.weddingFee)} de fête à la banque ; chaque autre joueur vous offre ${m(A.weddingGift)}.`,
      `Pay the bank ${m(A.weddingFee)} for the party; every other player gives you ${m(A.weddingGift)}.`,
      `Trả Ngân hàng ${m(A.weddingFee)} phí tiệc, nhưng mỗi người chơi khác mừng bạn ${m(A.weddingGift)}.`,
    ],
    tone: "gain",
    art: "Birthday",
  },
  CtpCommunity: {
    badge: ["Des plus riches", "From the richer", "Từ người giàu hơn"],
    text: () => [
      `Recevez ${m(A.communityFromRicher)} de chaque joueur plus riche que vous.`,
      `Collect ${m(A.communityFromRicher)} from every player with a higher net worth than yours.`,
      `Thu ${m(A.communityFromRicher)} từ mỗi người chơi có tài sản nhiều hơn bạn (nếu bạn giàu nhất, không được thu).`,
    ],
    tone: "gain",
    art: "Charity",
  },
  CtpCrisis: {
    badge: ["Tous paient", "Everyone pays", "Tất cả nộp"],
    text: () => [
      `Tous les joueurs, vous compris, versent ${m(A.crisisLevy)} à la banque.`,
      `Every player, you included, pays ${m(A.crisisLevy)} to the bank.`,
      `Tất cả người chơi (kể cả bạn) phải nộp ${m(A.crisisLevy)} vào Ngân hàng để chống lạm phát.`,
    ],
    tone: "cost",
    art: "Parking Fine",
  },
  CtpLottery: {
    badge: ["Rejouez", "Roll again", "Đi thêm lượt"],
    text: () => [
      `Recevez ${m(A.lottery)} de la banque et relancez les dés tout de suite.`,
      `Collect ${m(A.lottery)} from the bank and roll again straight away.`,
      `Thu ${m(A.lottery)} từ Ngân hàng và được đổ xúc xắc đi thêm 1 lượt ngay lập tức.`,
    ],
    tone: "gain",
    art: "Roll Again",
  },
  CtpInheritance: {
    badge: [
      `+${m(A.inheritance)}`,
      `+${m(A.inheritance)}`,
      `+${m(A.inheritance)}`,
    ],
    text: () => [
      `Recevez ${m(A.inheritance)}, puis versez ${m(A.inheritanceLegalFee)} de frais à chaque joueur retenu sur l’Île.`,
      `Collect ${m(A.inheritance)}, then pay ${m(A.inheritanceLegalFee)} in legal fees to everyone stuck on the Island.`,
      `Nhận ${m(A.inheritance)} thừa kế, nhưng nếu có người chơi nào đang kẹt ở Đảo, bạn phải trả mỗi người ${m(A.inheritanceLegalFee)} phí pháp lý.`,
    ],
    tone: "gain",
    art: "Windfall",
  },
  CtpHealthInsurance: {
    badge: [
      `+${m(A.healthCare)}`,
      `+${m(A.healthCare)}`,
      `+${m(A.healthCare)}`,
    ],
    text: () => [
      `Recevez ${m(A.healthCare)} de la banque, ou ${m(A.healthCareOnIsland)} si vous êtes sur l’Île.`,
      `Collect ${m(A.healthCare)} from the bank, or ${m(A.healthCareOnIsland)} if you are on the Island.`,
      `Nhận ${m(A.healthCare)} trợ cấp y tế từ Ngân hàng. Nếu bạn đang kẹt ở Đảo, được nhận ${m(A.healthCareOnIsland)}.`,
    ],
    tone: "gain",
    art: "Guardian Angel",
  },
  CtpRecession: {
    badge: ["Selon votre argent", "Depends on cash", "Tùy tiền mặt"],
    text: () => [
      `Plus de ${m(A.recessionThreshold)} : payez ${m(A.recessionLevy)}. Sinon recevez ${m(A.recessionAid)} de la banque.`,
      `Over ${m(A.recessionThreshold)} in cash: pay ${m(A.recessionLevy)}. Otherwise collect ${m(A.recessionAid)} from the bank.`,
      `Nếu tiền mặt > ${m(A.recessionThreshold)}: nộp ${m(A.recessionLevy)}. Nếu không: nhận trợ cấp ${m(A.recessionAid)} từ Ngân hàng.`,
    ],
    tone: "cost",
    art: "Audit",
  },
  CtpCraftFair: {
    badge: ["Par propriété", "Per property", "Theo số đất"],
    text: () => [
      `Recevez ${m(A.craftFairPerProperty)} de la banque pour chaque propriété que vous possédez.`,
      `Collect ${m(A.craftFairPerProperty)} from the bank for each property you own.`,
      `Thu ${m(A.craftFairPerProperty)} từ Ngân hàng cho mỗi khu đất bạn đang sở hữu.`,
    ],
    tone: "gain",
    art: "Windfall",
  },
  CtpBailout: {
    badge: ["À garder", "Keep", "Giữ thẻ này"],
    text: () => [
      `Gardez cette carte : si votre argent passe sous zéro, la banque vous prête ${m(A.bailoutLoan)} sans intérêt, remboursés au prochain passage au Départ.`,
      `Keep this card: when your cash falls below zero, the bank lends you ${m(A.bailoutLoan)} interest-free, repaid the next time you pass Start.`,
      `Giữ thẻ này: khi bạn sắp phá sản, Ngân hàng cho vay ${m(A.bailoutLoan)} không lãi suất (hoàn trả khi qua ô Bắt Đầu).`,
    ],
    tone: "keep",
    art: "Shield",
  },
  CtpEstate: {
    badge: ["30 % du prix", "30% of the price", "30% giá đất"],
    text: () => [
      "Choisissez une ville sans maison d’un autre joueur ou de la banque : elle vous revient pour 30 % du prix de son terrain.",
      "Pick an empty city owned by another player or the bank: it becomes yours for 30% of its land price.",
      "Chọn 1 ô đất chưa xây của người chơi khác (hoặc Ngân hàng) để nhận thừa kế với giá chỉ 30% giá đất.",
    ],
    tone: "gain",
    art: "Gift",
  },
};

const pick = ([fr, en, vi]: Text) => t(fr, en, vi);

export function describeCtpCard(card: CtpCard) {
  const entry = CARDS[card];
  const text = pick(entry.text());
  return {
    title: pick(CTP_CARD_NAMES[card]),
    badge: pick(entry.badge),
    text,
    short: text,
    tone: entry.tone,
  };
}

/** The game's own drawing that illustrates a Cờ Tỷ Phú card. */
export function ctpCardArt(card: CtpCard): PolytourChanceCard {
  return CARDS[card].art;
}
