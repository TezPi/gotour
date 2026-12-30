import { motion } from "motion/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CHANCE_AMOUNTS,
  getBoard,
  ruleEconomy,
  EXTRA_RULE_AMOUNTS as X,
} from "../../shared/board/index.js";
import type { BuildLevel } from "../../shared/board/types.js";
import {
  type Action,
  actionCost,
  arrivalSalary,
  bankLoanOffer,
  buildLoanOffer,
  buyoutPriceAt,
  type Career,
  careerOf,
  careerSkillStatus,
  cashRankedOpponent,
  championshipCost,
  earlyRepayCost,
  economyRule,
  getProperty,
  huiOf,
  isEscapeCard,
  legalActions,
  loanRatePercent,
  maxBuildLevel,
  netSaleRefund,
  nextChampionship,
  nextHuiBid,
  type PublicState,
  playgroundEstateCost,
  previewPropertyRent,
  propertyRent,
  rentCardPayment,
  type Seat,
  travelSalary,
  ventureShare,
} from "../../shared/engine/index.js";
import type { RandomnessStatus } from "../../shared/protocol/index.js";
import { useDirector } from "../director/director.js";
import { translate as t, useLocale } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import {
  levelName,
  money,
  PLAYER_COLORS,
  TILE_ICONS,
  tileColor,
  tileName,
  tilePrice,
} from "./board-display.js";
import {
  type BoardPickAction,
  boardPickActions,
  isBoardPick,
} from "./board-pick.js";
import CardArt from "./CardArt.js";
import { CareerCard, CareerGallery } from "./CareerCard.js";
import CityIllustration from "./CityIllustration.js";
import { CAREER_INFO } from "./careers-data.js";
import { cardName, describeChanceCard } from "./chance-display.js";
import Icon from "./Icon.js";
import { decisionRule } from "./PlaygroundActions.js";
import { PlaygroundCard } from "./PlaygroundCard.js";
import { PLAYGROUND_CARD_INFO } from "./playground-cards-data.js";
import RulePrint from "./RulePrint.js";
import "./DecisionPanel.css";

export type DecisionPanelProps = {
  state: PublicState;
  /** The seat this screen acts for now; null for someone watching. */
  seat: Seat | null;
  /** Names the deciding player when several people share this screen. */
  playerName?: string;
  act: (action: Action) => void;
  blocked: boolean;
  randomness: RandomnessStatus | null;
  selected: number | null;
  onSelect: (tile: number) => void;
  obscured?: boolean;
  picked: number | null;
  onPick: (tile: number) => void;
};
type ConstructionAction = Extract<Action, { type: "Buy" | "Build" }>;
type DestinationAction = Extract<Action, { tile: number }>;
const COPY = {
  roll: ["À vous de jouer !", "", "Your turn", ""],
  buy: ["Acheter cette ville", "", "Buy this city", ""],
  build: ["Construire", "", "Build", ""],
  buyout: ["Racheter cette ville", "", "Buy out this city", ""],
  sell: [
    "Une dette à régler",
    "Choisissez une propriété à vendre pour payer votre dette.",
    "Settle your debt",
    "Choose a property to sell and raise cash for your debt.",
  ],
  island: ["Quitter l’île", "", "Leave the Island", ""],
  travel: [
    "Choisissez votre destination",
    "Cliquez une case en surbrillance ou utilisez la liste.",
    "Choose a destination",
    "Click a highlighted space or use the list.",
  ],
  host: [
    "Championnat",
    "Cliquez l’une de vos villes en surbrillance ou utilisez la liste.",
    "Championship",
    "Click one of your highlighted cities or use the list.",
  ],
  "card-target": [
    "Choisir une ville",
    "Choisissez la ville qui recevra l’effet de votre carte.",
    "Choose a city",
    "Choose the city to receive your card’s effect.",
  ],
  offer: [
    "Une proposition",
    "Un joueur vous propose un accord. Acceptez ou refusez.",
    "An offer",
    "A player proposes a deal. Accept or decline it.",
  ],
  auction: [
    "Enchère",
    "Surenchérissez de 10 % ou retirez-vous.",
    "Auction",
    "Raise the bid by 10% or drop out.",
  ],
  career: [
    "Choisissez un métier",
    "Il vous accompagne toute la partie.",
    "Choose a career",
    "It stays with you for the whole match.",
  ],
  "loan-due": [
    "Échéance du prêt",
    "Vous ne pouvez pas tout rembourser. Refinancez pour deux tours, ou la banque saisit.",
    "Construction loan due",
    "You cannot repay it in full. Refinance for two more laps, or the bank forecloses.",
  ],
  "card-player": [
    "Choisir un joueur",
    "Choisissez le joueur visé par votre carte.",
    "Choose a player",
    "Choose the player your card applies to.",
  ],
  "card-choice": [
    "Choisir une carte",
    "Gardez une carte ; l’autre est défaussée.",
    "Choose a card",
    "Keep one card; the other is discarded.",
  ],
  "rent-card": [
    "Régler le loyer",
    "Utilisez une carte de protection ou payez le loyer.",
    "Pay rent",
    "Use a protection card or pay the rent.",
  ],
} as const;
/** What the chosen city will receive, for each card that asks for one. */
function cardTargetCopy(
  state: PublicState,
  card: Extract<
    NonNullable<PublicState["pending"]>,
    { kind: "card-target" }
  >["card"],
  seat: Seat,
): string {
  const opponent = (most: boolean) =>
    state.players.find(
      (player) => player.seat === cashRankedOpponent(state, seat, most),
    )?.name ?? t("un adversaire", "an opponent");
  switch (card) {
    case "Contractor":
      return t(
        "Choisissez votre ville qui recevra un niveau de construction offert.",
        "Choose one of your cities to receive a free building level.",
      );
    case "Patron":
      return t(
        `Choisissez votre ville qui gagnera un niveau, payé par ${opponent(true)}.`,
        `Choose your city to gain a level, paid for by ${opponent(true)}.`,
        `Chọn thành phố của bạn để lên một cấp, do ${opponent(true)} trả tiền.`,
      );
    case "Power Cut":
      return t(
        `Choisissez la ville adverse privée de loyer pendant ${CHANCE_AMOUNTS.powerCutLaps} tours de son propriétaire.`,
        `Choose the opponent’s city that earns no rent for its owner’s next ${CHANCE_AMOUNTS.powerCutLaps} laps.`,
        `Chọn thành phố của đối thủ không thu tiền thuê trong ${CHANCE_AMOUNTS.powerCutLaps} vòng tới của chủ.`,
      );
    case "Forced Sale":
      return t(
        "Choisissez la propriété adverse à vendre. Son propriétaire est remboursé ; un hôtel perd seulement un niveau.",
        "Choose the opponent’s property to sell. Its owner is refunded; a Hotel only loses one level.",
      );
    case "Shield":
      return t(
        "Choisissez la propriété que le bouclier protégera de la prochaine attaque.",
        "Choose the property the shield will guard against the next attack.",
      );
    case "Gift":
      return t(
        `Choisissez la ville que vous offrez à ${opponent(false)}.`,
        `Choose the city you give to ${opponent(false)}.`,
        `Chọn thành phố bạn tặng cho ${opponent(false)}.`,
      );
    case "Earthquake":
    case "Land Swap":
      return t(
        "Choisissez la ville adverse qui perdra un niveau de construction.",
        "Choose the opponent’s city that will lose a building level.",
      );
    default:
      // Cờ Tỷ Phú cards repeat their own rule while you pick.
      return describeChanceCard(card, state.config).text;
  }
}
/** What another player proposes, with its exact terms. */
function offerCopy(
  state: PublicState,
  pending: Extract<NonNullable<PublicState["pending"]>, { kind: "offer" }>,
): [string, string] {
  const who =
    state.players.find((player) => player.seat === pending.from)?.name ?? "";
  const offer = pending.offer;
  const place = "tile" in offer ? tileName(offer.tile, state.config) : "";
  const title = t(
    `Proposition de ${who}`,
    `Offer from ${who}`,
    `${who} đề nghị`,
  );
  switch (offer.type) {
    case "loan":
      return [
        title,
        t(
          `Prêtez ${money(X.p2pPrincipal)}. ${who} rembourse ${money(X.p2pRepay)} dans ${X.p2pLaps} tours, sinon ${place} vous revient.`,
          `Lend ${money(X.p2pPrincipal)}. ${who} repays ${money(X.p2pRepay)} within ${X.p2pLaps} laps, or ${place} becomes yours.`,
          `Cho ${who} vay ${money(X.p2pPrincipal)}. Sau ${X.p2pLaps} vòng họ trả ${money(X.p2pRepay)}, nếu không ${place} thuộc về bạn.`,
        ),
      ];
    case "venture":
      return [
        title,
        t(
          `Payez ${money(ventureShare(state, offer.tile))} pour la moitié de ${place} et touchez la moitié de ses loyers.`,
          `Pay ${money(ventureShare(state, offer.tile))} for half of ${place} and take half its rent.`,
          `Góp ${money(ventureShare(state, offer.tile))} để đồng sở hữu ${place}, nhận một nửa tiền thuê.`,
        ),
      ];
    case "lease":
      return [
        title,
        t(
          `Louez ${place} pour ${X.leaseRounds} manches : vous y construisez et gardez ${X.tenantRentPercent} % des loyers.`,
          `Lease ${place} for ${X.leaseRounds} rounds: build there and keep ${X.tenantRentPercent}% of its rent.`,
          `Thuê ${place} trong ${X.leaseRounds} vòng: bạn được xây nhà và hưởng ${X.tenantRentPercent}% tiền thuê.`,
        ),
      ];
    case "alliance":
      return [
        title,
        t(
          `Alliance : loyers à -${100 - X.allyRentPercent} % entre vous, +${X.allianceOutsiderPercent - 100} % pour les autres.`,
          `Alliance: rent between you is ${100 - X.allyRentPercent}% off, others pay ${X.allianceOutsiderPercent - 100}% more.`,
          `Liên minh: hai bên giảm ${100 - X.allyRentPercent}% tiền thuê cho nhau, người khác trả thêm ${X.allianceOutsiderPercent - 100}%.`,
        ),
      ];
  }
}
function huiCopy(
  state: PublicState,
  pending: Extract<NonNullable<PublicState["pending"]>, { kind: "hui" }>,
): [string, string] {
  const leader = state.players.find((p) => p.seat === pending.leader);
  const title = t(
    "Enchères de la tontine",
    "Savings circle auction",
    "Đấu lãi hốt hụi",
  );
  const standing = leader
    ? t(
        `${leader.name} propose ${money(pending.interest)}.`,
        `${leader.name} leads at ${money(pending.interest)}.`,
        `${leader.name} đang dẫn với mức lãi ${money(pending.interest)}.`,
      )
    : t(
        "La première offre est sans intérêt.",
        "Opening bid is interest-free.",
        "Mở đấu từ 0đ tiền lãi.",
      );
  const step = money(X.huiBidStep);
  const cap = money(X.huiMaxBid);
  const due = money(X.huiAfterCollection);
  return [
    title,
    standing +
      " " +
      t(
        `Pas de ${step}, plafond de ${cap}. Le gagnant versera ${due} par tour.`,
        `Raise by ${step} up to ${cap}. The winner contributes ${due} per lap.`,
        `Mỗi lần tăng ${step}, tối đa ${cap}. Sau khi hốt, đóng ${due} mỗi vòng.`,
      ),
  ];
}

function decisionCopy(kind: keyof typeof COPY): readonly [string, string] {
  const [frTitle, frDescription, enTitle, enDescription] = COPY[kind];
  return [t(frTitle, enTitle), t(frDescription, enDescription)];
}
/**
 * A forced sale whose debt is already covered: the seller carries on by
 * choice, so they decide when the phase ends.
 */
function settledSale(state: PublicState): boolean {
  const pending = state.pending;
  return (
    state.config.sellBeyondDebt === true &&
    pending?.kind === "sell" &&
    (state.players.find((player) => player.seat === pending.seat)?.cash ?? 0) >=
      0
  );
}
function actionKey(action: Action): string {
  if (action.type === "UseCareerSkill")
    return `UseCareerSkill:${action.tile ?? ""}:${action.target ?? ""}:${action.delta ?? ""}`;
  if (action.type === "PlaygroundEstate")
    return `PlaygroundEstate:${action.kind}:${action.tile}`;
  return `${action.type}:${"level" in action ? action.level : "tile" in action ? (action.tile ?? "none") : "card" in action ? action.card : "seat" in action ? action.seat : "index" in action ? action.index : "career" in action ? action.career : "cover" in action ? action.cover : "country" in action ? action.country : "offer" in action ? `${action.to}:${JSON.stringify(action.offer)}` : ""}${"loan" in action && action.loan ? ":loan" : ""}`;
}
/** The construction loan a Build action takes, or 0. */
function loanFor(action: Action, state: PublicState): number {
  const pending = state.pending;
  return action.type === "Build" && action.loan && pending?.kind === "build"
    ? buildLoanOffer(
        state,
        pending.seat,
        pending.tile,
        actionCost(state, action),
      )
    : 0;
}
function actionLabel(action: Action, state: PublicState): string {
  switch (action.type) {
    case "Buy":
    case "Build": {
      const loan = loanFor(action, state);
      return loan > 0
        ? t(
            `${levelName(action.level)} · ${money(actionCost(state, action))} dont ${money(loan)} prêtés`,
            `${levelName(action.level)} · ${money(actionCost(state, action))} with ${money(loan)} borrowed`,
            `${levelName(action.level)} · ${money(actionCost(state, action))}, vay ${money(loan)}`,
          )
        : `${levelName(action.level)} · ${money(actionCost(state, action))}`;
    }
    case "BuyBond":
      return t(
        `Acheter une obligation · ${money(X.bond)}`,
        `Buy a bond · ${money(X.bond)}`,
        `Mua trái phiếu · ${money(X.bond)}`,
      );
    case "SellBond":
      return t(
        `Revendre une obligation · ${money(X.bond)}`,
        `Sell a bond · ${money(X.bond)}`,
        `Bán trái phiếu · ${money(X.bond)}`,
      );
    case "Deposit":
      return t(
        `Dépôt à terme · ${money(X.deposit)}`,
        `Fixed deposit · ${money(X.deposit)}`,
        `Gửi tiết kiệm · ${money(X.deposit)}`,
      );
    case "Withdraw":
      return t(
        "Retirer le dépôt (-15 %)",
        "Withdraw the deposit (-15%)",
        "Rút tiết kiệm trước hạn (-15%)",
      );
    case "Venture":
      return t(
        `Capital-risque · ${money(X.ventureStake)}`,
        `Venture roll · ${money(X.ventureStake)}`,
        `Quỹ mạo hiểm · ${money(X.ventureStake)}`,
      );
    case "BuyCover":
      return action.cover === "disaster"
        ? t("Assurance catastrophe", "Disaster cover", "Bảo hiểm thiên tai")
        : t("Assurance défaut", "Default cover", "Bảo hiểm vỡ nợ");
    case "CommunityService":
      return t(
        `Travaux d’intérêt général · ${money(X.communityService)}`,
        `Community service · ${money(X.communityService)}`,
        `Lao động công ích · ${money(X.communityService)}`,
      );
    case "Chapter11":
      return t(
        "Protection de faillite",
        "Bankruptcy protection",
        "Bảo hộ phá sản",
      );
    case "BuildMall":
      return t("Centre commercial", "Shopping mall", "Trung tâm thương mại");
    case "Reclassify":
      return t(
        `Reclasser · pays ${action.country}`,
        `Rezone · set ${action.country}`,
        `Đổi sang nhóm ${action.country}`,
      );
    case "Propose": {
      const who =
        state.players.find((player) => player.seat === action.to)?.name ?? "";
      const place =
        "tile" in action.offer ? tileName(action.offer.tile, state.config) : "";
      switch (action.offer.type) {
        case "loan":
          return t(
            `Emprunter ${money(X.p2pPrincipal)} à ${who}`,
            `Borrow ${money(X.p2pPrincipal)} from ${who}`,
            `Vay ${who} ${money(X.p2pPrincipal)} (thế chấp ${place})`,
          );
        case "venture":
          return t(
            `Copropriété de ${place} avec ${who}`,
            `Joint venture on ${place} with ${who}`,
            `Hùn vốn ${place} với ${who}`,
          );
        case "lease":
          return t(
            `Louer ${place} à ${who}`,
            `Lease ${place} to ${who}`,
            `Cho ${who} thuê ${place}`,
          );
        case "alliance":
          return t(
            `Alliance avec ${who}`,
            `Alliance with ${who}`,
            `Liên minh với ${who}`,
          );
      }
      return "";
    }
    case "AcceptOffer":
      return t("Accepter", "Accept", "Chấp nhận");
    case "Bid":
      if (state.pending?.kind === "hui") {
        const bid = money(nextHuiBid(state.pending));
        return state.pending.leader === null
          ? t("Ouvrir sans intérêt", "Bid without interest", "Hốt hụi · Lãi 0đ")
          : t(`Proposer ${bid}`, `Bid ${bid} interest`, `Đấu lãi · ${bid}`);
      }
      return state.pending?.kind === "auction"
        ? t(
            `Enchérir · ${money(actionCost(state, action))}`,
            `Bid · ${money(actionCost(state, action))}`,
            `Trả giá · ${money(actionCost(state, action))}`,
          )
        : t("Enchérir", "Bid", "Trả giá");
    case "AuctionProperty":
      return t(
        `Mettre ${tileName(action.tile, state.config)} aux enchères`,
        `Auction ${tileName(action.tile, state.config)}`,
        `Đấu giá ${tileName(action.tile, state.config)}`,
      );
    case "ChooseCareer": {
      const info = CAREER_INFO[action.career];
      return `${t(...info.name)} · ${t(...info.tagline)}`;
    }
    case "UseCareerSkill": {
      const actor = state.pending?.seat ?? state.activeSeat;
      const career = careerOf(state, actor);
      const skillName = career
        ? t(...CAREER_INFO[career].skillName)
        : t("Compétence", "Career skill", "Kỹ năng nghề");
      const place =
        action.tile !== undefined ? tileName(action.tile, state.config) : null;
      const who =
        action.target !== undefined
          ? (state.players.find((player) => player.seat === action.target)
              ?.name ?? `#${action.target + 1}`)
          : null;
      if (career === "logistics" && action.delta !== undefined)
        return t(
          `Dés ${action.delta > 0 ? `+${action.delta}` : action.delta} au prochain lancer`,
          `Dice ${action.delta > 0 ? `+${action.delta}` : action.delta} on next roll`,
          `Xúc xắc ${action.delta > 0 ? `+${action.delta}` : action.delta} lượt đổ tới`,
        );
      if (career === "banker" && action.delta !== undefined)
        return action.delta > 0
          ? t(
              "Cycle +1 (hausse) & -10 % rachat",
              "Shift cycle +1 (boom) & -10% buyout",
              "Tăng 1 bậc chu kỳ & giảm 10% mua nợ xấu",
            )
          : t(
              "Cycle -1 (baisse) & -10 % rachat",
              "Shift cycle -1 (cool) & -10% buyout",
              "Hạ 1 bậc chu kỳ & giảm 10% mua nợ xấu",
            );
      if (career === "appraiser" && place && action.delta !== undefined)
        return action.delta > 0
          ? t(
              `Réévaluer ${place} +20 %`,
              `Revalue ${place} +20%`,
              `Tăng định giá ${place} +20%`,
            )
          : t(
              `Réévaluer ${place} -20 %`,
              `Revalue ${place} -20%`,
              `Giảm định giá ${place} -20%`,
            );
      if (career === "broker" && place === null)
        return t(
          "Acompte gratuit (-15 % prochain achat)",
          "Free deposit (-15% next land buy)",
          "Đặt cọc lướt sóng (-15% lần mua đất tới)",
        );
      if (place) return `${skillName} · ${place}`;
      if (who) return `${skillName} · ${who}`;
      return skillName;
    }
    case "Refinance":
      return state.pending?.kind === "loan-due"
        ? t(
            `Refinancer · payer les intérêts ${money(state.pending.interest)}`,
            `Refinance · pay the interest ${money(state.pending.interest)}`,
            `Đảo nợ · trả lãi ${money(state.pending.interest)}`,
          )
        : t("Refinancer", "Refinance", "Đảo nợ");
    case "TakeBankLoan": {
      const borrower = state.pending?.seat ?? state.activeSeat;
      const amount = bankLoanOffer(state, borrower, action.tile);
      const rate = loanRatePercent(state, borrower);
      return action.tile === null
        ? t(
            `Prêt bancaire sans garantie · +${money(amount)} (${rate} %/tour)`,
            `Unsecured bank loan · +${money(amount)} (${rate}%/lap)`,
            `Vay tín chấp ngân hàng · +${money(amount)} (${rate}%/vòng)`,
          )
        : t(
            `Prêt bancaire (${tileName(action.tile, state.config)}) · +${money(amount)} (${rate} %/tour)`,
            `Bank loan (${tileName(action.tile, state.config)}) · +${money(amount)} (${rate}%/lap)`,
            `Vay ngân hàng (thế chấp ${tileName(action.tile, state.config)}) · +${money(amount)} (${rate}%/vòng)`,
          );
    }
    case "RepayLoan": {
      const borrower = state.pending?.seat ?? state.activeSeat;
      const loan = state.players.find(
        (player) => player.seat === borrower,
      )?.buildLoan;
      const due = loan ? earlyRepayCost(loan) : 0;
      return t(
        `Rembourser le prêt · ${money(due)}`,
        `Repay bank loan early · ${money(due)}`,
        `Trả nợ ngân hàng sớm · ${money(due)}`,
      );
    }
    case "PlaygroundEstate": {
      const actor = state.pending?.seat ?? state.activeSeat;
      const cost = playgroundEstateCost(state, actor, action.kind);
      const place = tileName(action.tile, state.config);
      if (action.kind === "homestay")
        return t(
          `Homestay · ${place} (${money(cost)})`,
          `Homestay · ${place} (${money(cost)})`,
          `Mở Homestay · ${place} (${money(cost)})`,
        );
      if (action.kind === "heritage")
        return t(
          `Quartier historique · ${place} (${money(cost)})`,
          `Heritage zone · ${place} (${money(cost)})`,
          `Bảo tồn Phố Cổ · ${place} (${money(cost)})`,
        );
      if (action.kind === "compound")
        return t(
          `Compound · ${place} (${money(cost)})`,
          `Compound estate · ${place} (${money(cost)})`,
          `Khu Compound · ${place} (${money(cost)})`,
        );
      return cost > 0
        ? t(
            `Lên thổ cư · ${place} (${money(cost)})`,
            `Zone residential · ${place} (${money(cost)})`,
            `Lên thổ cư · ${place} (${money(cost)})`,
          )
        : t(
            `Lên thổ cư · ${place} (gratuit)`,
            `Zone residential · ${place} (free)`,
            `Lên thổ cư · ${place} (miễn phí)`,
          );
    }
    case "TakeHotLoan":
      return t(
        "Prêt express (+100k)",
        "Hot cash loan (+100k)",
        "Vay vốn nóng (+100k)",
      );
    case "DrawPlaygroundCard":
      return t(
        "Tirer une carte Terrain",
        "Draw Playground card",
        "Rút thẻ Sân Chơi",
      );
    case "Roll":
      return t("Lancer les dés", "Roll the dice");
    case "RequestPause":
      return t("Demander une pause", "Request pause");
    case "VotePause":
      return action.accept
        ? t("Accepter la pause", "Accept pause")
        : t("Refuser la pause", "Decline pause");
    case "ResumeGame":
      return t("Reprendre la partie", "Resume game");
    case "PayIsland":
      return t(
        `Payer la traversée · ${money(actionCost(state, action))}`,
        `Pay the fare · ${money(actionCost(state, action))}`,
        `Trả phí rời Đảo · ${money(actionCost(state, action))}`,
      );
    case "UseEscapeCard":
      return t("Utiliser la carte d’évasion", "Use the escape card");
    case "Buyout":
      return t(
        `Racheter · ${money(actionCost(state, action))}`,
        `Buy out · ${money(actionCost(state, action))}`,
        `Mua lại · ${money(actionCost(state, action))}`,
      );
    case "Travel":
      return t("Voyager ici", "Travel here");
    case "ChooseHost": {
      const cost = actionCost(state, action);
      return state.championshipHost?.tile === action.tile
        ? t("Renouveler le championnat", "Renew the championship")
        : cost > 0
          ? t(
              `Organiser le championnat · ${money(cost)}`,
              `Host the championship · ${money(cost)}`,
              `Đăng cai giải vô địch · ${money(cost)}`,
            )
          : t("Organiser le championnat", "Host the championship");
    }
    case "ChooseTarget":
      if (state.pending?.kind === "card-target") {
        const pending = state.pending;
        if (pending.card === "Land Swap" && pending.sourceTile !== undefined)
          return t(
            `Échanger ${tileName(pending.sourceTile, state.config)} contre ${tileName(action.tile, state.config)}`,
            `Swap ${tileName(pending.sourceTile, state.config)} for ${tileName(action.tile, state.config)}`,
            `Đổi ${tileName(pending.sourceTile, state.config)} lấy ${tileName(action.tile, state.config)}`,
          );
        const city = tileName(action.tile, state.config);
        if (pending.card === "Forced Sale")
          return t(
            `Forcer la vente de ${city}`,
            `Force the sale of ${city}`,
            `Buộc bán ${city}`,
          );
        if (pending.card === "Shield")
          return t(`Protéger ${city}`, `Protect ${city}`, `Bảo vệ ${city}`);
        if (pending.card === "Gift")
          return t(`Offrir ${city}`, `Give ${city}`, `Tặng ${city}`);
        if (pending.card === "Contractor" || pending.card === "Patron")
          return t(
            `Offrir un niveau à ${tileName(action.tile, state.config)}`,
            `Add a level to ${tileName(action.tile, state.config)}`,
            `Thêm một cấp cho ${tileName(action.tile, state.config)}`,
          );
        if (pending.card === "Earthquake")
          return t(
            `Retirer un niveau à ${tileName(action.tile, state.config)}`,
            `Remove a level from ${tileName(action.tile, state.config)}`,
            `Dỡ một cấp ở ${tileName(action.tile, state.config)}`,
          );
        if (pending.card === "Power Cut")
          return t(
            `Couper le courant à ${tileName(action.tile, state.config)}`,
            `Cut the power in ${tileName(action.tile, state.config)}`,
            `Cắt điện ${tileName(action.tile, state.config)}`,
          );
      }
      return t("Choisir cette ville", "Choose this city");
    case "Sell":
      return t("Vendre cette propriété", "Sell this property");
    case "UseRentCard":
      return cardName(action.card);
    case "ChoosePlayer":
      return (
        state.players.find((player) => player.seat === action.seat)?.name ??
        t("Joueur", "Player")
      );
    case "ChooseCard": {
      const card =
        state.pending?.kind === "card-choice"
          ? state.pending.cards[action.index]
          : undefined;
      return card ? cardName(card) : t("Carte", "Card");
    }
    case "Decline":
      if (state.pending?.kind === "hui") return t("Passer", "Pass", "Bỏ lượt");
      return state.pending?.kind === "sell"
        ? settledSale(state)
          ? t("Terminer les ventes", "Finish selling")
          : t("Déclarer faillite", "Declare bankruptcy")
        : state.pending?.kind === "loan-due"
          ? state.pending.tile === null
            ? t(
                "Défaut · prélever sur vos biens",
                "Default · settle from assets",
                "Vỡ nợ · trừ vào tài sản",
              )
            : t("Laisser la banque saisir", "Let the bank foreclose")
          : state.pending?.kind === "rent-card"
            ? t(
                `Payer le loyer · ${money(rentCardPayment(state.pending.amount, null))}`,
                `Pay rent · ${money(rentCardPayment(state.pending.amount, null))}`,
                `Trả tiền thuê · ${money(rentCardPayment(state.pending.amount, null))}`,
              )
            : t("Passer", "Pass");
  }
}
function pickConfirmLabel(action: BoardPickAction, state: PublicState): string {
  switch (action.type) {
    case "Travel":
      return t(
        `Voyager à ${tileName(action.tile, state.config)} · ${money(actionCost(state, action))}`,
        `Travel to ${tileName(action.tile, state.config)} · ${money(actionCost(state, action))}`,
        `Du lịch tới ${tileName(action.tile, state.config)} · ${money(actionCost(state, action))}`,
      );
    case "ChooseHost": {
      const fee = championshipCost(state, action.tile);
      const verb =
        state.championshipHost?.tile === action.tile
          ? t("Renouveler le championnat", "Renew the Championship")
          : t("Organiser le championnat", "Host the Championship");
      return `${verb} · ${fee > 0 ? money(fee) : t("gratuit", "free")}`;
    }
    case "ChooseTarget":
      return actionLabel(action, state);
  }
}
/** One line describing what the clicked space means for this decision. */
function pickDetail(action: BoardPickAction, state: PublicState): string {
  const tile = action.tile;
  const property = getProperty(state, tile);
  const owner =
    property?.owner != null
      ? state.players.find((player) => player.seat === property.owner)
      : undefined;
  const resort = getBoard(state.config)[tile].kind === "resort";
  if (action.type === "ChooseHost") {
    const championship = nextChampionship(state, tile);
    const multiplier = championship.multiplier;
    const hosted = propertyRent(
      { ...state, championshipHost: championship },
      tile,
    );
    return t(
      `Loyer ${money(propertyRent(state, tile))} → ${money(hosted)} · ×${multiplier}`,
      `Rent ${money(propertyRent(state, tile))} → ${money(hosted)} · ×${multiplier}`,
      `Tiền thuê ${money(propertyRent(state, tile))} → ${money(hosted)} · ×${multiplier}`,
    );
  }
  if (action.type === "ChooseTarget")
    return owner
      ? `${owner.name} · ${levelName(property?.level ?? 0)}`
      : levelName(property?.level ?? 0);
  if (getBoard(state.config)[tile].kind === "start")
    // Arriving on Start is a landing, so it collects the landing rate.
    return t(
      `Salaire de ${money(arrivalSalary(state.config))} à l’arrivée`,
      `Collect ${money(arrivalSalary(state.config))} on arrival`,
      `Nhận ${money(arrivalSalary(state.config))} khi tới nơi`,
    );
  if (owner)
    return resort
      ? t(
          `Votre plage · loyer ${money(propertyRent(state, tile))}`,
          `Your beach · rent ${money(propertyRent(state, tile))}`,
          `Bãi biển của bạn · tiền thuê ${money(propertyRent(state, tile))}`,
        )
      : t(
          `Votre ville · ${levelName(property?.level ?? 0)} · construire`,
          `Your city · ${levelName(property?.level ?? 0)} · build`,
          `Thành phố của bạn · ${levelName(property?.level ?? 0)} · xây`,
        );
  return resort
    ? t(
        `Plage libre · ${money(tilePrice(tile, state) ?? 0)}`,
        `Unowned beach · ${money(tilePrice(tile, state) ?? 0)}`,
        `Bãi biển chưa có chủ · ${money(tilePrice(tile, state) ?? 0)}`,
      )
    : t(
        `Ville libre · terrain ${money(tilePrice(tile, state) ?? 0)}`,
        `Unowned city · land ${money(tilePrice(tile, state) ?? 0)}`,
        `Thành phố chưa có chủ · đất ${money(tilePrice(tile, state) ?? 0)}`,
      );
}
function confirmLabel(action: Action, state: PublicState, seat: Seat): string {
  switch (action.type) {
    case "Buy":
      return t(
        `Acheter · ${money(actionCost(state, action))}`,
        `Buy · ${money(actionCost(state, action))}`,
        `Mua · ${money(actionCost(state, action))}`,
      );
    case "Build":
      return t(
        `Construire · ${money(actionCost(state, action))}`,
        `Build · ${money(actionCost(state, action))}`,
        `Xây · ${money(actionCost(state, action))}`,
      );
    case "Buyout":
      return t(
        `Confirmer le rachat · ${money(actionCost(state, action))}`,
        `Confirm buyout · ${money(actionCost(state, action))}`,
        `Xác nhận mua lại · ${money(actionCost(state, action))}`,
      );
    case "Sell":
      return t(
        `Vendre · ${money(netSaleRefund(state, seat, action.tile))}`,
        `Sell · ${money(netSaleRefund(state, seat, action.tile))}`,
        `Bán · ${money(netSaleRefund(state, seat, action.tile))}`,
      );
    case "Travel":
      return t(
        `Voyager ici · ${money(actionCost(state, action))}`,
        `Travel here · ${money(actionCost(state, action))}`,
        `Du lịch tới đây · ${money(actionCost(state, action))}`,
      );
    case "Decline":
      return settledSale(state)
        ? t("Terminer les ventes", "Finish selling")
        : t("Confirmer la faillite", "Confirm bankruptcy");
    default:
      return actionLabel(action, state);
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Enter and Space on a focused button work that button. Without this, tabbing to
 * Minimize or to a locked hotel and pressing Enter bought the city instead. The
 * choice already made still confirms, and a toolbar button left focused by a
 * mouse click does not take the shortcut away.
 */
function worksItself(control: Element | null): boolean {
  if (!control) return false;
  return control.closest(".decision-popup")
    ? !control.matches('[aria-pressed="true"], [aria-selected="true"]')
    : control.matches(":focus-visible");
}

function hasExternalDialogOpen(): boolean {
  return Boolean(
    document.querySelector(
      ".start-order-dialog[open], .playground-dialog[open], .pause-dialog[open], .print-viewer[open]",
    ),
  );
}

export default function DecisionPanel({
  state,
  seat: viewer,
  playerName,
  act,
  blocked,
  randomness,
  selected,
  onSelect,
  obscured = false,
  picked,
  onPick,
}: DecisionPanelProps) {
  const { t } = useLocale();
  const { busy, reducedMotion, viewState } = useDirector();
  const [now, setNow] = useState(Date.now());
  const [selection, setSelection] = useState<{
    decision: string;
    action: string;
    pending: PublicState["pending"];
    tile: number | null;
  } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [rollSlot, setRollSlot] = useState(0);
  const [skillDialogOpen, setSkillDialogOpen] = useState(false);
  const [skillTargetIdx, setSkillTargetIdx] = useState(0);
  const skillDialogRef = useRef<HTMLDialogElement>(null);
  const [pgCardOpen, setPgCardOpen] = useState(false);
  const pgCardRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!skillDialogOpen) return;
    setSkillTargetIdx(0);
    const el = skillDialogRef.current;
    el?.showModal();
    return () => el?.close();
  }, [skillDialogOpen]);
  useEffect(() => {
    if (!pgCardOpen) return;
    const el = pgCardRef.current;
    el?.showModal();
    return () => el?.close();
  }, [pgCardOpen]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const obscuredRef = useRef(obscured);
  obscuredRef.current = obscured;
  const pending = state.pending;
  const decisionSeat = pending?.seat ?? state.activeSeat;
  // Previews take the deciding player's view for someone only watching.
  const seat = viewer ?? decisionSeat;
  const active = state.players.find((player) => player.seat === decisionSeat);
  const ownTurn =
    viewer !== null &&
    decisionSeat === viewer &&
    !active?.bankrupt &&
    state.status === "active";
  const named = (text: string) =>
    playerName ? `${playerName} · ${text}` : text;
  // The debt is covered and the sale stayed open: the panel stops pressing.
  const saleSettled = settledSale(state);
  const rngBusy = randomness !== null && randomness.status !== "resolved";
  const decisionKey = `${pending?.kind ?? "roll"}:${decisionSeat}:${pending?.deadline ?? 0}:${pending && "tile" in pending ? pending.tile : ""}`;
  const actions = ownTurn ? legalActions(state, seat) : [];
  const constructions = actions.filter(
    (action): action is ConstructionAction =>
      action.type === "Buy" || action.type === "Build",
  );
  const destinations = actions.filter(
    (action): action is DestinationAction =>
      "tile" in action &&
      action.tile !== null &&
      action.type !== "TakeBankLoan" &&
      action.type !== "PlaygroundEstate",
  );
  const bankLoanChoices = actions.filter(
    (action): action is Extract<Action, { type: "TakeBankLoan" }> =>
      action.type === "TakeBankLoan",
  );
  const rescueLoan =
    bankLoanChoices.find((action) => action.tile === null) ??
    bankLoanChoices.find((action) => action.tile === selected) ??
    [...bankLoanChoices].sort(
      (a, b) =>
        bankLoanOffer(state, seat, b.tile) -
          bankLoanOffer(state, seat, a.tile) || (a.tile ?? -1) - (b.tile ?? -1),
    )[0];
  const freeRoll = actions.find((action) => action.type === "Roll");
  const islandChoices: readonly Action[] = [
    { type: "Roll" },
    { type: "PayIsland" },
    { type: "UseEscapeCard" },
  ];
  const boardPick = ownTurn && isBoardPick(state);
  const pickActions = boardPick ? boardPickActions(state, seat) : [];
  const pickedAction = pickActions.find((action) => action.tile === picked);
  const destinationChoice =
    destinations.find((action) => action.tile === selected) ??
    (pending?.kind === "sell" ? undefined : destinations[0]);
  const choices = constructions.length
    ? constructions
    : destinations.length
      ? destinations
      : actions.filter((action) => action.type !== "Decline");
  const fallbackChoice =
    pending?.kind === "travel" && freeRoll
      ? freeRoll
      : (destinationChoice ?? choices[0]);
  const selectedAction =
    pending?.kind === "sell"
      ? selection?.pending === pending &&
        selection.action === "Decline:" &&
        selection.tile === selected
        ? actions.find((action) => action.type === "Decline")
        : destinationChoice
      : selection?.decision === decisionKey
        ? (actions.find((action) => actionKey(action) === selection.action) ??
          fallbackChoice)
        : fallbackChoice;
  const rule = decisionRule(pending, selectedAction);
  const cardLayout =
    rule !== null &&
    pending?.kind !== "build" &&
    pending?.kind !== "island" &&
    pending?.kind !== "career";
  const decline = actions.find((action) => action.type === "Decline");
  const decisionTile =
    pending && "tile" in pending && pending.tile !== null
      ? pending.tile
      : selectedAction &&
          "tile" in selectedAction &&
          selectedAction.tile !== null
        ? selectedAction.tile
        : undefined;
  const property =
    decisionTile !== undefined ? getProperty(state, decisionTile) : undefined;
  const resort =
    decisionTile !== undefined &&
    getBoard(state.config)[decisionTile].kind === "resort";
  const owner =
    property?.owner != null
      ? state.players.find((player) => player.seat === property.owner)
      : undefined;
  const construction = pending?.kind === "buy" || pending?.kind === "build";
  const selectedLevel =
    selectedAction && "level" in selectedAction
      ? selectedAction.level
      : (property?.level ?? 0);
  const hosting = selectedAction?.type === "ChooseHost";
  const rent =
    decisionTile === undefined
      ? null
      : construction || selectedAction?.type === "Buyout"
        ? previewPropertyRent(state, decisionTile, seat, selectedLevel)
        : hosting
          ? propertyRent(
              {
                ...state,
                championshipHost: nextChampionship(state, decisionTile),
              },
              decisionTile,
            )
          : propertyRent(state, decisionTile);
  const cost = selectedAction
    ? pending?.kind === "rent-card"
      ? rentCardPayment(
          pending.amount,
          selectedAction.type === "UseRentCard" ? selectedAction.card : null,
        )
      : actionCost(state, selectedAction)
    : 0;
  const refund =
    selectedAction?.type === "Sell"
      ? netSaleRefund(state, seat, selectedAction.tile)
      : null;
  // A flight past Start collects the salary on the way.
  const salary =
    selectedAction?.type === "Travel"
      ? travelSalary(state, seat, selectedAction.tile)
      : 0;
  const projectedCash =
    active &&
    selectedAction &&
    ([
      "Buy",
      "Build",
      "Buyout",
      "PayIsland",
      "Travel",
      "Sell",
      "ChooseHost",
    ].includes(selectedAction.type) ||
      pending?.kind === "rent-card")
      ? active.cash + (refund ?? salary - cost)
      : null;
  // Every level up to the hotel is shown; the ones this player cannot take
  // now stay visible but locked, so the hotel reads as "not yet".
  const constructionKind = pending?.kind === "buy" ? "Buy" : ("Build" as const);
  // The same cap legalActions applies; levels within it lack only cash.
  const ruleCap =
    pending?.kind === "buy" || pending?.kind === "build"
      ? state.config.hotelPurchaseRule === "staged-hotels"
        ? Math.min(
            pending.maxLevel,
            maxBuildLevel(state, seat, pending.tile, pending.kind === "buy"),
          )
        : pending.maxLevel
      : 0;
  const levelSteps: { action: ConstructionAction; legal: boolean }[] = [];
  if (construction && !resort && pending && "tile" in pending) {
    const first =
      pending.kind === "buy"
        ? 0
        : (getProperty(state, pending.tile)?.level ?? 0) + 1;
    const last = Math.min(
      ruleEconomy(economyRule(state.config)).topLevel,
      Math.max(4, ruleCap),
    );
    for (let level = first; level <= last; level++) {
      const legal = constructions.find((action) => action.level === level);
      levelSteps.push({
        action: legal ?? {
          type: constructionKind,
          level: level as BuildLevel,
        },
        legal: Boolean(legal),
      });
    }
  }
  const unavailableReason = blocked
    ? t(
        "Attendez la fin de l’action ou la reconnexion au serveur.",
        "Wait for the current action to finish or for the server to reconnect.",
      )
    : t(
        "Choisissez une propriété en surbrillance sur le plateau.",
        "Choose a highlighted property on the board.",
      );
  const lockedReason = (level: BuildLevel) =>
    level <= ruleCap
      ? t("Pas assez d’argent", "Not enough cash")
      : level === 4 && state.config.hotelPurchaseRule === "staged-hotels"
        ? t(
            "Hôtel : 3 maisons, un tour complet, puis revenir ici",
            "Hotel: three houses, one complete lap, then land here again",
          )
        : level === 4
          ? t(
              "Hôtel après votre premier tour complet",
              "Hotel after your first complete lap",
            )
          : level === 3
            ? t(
                "3 maisons après votre premier tour complet",
                "Three houses after your first complete lap",
              )
            : t("Pas encore disponible", "Not available yet");
  const modalOpen = Boolean(
    ownTurn &&
      pending &&
      pending.kind !== "roll" &&
      pending.kind !== "sell" &&
      !boardPick &&
      !busy &&
      !rngBusy &&
      !obscured &&
      dismissed !== decisionKey,
  );
  const countdown = pending
    ? Math.max(
        0,
        Math.ceil(
          (pending.deadline -
            (state.pause?.kind === "paused" ? state.pause.startedAt : now)) /
            1000,
        ),
      )
    : 0;
  const islandRollsLeft = Math.max(
    0,
    ruleEconomy(economyRule(state.config)).islandMaxFailedEscapes -
      (active?.islandTurns ?? 0),
  );
  const copy: readonly [string, string] = saleSettled
    ? [
        t("Vendre encore ?", "Sell more?"),
        t(
          "Votre dette est réglée. Vendez autant de propriétés que vous voulez, puis terminez.",
          "Your debt is settled. Sell as many properties as you like, then finish.",
        ),
      ]
    : pending?.kind === "island"
      ? [
          decisionCopy("island")[0],
          `${
            state.config.escapeCard === true
              ? t(
                  `Faites un double, utilisez votre carte d’évasion ou payez ${money(pending.fee)} pour repartir.`,
                  `Roll doubles, use your escape card or pay ${money(pending.fee)} to leave.`,
                  `Đổ đôi, dùng thẻ thoát Đảo hoặc trả ${money(pending.fee)} để rời đi.`,
                )
              : t(
                  `Faites un double ou payez ${money(pending.fee)} pour repartir.`,
                  `Roll doubles or pay ${money(pending.fee)} to leave.`,
                  `Đổ đôi hoặc trả ${money(pending.fee)} để rời đi.`,
                )
          } ${t(
            `Vous serez libéré après ${islandRollsLeft} lancer${islandRollsLeft === 1 ? "" : "s"} raté${islandRollsLeft === 1 ? "" : "s"} supplémentaire${islandRollsLeft === 1 ? "" : "s"}.`,
            `You are released after ${islandRollsLeft} more failed roll${islandRollsLeft === 1 ? "" : "s"}.`,
            `Bạn được thả sau ${islandRollsLeft} lần đổ thất bại nữa.`,
          )}`,
        ]
      : pending?.kind === "hui"
        ? huiCopy(state, pending)
        : pending?.kind === "offer"
          ? offerCopy(state, pending)
          : pending?.kind === "card-target"
            ? [
                cardName(pending.card),
                pending.card === "Land Swap" && pending.sourceTile !== undefined
                  ? t(
                      `Votre ville de ${tileName(pending.sourceTile, state.config)} sera échangée avec la ville choisie. Les constructions restent sur chaque propriété.`,
                      `Your city of ${tileName(pending.sourceTile, state.config)} will be swapped for the selected city. Buildings stay on each property.`,
                      `Thành phố ${tileName(pending.sourceTile, state.config)} của bạn sẽ được đổi lấy thành phố đã chọn. Công trình ở nguyên trên mỗi ô.`,
                    )
                  : cardTargetCopy(state, pending.card, pending.seat),
              ]
            : pending?.kind === "loan-due" && pending.tile === null
              ? [
                  t("Échéance du prêt", "Bank loan due", "Khoản vay đến hạn"),
                  t(
                    "Vous ne pouvez pas tout rembourser. Refinancez pour deux tours, ou le montant sera prélevé sur vos biens.",
                    "You cannot repay it in full. Refinance for two more laps, or the debt will be collected from your assets.",
                    "Bạn không đủ tiền tất toán. Đảo nợ thêm 2 vòng, hoặc ngân hàng sẽ trừ thẳng vào tài sản và hạ hạng C.",
                  ),
                ]
              : pending?.kind === "buy" && resort
                ? [t("Acheter une plage", "Buy a beach"), ""]
                : pending?.kind === "host" && decline
                  ? [
                      decisionCopy("host")[0],
                      t(
                        `Déplacer le championnat coûte ${money(ruleEconomy(economyRule(state.config)).championshipFee)}, le renouveler est gratuit. Chaque édition ajoute ×1 au loyer de la ville hôte.`,
                        `Moving the championship costs ${money(ruleEconomy(economyRule(state.config)).championshipFee)}; renewing it is free. Each edition adds ×1 to the host city’s rent.`,
                        `Chuyển giải vô địch tốn ${money(ruleEconomy(economyRule(state.config)).championshipFee)}; gia hạn miễn phí. Mỗi mùa giải cộng ×1 tiền thuê của thành phố đăng cai.`,
                      ),
                    ]
                  : decisionCopy(pending?.kind ?? "roll");
  const bankruptcy =
    selectedAction?.type === "Decline" &&
    pending?.kind === "sell" &&
    !saleSettled;
  useEffect(() => {
    if (state.pause?.kind === "paused") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state.pause?.kind]);
  useEffect(() => {
    if (!modalOpen) return;
    const dialog = dialogRef.current;
    if (!dialog || dialog.dataset.decision !== decisionKey) return;
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog.showModal();
    headingRef.current?.focus();
    return () => {
      dialog.close();
      if (!obscuredRef.current && previousFocus.current?.isConnected)
        previousFocus.current.focus();
    };
  }, [modalOpen, decisionKey]);
  useEffect(() => {
    if (dismissed === decisionKey && !modalOpen && !obscuredRef.current)
      resumeRef.current?.focus();
  }, [dismissed, decisionKey, modalOpen]);
  useEffect(() => {
    void decisionKey;
    setRollSlot(0);
  }, [decisionKey]);

  const rollDockItems: { readonly id: string; readonly run: () => void }[] = [];
  if (ownTurn && pending?.kind === "roll") {
    const rollAct = actions.find((action) => action.type === "Roll");
    if (rollAct) rollDockItems.push({ id: "roll", run: () => act(rollAct) });
    if (seat !== null && careerSkillStatus(state, seat).career)
      rollDockItems.push({
        id: "career-skill",
        run: () => setSkillDialogOpen(true),
      });
    if (actions.some((action) => action.type === "DrawPlaygroundCard"))
      rollDockItems.push({
        id: "pg-draw",
        run: () => act({ type: "DrawPlaygroundCard" }),
      });
  }
  const activeRollItem =
    rollDockItems[
      rollDockItems.length > 0 ? rollSlot % rollDockItems.length : 0
    ];

  const modalNavChoices: Action[] = !pending
    ? []
    : pending.kind === "career"
      ? actions.filter((action) => action.type === "ChooseCareer")
      : construction
        ? [
            ...constructions,
            ...actions.filter(
              (action) =>
                action.type === "BuildMall" || action.type === "Reclassify",
            ),
            ...(decline ? [decline] : []),
          ]
        : pending.kind === "island"
          ? [
              ...islandChoices
                .map((choice) =>
                  actions.find((action) => action.type === choice.type),
                )
                .filter((action): action is Action => Boolean(action)),
              ...actions.filter((action) => action.type === "CommunityService"),
            ]
          : [
              ...actions.filter((action) => action.type !== "Decline"),
              ...(decline ? [decline] : []),
            ];

  const arrowedFrom = useRef<Element | null>(null);
  const kbRef = useRef<{ onKeyDown: (event: KeyboardEvent) => void }>({
    onKeyDown: () => {},
  });
  kbRef.current.onKeyDown = (event: KeyboardEvent) => {
    if (
      !ownTurn ||
      busy ||
      rngBusy ||
      blocked ||
      obscured ||
      skillDialogOpen ||
      pgCardOpen
    )
      return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (isTypingTarget(event.target) || hasExternalDialogOpen()) return;
    const key = event.key;
    const isPrev =
      key === "ArrowLeft" || (pending?.kind === "career" && key === "ArrowUp");
    const isNext =
      key === "ArrowRight" ||
      (pending?.kind === "career" && key === "ArrowDown");
    const isConfirm = key === "Enter" || key === " ";
    if (!isPrev && !isNext && !isConfirm) return;
    if (isConfirm && event.repeat) return;
    const control =
      event.target instanceof Element
        ? event.target.closest("button, a[href], summary, [role='button']")
        : null;
    // Arrows move the choice away from the focused button, so Enter confirms it.
    if (!isConfirm) arrowedFrom.current = control;
    else if (control !== arrowedFrom.current && worksItself(control)) return;

    // 1. Dismissed modal resume bar: Enter/Space reopens it.
    if (
      !modalOpen &&
      pending &&
      pending.kind !== "roll" &&
      !boardPick &&
      !debt
    ) {
      if (isConfirm) {
        event.preventDefault();
        setDismissed(null);
      }
      return;
    }

    // 2. Roll dock: Left/Right switches Roll / Career Skill / Playground Card; Enter/Space activates.
    if (pending?.kind === "roll" && rollDockItems.length > 0) {
      event.preventDefault();
      if (isPrev || isNext) {
        const delta = isNext ? 1 : -1;
        setRollSlot(
          (current) =>
            (current + delta + rollDockItems.length) % rollDockItems.length,
        );
      } else if (isConfirm && activeRollItem) {
        activeRollItem.run();
      }
      return;
    }

    // 3. Board-pick bar (Travel / Host / Card target): Left/Right cycles spaces; Enter/Space confirms.
    if (boardPick) {
      if (isPrev || isNext) {
        if (pickActions.length === 0) return;
        event.preventDefault();
        const curIdx = pickedAction
          ? pickActions.findIndex((a) => a.tile === pickedAction.tile)
          : -1;
        const nextIdx =
          curIdx === -1
            ? isNext
              ? 0
              : pickActions.length - 1
            : (curIdx + (isNext ? 1 : -1) + pickActions.length) %
              pickActions.length;
        onPick(pickActions[nextIdx].tile);
      } else if (isConfirm) {
        event.preventDefault();
        if (pickedAction) act(pickedAction);
        else if (freeRoll) act(freeRoll);
        else if (decline) act(decline);
      }
      return;
    }

    // 4. Forced sale bar: Left/Right cycles sellable cities (+ Finish selling when settled); Enter/Space confirms.
    if (debt) {
      const saleNav: Action[] = [
        ...actions.filter((action) => action.type === "Sell"),
        ...(decline && saleSettled ? [decline] : []),
      ];
      if (isPrev || isNext) {
        if (saleNav.length === 0) return;
        event.preventDefault();
        const curIdx = selectedAction
          ? saleNav.findIndex(
              (action) => actionKey(action) === actionKey(selectedAction),
            )
          : -1;
        const nextIdx =
          curIdx === -1
            ? isNext
              ? 0
              : saleNav.length - 1
            : (curIdx + (isNext ? 1 : -1) + saleNav.length) % saleNav.length;
        choose(saleNav[nextIdx]);
      } else if (isConfirm) {
        event.preventDefault();
        if (selectedAction) confirm();
        else if (pending.targets.length === 0 && rescueLoan) act(rescueLoan);
      }
      return;
    }

    // 5. All decision modals (Buy/Build/Buyout/Career/Island/Offer/Auction/Hui/Loan/Rent-card/Card-choice/Player).
    if (modalOpen) {
      if (isPrev || isNext) {
        if (modalNavChoices.length === 0) return;
        event.preventDefault();
        const curIdx = selectedAction
          ? modalNavChoices.findIndex(
              (action) => actionKey(action) === actionKey(selectedAction),
            )
          : -1;
        const nextIdx =
          curIdx === -1
            ? isNext
              ? 0
              : modalNavChoices.length - 1
            : (curIdx + (isNext ? 1 : -1) + modalNavChoices.length) %
              modalNavChoices.length;
        choose(modalNavChoices[nextIdx]);
        if (pending?.kind === "career") {
          requestAnimationFrame(() => {
            dialogRef.current
              ?.querySelector<HTMLElement>('.career-tile[aria-selected="true"]')
              ?.scrollIntoView({ block: "nearest" });
          });
        }
      } else if (isConfirm && selectedAction) {
        event.preventDefault();
        confirm();
      }
    }
  };

  useEffect(() => {
    const listener = (event: KeyboardEvent) => kbRef.current.onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  function choose(action: Action) {
    setSelection({
      decision: decisionKey,
      action: actionKey(action),
      pending,
      tile: selected,
    });
    if ("tile" in action && typeof action.tile === "number")
      onSelect(action.tile);
  }
  function dismiss() {
    setDismissed(decisionKey);
  }
  function confirm() {
    if (
      selectedAction &&
      !blocked &&
      actions.some((action) => actionKey(action) === actionKey(selectedAction))
    )
      act(selectedAction);
  }
  // While animations play, name the player the board is showing, not the
  // server's next one: a purchase still animates after the turn has passed.
  const shownSeat =
    busy && viewState
      ? (viewState.pending?.seat ?? viewState.activeSeat)
      : decisionSeat;
  const shownName = state.players.find(
    (player) => player.seat === shownSeat,
  )?.name;
  // Only what the player acts on: their own countdown, and a debt warning.
  const debt = ownTurn && pending?.kind === "sell";
  // The rolling player's clock is the bar on their HUD; a decision shows its seconds here.
  const timer = ownTurn && pending && pending.kind !== "roll" && !rngBusy;
  const kicker =
    debt || timer ? (
      <div className="decision-kicker">
        {debt && (
          <>
            <span
              className="player-dot"
              style={{ color: PLAYER_COLORS[decisionSeat] }}
              aria-hidden="true"
            />
            <span>
              {saleSettled
                ? t("Dette réglée", "Debt settled")
                : t("Votre dette à régler", "Settle your debt")}
            </span>
          </>
        )}
        {timer && (
          <span
            className="decision-timer"
            role="timer"
            aria-label={t(
              `${countdown} secondes restantes`,
              `${countdown} seconds remaining`,
              `Còn ${countdown} giây`,
            )}
          >
            {countdown}s
          </span>
        )}
      </div>
    ) : null;

  if (debt && !busy && !rngBusy)
    return (
      <section
        className="decision-panel decision-sale"
        data-kind="sell"
        data-own="true"
        data-busy={blocked}
        aria-labelledby="decision-heading"
        aria-describedby="sale-instruction"
        aria-busy={blocked}
      >
        <div className="sale-topline">
          <h2 id="decision-heading">
            {named(
              bankruptcy
                ? t("Déclarer faillite ?", "Declare bankruptcy?")
                : saleSettled
                  ? t("Vendre encore ?", "Sell more?")
                  : t("Vendre une ville", "Sell a city"),
            )}
          </h2>
          <dl className="sale-ledger">
            <div data-negative={!saleSettled}>
              <dt>{saleSettled ? t("Argent", "Cash") : t("Dette", "Debt")}</dt>
              <dd>
                {money(
                  saleSettled
                    ? (active?.cash ?? 0)
                    : Math.max(0, -(active?.cash ?? 0)),
                )}
              </dd>
            </div>
            {!bankruptcy && projectedCash !== null && (
              <div data-negative={projectedCash < 0}>
                <dt>
                  {projectedCash < 0
                    ? t("Dette après vente", "Debt after sale")
                    : t("Argent après vente", "Cash after sale")}
                </dt>
                <dd>{money(Math.abs(projectedCash))}</dd>
              </div>
            )}
          </dl>
          {timer && (
            <span
              className="decision-timer"
              role="timer"
              aria-label={t(
                `${countdown} secondes restantes`,
                `${countdown} seconds remaining`,
                `Còn ${countdown} giây`,
              )}
            >
              {countdown}s
            </span>
          )}
        </div>
        {saleSettled && !bankruptcy && (
          <p className="sale-note">
            {t(
              "Dette réglée. Vendez autant de propriétés que vous voulez, puis terminez.",
              "Debt settled. Sell as many properties as you like, then finish.",
            )}
          </p>
        )}
        <div className="sale-controls">
          {bankruptcy ? (
            <p id="sale-instruction" className="sale-warning">
              {t(
                "Définitif : vos propriétés retournent à la banque.",
                "Final: your properties return to the bank.",
              )}
            </p>
          ) : (
            <div
              id="sale-instruction"
              className="sale-selection"
              role="status"
              aria-live="polite"
            >
              <div>
                <strong>
                  {decisionTile !== undefined
                    ? tileName(decisionTile, state.config)
                    : pending.targets.length === 0 && rescueLoan
                      ? t(
                          "Prêt bancaire sans garantie",
                          "Unsecured bank loan",
                          "Vay tín chấp ngân hàng",
                        )
                      : t("Choisissez une ville", "Choose a city")}
                </strong>
                <span>
                  {property
                    ? levelName(property.level)
                    : pending.targets.length === 0 && rescueLoan
                      ? t(
                          `Rang S · ${loanRatePercent(state, seat)} %/tour`,
                          `Tier S · ${loanRatePercent(state, seat)}%/lap`,
                          `Hạng S · lãi ${loanRatePercent(state, seat)}%/vòng`,
                        )
                      : t(
                          "Cliquez une ville en surbrillance",
                          "Click a highlighted city",
                        )}
                </span>
              </div>
              {refund !== null ? (
                <b>+{money(refund)}</b>
              ) : pending.targets.length === 0 && rescueLoan ? (
                <b>+{money(bankLoanOffer(state, seat, rescueLoan.tile))}</b>
              ) : null}
            </div>
          )}
          <div className="sale-confirmation">
            {decline && (
              <ActionButton
                type="button"
                className="button quiet"
                disabled={blocked}
                disabledReason={unavailableReason}
                onClick={() => {
                  if (bankruptcy) setSelection(null);
                  else if (saleSettled) act(decline);
                  else choose(decline);
                }}
              >
                {bankruptcy
                  ? t("Revenir aux ventes", "Back to property sales")
                  : saleSettled
                    ? t("Terminer les ventes", "Finish selling")
                    : t("Déclarer faillite", "Declare bankruptcy")}
              </ActionButton>
            )}
            {rescueLoan && !saleSettled && !bankruptcy && (
              <ActionButton
                type="button"
                className={`button ${pending.targets.length === 0 ? "primary sale-confirm" : "secondary sale-loan"}`}
                disabled={blocked}
                disabledReason={unavailableReason}
                title={actionLabel(rescueLoan, state)}
                onClick={() => act(rescueLoan)}
              >
                {rescueLoan.tile === null
                  ? t(
                      `Prêt rang S · +${money(bankLoanOffer(state, seat, null))}`,
                      `Tier S loan · +${money(bankLoanOffer(state, seat, null))}`,
                      `Vay tín chấp · +${money(bankLoanOffer(state, seat, null))}`,
                    )
                  : t(
                      `Emprunter · +${money(bankLoanOffer(state, seat, rescueLoan.tile))}`,
                      `Bank loan · +${money(bankLoanOffer(state, seat, rescueLoan.tile))}`,
                      `Vay thế chấp · +${money(bankLoanOffer(state, seat, rescueLoan.tile))}`,
                    )}
                {pending.targets.length === 0 && (
                  <Icon name="arrow" size={18} />
                )}
              </ActionButton>
            )}
            {(pending.targets.length > 0 || !rescueLoan) && (
              <ActionButton
                type="button"
                className={`button primary sale-confirm ${bankruptcy ? "decision-bankruptcy" : ""}`}
                disabled={blocked || !selectedAction}
                disabledReason={unavailableReason}
                onClick={confirm}
              >
                {blocked
                  ? t("Veuillez patienter…", "Please wait…")
                  : selectedAction
                    ? confirmLabel(selectedAction, state, seat)
                    : t("Choisissez une ville", "Choose a city")}
                <Icon name="arrow" size={18} />
              </ActionButton>
            )}
          </div>
        </div>
      </section>
    );

  if (boardPick && pending && !busy && !rngBusy) {
    const travel = pending.kind === "travel";
    const pickLabel = travel
      ? t("Destination", "Destination")
      : pending.kind === "host"
        ? t("Ville hôte", "Host city")
        : t("Ville ciblée", "Target city");
    const hint =
      travel && pickActions.length === 0
        ? t(
            `Il faut ${money(pending.fee)} pour voyager. Lancez les dés pour continuer.`,
            `Travel costs ${money(pending.fee)}. Roll the dice to continue.`,
            `Du lịch tốn ${money(pending.fee)}. Đổ xúc xắc để tiếp tục.`,
          )
        : pending.kind === "card-target"
          ? `${copy[1]} ${t("Cliquez-la sur le plateau.", "Click it on the board.")}`
          : copy[1];
    return (
      <motion.section
        className="decision-panel decision-compact decision-pick"
        data-kind={pending.kind}
        data-own="true"
        data-busy={blocked}
        data-picked={Boolean(pickedAction)}
        aria-labelledby="decision-heading"
        aria-describedby="decision-description"
        aria-busy={blocked}
        initial={reducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
      >
        <div className="pick-head">
          <span
            className="player-dot"
            style={{ color: PLAYER_COLORS[decisionSeat] }}
            aria-hidden="true"
          />
          <h2 id="decision-heading">
            {named(
              pending.kind === "card-target" ? cardName(pending.card) : copy[0],
            )}
          </h2>
          {pickActions.length > 0 && (
            <select
              className="pick-list"
              aria-label={pickLabel}
              value={pickedAction?.tile ?? ""}
              disabled={blocked}
              data-disabled-reason={unavailableReason}
              onChange={(event) => {
                if (event.target.value !== "")
                  onPick(Number(event.target.value));
              }}
            >
              <option value="" disabled>
                {t(
                  `Liste des cases (${pickActions.length})`,
                  `List of spaces (${pickActions.length})`,
                  `Danh sách ô (${pickActions.length})`,
                )}
              </option>
              {pickActions.map((action) => (
                <option key={actionKey(action)} value={action.tile}>
                  {tileName(action.tile, state.config)}
                  {action.type === "ChooseHost"
                    ? ` · ×${nextChampionship(state, action.tile).multiplier}${championshipCost(state, action.tile) > 0 ? ` · ${money(championshipCost(state, action.tile))}` : ""}`
                    : ""}
                </option>
              ))}
            </select>
          )}
          <span
            className="decision-timer"
            role="timer"
            aria-label={t(
              `${countdown} secondes restantes`,
              `${countdown} seconds remaining`,
              `Còn ${countdown} giây`,
            )}
          >
            {countdown}s
          </span>
        </div>
        <div className="pick-body">
          <div className="pick-summary" data-empty={!pickedAction}>
            {pickedAction ? (
              <>
                <span
                  className="pick-chip"
                  style={{
                    backgroundColor: tileColor(pickedAction.tile, state.config),
                  }}
                  aria-hidden="true"
                >
                  {TILE_ICONS[getBoard(state.config)[pickedAction.tile].kind]}
                </span>
                <span className="pick-name">
                  <strong>{tileName(pickedAction.tile, state.config)}</strong>
                  <small>{pickDetail(pickedAction, state)}</small>
                </span>
                {pickedAction.type === "ChooseHost" && active && (
                  <dl className="decision-ledger pick-host-ledger">
                    <div>
                      <dt>{t("À payer", "Amount due")}</dt>
                      <dd>
                        {money(championshipCost(state, pickedAction.tile))}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Nouveau loyer", "New rent")}</dt>
                      <dd>
                        {money(
                          propertyRent(
                            {
                              ...state,
                              championshipHost: nextChampionship(
                                state,
                                pickedAction.tile,
                              ),
                            },
                            pickedAction.tile,
                          ),
                        )}
                      </dd>
                    </div>
                    <div className="ledger-balance">
                      <dt>{t("Argent restant", "Cash remaining")}</dt>
                      <dd>
                        {money(
                          active.cash -
                            championshipCost(state, pickedAction.tile),
                        )}
                      </dd>
                    </div>
                  </dl>
                )}
                {travel &&
                  active &&
                  (() => {
                    const salary = travelSalary(state, seat, pickedAction.tile);
                    return (
                      <span className="ledger-balance pick-balance">
                        {t("Il vous restera", "You keep")}
                        <b>
                          {money(
                            active.cash +
                              salary -
                              actionCost(state, pickedAction),
                          )}
                        </b>
                        {salary > 0 && (
                          <small>
                            {t(
                              `+${money(salary)} au départ`,
                              `+${money(salary)} at Start`,
                              `+${money(salary)} ở Bắt Đầu`,
                            )}
                          </small>
                        )}
                      </span>
                    );
                  })()}
              </>
            ) : (
              <span className="pick-empty">
                <Icon name="pin" size={19} />
                <span id="decision-description">{hint}</span>
              </span>
            )}
          </div>
          <div className="pick-actions">
            {freeRoll && (
              <ActionButton
                type="button"
                className="button secondary"
                disabled={blocked}
                disabledReason={unavailableReason}
                onClick={() => act(freeRoll)}
              >
                <Icon name="dice" size={18} />
                {t("Lancer les dés", "Roll the dice")}
              </ActionButton>
            )}
            {decline && (
              <ActionButton
                type="button"
                className="button quiet"
                disabled={blocked}
                disabledReason={unavailableReason}
                onClick={() => act(decline)}
              >
                {actionLabel(decline, state)}
              </ActionButton>
            )}
            {pickedAction && (
              <ActionButton
                type="button"
                className="button primary decision-confirm"
                disabled={blocked}
                disabledReason={unavailableReason}
                onClick={() => act(pickedAction)}
              >
                {blocked
                  ? t("Veuillez patienter…", "Please wait…")
                  : pickConfirmLabel(pickedAction, state)}
                <Icon name="arrow" size={20} />
              </ActionButton>
            )}
          </div>
        </div>
        {pickedAction && (
          <p id="decision-description" className="sr-only">
            {hint}
          </p>
        )}
      </motion.section>
    );
  }

  const statusTitle = rngBusy
    ? randomness?.status === "error"
      ? t("Le lancer se fait attendre", "Waiting for the dice")
      : t("Les dés se préparent", "Preparing the dice")
    : ownTurn && !busy
      ? named(copy[0])
      : viewer !== null && shownSeat === viewer
        ? t("Votre tour", "Your turn")
        : t(
            `${shownName ?? t("Votre adversaire", "Your opponent")} joue`,
            `${shownName ?? t("Votre adversaire", "Your opponent")} is playing`,
            `${shownName ?? t("Votre adversaire", "Your opponent")} đang chơi`,
          );
  // Someone else's turn, or an animation in progress: the board and the active
  // HUD already show it, so the bottom of the screen stays empty.
  if (!modalOpen && !rngBusy && !(ownTurn && !busy))
    return (
      <p className="sr-only" role="status">
        {statusTitle}
      </p>
    );

  if (!modalOpen)
    return (
      <section
        className="decision-panel decision-compact"
        data-kind={pending?.kind ?? "roll"}
        data-own={ownTurn}
        data-busy={busy || rngBusy}
        aria-labelledby="decision-heading"
      >
        {kicker}
        {ownTurn && pending?.kind === "roll" && !rngBusy && (
          <span
            className="sr-only"
            role="timer"
            aria-label={t(
              `${countdown} secondes pour lancer`,
              `${countdown} seconds to roll`,
              `Còn ${countdown} giây để đổ`,
            )}
          >
            {countdown}s
          </span>
        )}
        <h2 id="decision-heading">{statusTitle}</h2>
        {rngBusy && randomness?.commitment?.mode === "drand" && (
          <p>
            {t(
              "Le serveur attend le signal drand annoncé et vérifie sa signature.",
              "Waiting for the announced drand beacon and verifying its signature.",
            )}
          </p>
        )}
        {rngBusy && (
          <div className="rng-wait" role="status">
            <span className="spinner" />
            {randomness?.commitment?.round
              ? t(
                  `Signal drand #${randomness.commitment.round}`,
                  `Drand beacon #${randomness.commitment.round}`,
                  `Tín hiệu drand #${randomness.commitment.round}`,
                )
              : t("Tirage serveur…", "Rolling dice…")}
          </div>
        )}
        {ownTurn && !busy && !rngBusy && (
          <>
            {state.economy?.lastPlaygroundCard &&
              (() => {
                const lastPg = state.economy.lastPlaygroundCard;
                const info = PLAYGROUND_CARD_INFO[lastPg.card];
                return (
                  <>
                    <button
                      type="button"
                      className="pg-event-pill"
                      onClick={() => setPgCardOpen(true)}
                    >
                      <small>
                        {t("SÂN CHƠI", "PLAYGROUND", "SÂN CHƠI")} · #
                        {String(info.number).padStart(2, "0")}
                      </small>
                      <span>{t(...info.title)}</span>
                    </button>
                    {pgCardOpen &&
                      createPortal(
                        <dialog
                          ref={pgCardRef}
                          className="playground-dialog career-skill-dialog"
                          onKeyDown={(event) => {
                            event.stopPropagation();
                            if (
                              (event.key === "Enter" || event.key === " ") &&
                              !event.repeat
                            ) {
                              event.preventDefault();
                              setPgCardOpen(false);
                            }
                          }}
                          onCancel={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            setPgCardOpen(false);
                          }}
                        >
                          <header className="playground-header">
                            <h2>{t(...info.title)}</h2>
                            <span>{`#${String(info.number).padStart(2, "0")} / 50`}</span>
                            <button
                              type="button"
                              aria-label={t("Fermer", "Close", "Đóng")}
                              onClick={() => setPgCardOpen(false)}
                            >
                              <Icon name="close" size={22} />
                            </button>
                          </header>
                          <div className="playground-sheet">
                            <PlaygroundCard card={lastPg.card} />
                          </div>
                        </dialog>,
                        document.body,
                      )}
                  </>
                );
              })()}
            <div className="decision-actions">
              {pending && pending.kind !== "roll" ? (
                <button
                  ref={resumeRef}
                  type="button"
                  className="button primary decision-resume"
                  onClick={() => setDismissed(null)}
                >
                  <Icon name="screen" size={19} />
                  <span>
                    {copy[0]}
                    <small>{t("Reprendre le choix", "Resume decision")}</small>
                  </span>
                  <span className="decision-dock-timer" role="timer">
                    {countdown}s
                  </span>
                </button>
              ) : (
                <>
                  {actions
                    .filter((action) => action.type === "Roll")
                    .map((action) => (
                      <ActionButton
                        type="button"
                        key={actionKey(action)}
                        className="button primary roll-button"
                        data-kb-selected={
                          rollDockItems.length > 1 &&
                          activeRollItem?.id === "roll"
                        }
                        aria-label={actionLabel(action, state)}
                        disabled={blocked}
                        disabledReason={unavailableReason}
                        onClick={() => act(action)}
                      >
                        <Icon name="dice" size={24} />
                        {t("Lancer", "Roll")}
                      </ActionButton>
                    ))}
                  {/* Dedicated active Career Skill button & modal beside Roll. */}
                  {seat !== null &&
                    (() => {
                      const status = careerSkillStatus(state, seat);
                      if (!status.career) return null;
                      const skillActions = actions.filter(
                        (
                          action,
                        ): action is Extract<
                          Action,
                          { type: "UseCareerSkill" }
                        > => action.type === "UseCareerSkill",
                      );
                      const badge = status.locked
                        ? t("Bloqué", "Locked", "Bị khóa")
                        : status.ready
                          ? t("Prêt", "Ready", "Sẵn sàng")
                          : t(
                              `${status.cooldownLeft} t.`,
                              `${status.cooldownLeft}r`,
                              `Hồi ${status.cooldownLeft} vòng`,
                            );
                      const career: Career = status.career;
                      return (
                        <>
                          <ActionButton
                            type="button"
                            className="button career-skill-trigger"
                            data-ready={status.ready && skillActions.length > 0}
                            data-kb-selected={
                              activeRollItem?.id === "career-skill"
                            }
                            disabled={blocked}
                            disabledReason={unavailableReason}
                            onClick={() => setSkillDialogOpen(true)}
                          >
                            <span>{t("Métier", "Career", "Kỹ năng nghề")}</span>
                            <span className="career-skill-badge">{badge}</span>
                          </ActionButton>
                          {skillDialogOpen &&
                            createPortal(
                              <dialog
                                ref={skillDialogRef}
                                className="playground-dialog career-skill-dialog"
                                onKeyDown={(event) => {
                                  event.stopPropagation();
                                  if (skillActions.length === 0) {
                                    if (
                                      (event.key === "Enter" ||
                                        event.key === " ") &&
                                      !event.repeat
                                    ) {
                                      event.preventDefault();
                                      setSkillDialogOpen(false);
                                    }
                                    return;
                                  }
                                  if (
                                    event.key === "ArrowLeft" ||
                                    event.key === "ArrowUp"
                                  ) {
                                    event.preventDefault();
                                    setSkillTargetIdx(
                                      (i) =>
                                        (i - 1 + skillActions.length) %
                                        skillActions.length,
                                    );
                                  } else if (
                                    event.key === "ArrowRight" ||
                                    event.key === "ArrowDown"
                                  ) {
                                    event.preventDefault();
                                    setSkillTargetIdx(
                                      (i) => (i + 1) % skillActions.length,
                                    );
                                  } else if (
                                    (event.key === "Enter" ||
                                      event.key === " ") &&
                                    !event.repeat
                                  ) {
                                    event.preventDefault();
                                    const targetAction =
                                      skillActions[
                                        skillTargetIdx % skillActions.length
                                      ];
                                    if (targetAction && !blocked) {
                                      setSkillDialogOpen(false);
                                      act(targetAction);
                                    }
                                  }
                                }}
                                onCancel={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  setSkillDialogOpen(false);
                                }}
                              >
                                <header className="playground-header">
                                  <h2>{t(...CAREER_INFO[career].name)}</h2>
                                  <span>{badge}</span>
                                  <button
                                    type="button"
                                    aria-label={t("Fermer", "Close", "Đóng")}
                                    onClick={() => setSkillDialogOpen(false)}
                                  >
                                    <Icon name="close" size={22} />
                                  </button>
                                </header>
                                <div className="career-skill-body">
                                  <CareerCard
                                    career={career}
                                    compact
                                    statusBadge={badge}
                                  />
                                  <div className="career-skill-targets">
                                    <h4>
                                      {t(
                                        "Activer la compétence",
                                        "Activate skill",
                                        "Kích hoạt kỹ năng",
                                      )}
                                    </h4>
                                    {skillActions.length === 0 ? (
                                      <p className="career-skill-empty">
                                        {status.locked
                                          ? t(
                                              "Votre compétence a été verrouillée par le Détective pour ce tour.",
                                              "Your career skill was locked by the Detective for this round.",
                                              "Kỹ năng nghề của bạn đang bị Thám Tử khóa trong vòng này.",
                                            )
                                          : !status.ready
                                            ? t(
                                                `Disponible dans ${status.cooldownLeft} tour(s) (recharge 3 tours).`,
                                                `Ready again in ${status.cooldownLeft} round(s) (3-round cooldown).`,
                                                `Kỹ năng đang hồi chiêu, còn ${status.cooldownLeft} vòng (hồi 3 vòng).`,
                                              )
                                            : t(
                                                "Aucune cible éligible pour activer cette compétence actuellement.",
                                                "No eligible target is available right now to trigger this skill.",
                                                "Hiện chưa có mục tiêu hoặc điều kiện phù hợp để kích hoạt kỹ năng.",
                                              )}
                                      </p>
                                    ) : (
                                      skillActions.map((skillAction, idx) => (
                                        <ActionButton
                                          key={actionKey(skillAction)}
                                          type="button"
                                          className="button secondary"
                                          data-kb-selected={
                                            idx ===
                                            skillTargetIdx % skillActions.length
                                          }
                                          disabled={blocked}
                                          disabledReason={unavailableReason}
                                          onClick={() => {
                                            setSkillDialogOpen(false);
                                            act(skillAction);
                                          }}
                                        >
                                          {actionLabel(skillAction, state)}
                                        </ActionButton>
                                      ))
                                    )}
                                  </div>
                                </div>
                              </dialog>,
                              document.body,
                            )}
                        </>
                      );
                    })()}
                  {/* Emerald Draw Playground Event Card button (Rule 40). */}
                  {actions.some(
                    (action) => action.type === "DrawPlaygroundCard",
                  ) && (
                    <ActionButton
                      type="button"
                      className="button pg-draw-trigger"
                      data-kb-selected={activeRollItem?.id === "pg-draw"}
                      disabled={blocked}
                      disabledReason={unavailableReason}
                      onClick={() => act({ type: "DrawPlaygroundCard" })}
                    >
                      {t("Carte Terrain", "Playground Card", "Thẻ Sân Chơi")}
                    </ActionButton>
                  )}
                  {/* Bank operations and offers fold into one menu beside the roll. */}
                  {actions.some(
                    (action) =>
                      action.type !== "Roll" &&
                      action.type !== "UseCareerSkill" &&
                      action.type !== "DrawPlaygroundCard",
                  ) && (
                    <details className="roll-extras">
                      <summary>
                        {t("Terrain de jeu", "Playground", "Sân Chơi")} ·{" "}
                        {
                          actions.filter(
                            (action) =>
                              action.type !== "Roll" &&
                              action.type !== "UseCareerSkill" &&
                              action.type !== "DrawPlaygroundCard",
                          ).length
                        }
                      </summary>
                      <div className="roll-extras-list">
                        {actions
                          .filter(
                            (action) =>
                              action.type !== "Roll" &&
                              action.type !== "UseCareerSkill" &&
                              action.type !== "DrawPlaygroundCard",
                          )
                          .map((action) => (
                            <ActionButton
                              type="button"
                              key={actionKey(action)}
                              className="button roll-extra"
                              aria-label={actionLabel(action, state)}
                              disabled={blocked}
                              disabledReason={unavailableReason}
                              onClick={() => act(action)}
                            >
                              {actionLabel(action, state)}
                            </ActionButton>
                          ))}
                      </div>
                    </details>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>
    );

  return createPortal(
    <dialog
      ref={dialogRef}
      className="decision-panel decision-popup"
      data-rule-print={cardLayout}
      data-kind={pending?.kind}
      data-decision={decisionKey}
      data-own="true"
      data-busy={blocked}
      aria-labelledby="decision-heading"
      aria-describedby={
        bankruptcy || copy[1] ? "decision-description" : undefined
      }
      aria-busy={blocked}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
    >
      <div className="decision-popup-ribbon">
        {pending?.kind === "island" ? (
          <h2 ref={headingRef} tabIndex={-1} id="decision-heading">
            {named(copy[0])}
          </h2>
        ) : (
          <span>
            {named(
              cardLayout
                ? t("Terrain de jeu", "Playground", "Sân Chơi")
                : copy[0],
            )}
          </span>
        )}
      </div>
      <motion.div
        className="decision-popup-inner"
        initial={reducedMotion ? false : { opacity: 0.7, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reducedMotion ? 0 : 0.28,
          ease: "easeOut",
        }}
      >
        <div className="decision-popup-topline">
          {kicker}
          <button
            type="button"
            className="icon-button decision-minimize"
            aria-label={t("Réduire le choix", "Minimize the decision")}
            onClick={dismiss}
          >
            <Icon name="minimize" size={17} />
          </button>
        </div>
        {pending?.kind !== "island" && (
          <h2 ref={headingRef} tabIndex={-1} id="decision-heading">
            {bankruptcy
              ? t("Déclarer faillite ?", "Declare bankruptcy?")
              : decisionTile !== undefined
                ? tileName(decisionTile, state.config)
                : copy[0]}
          </h2>
        )}
        {(bankruptcy || copy[1]) && (
          <p id="decision-description">
            {bankruptcy
              ? t(
                  "Cette décision est définitive. Vos propriétés seront remises à la banque.",
                  "This decision is final. Your properties will return to the bank.",
                )
              : copy[1]}
          </p>
        )}

        {pending?.kind === "career" ? (
          <CareerGallery
            options={pending.options}
            selected={
              selectedAction?.type === "ChooseCareer"
                ? selectedAction.career
                : pending.options[0]
            }
            disabled={blocked}
            onSelect={(career) => choose({ type: "ChooseCareer", career })}
          />
        ) : (
          <>
            <div className="decision-popup-story">
              <div className="decision-illustration">
                {rule ? (
                  <RulePrint rule={rule} title={copy[0]} />
                ) : pending?.kind === "island" ? (
                  <CardArt className="decision-island-art" card="Stranded" />
                ) : (
                  <CityIllustration
                    level={selectedLevel}
                    color={
                      PLAYER_COLORS[construction ? seat : (owner?.seat ?? seat)]
                    }
                    resort={resort}
                    flag
                  />
                )}
                {owner && (
                  <span className="decision-property">
                    <span style={{ color: PLAYER_COLORS[owner.seat] }}>
                      {owner.name}
                    </span>{" "}
                    · {levelName(property?.level ?? 0)}
                  </span>
                )}
              </div>
              <div className="decision-preview">
                <span className="decision-preview-name">
                  {bankruptcy
                    ? t("Fin de votre partie", "End of your game")
                    : selectedAction && "level" in selectedAction
                      ? resort
                        ? t("Plage", "Beach")
                        : levelName(selectedAction.level)
                      : selectedAction
                        ? actionLabel(selectedAction, state)
                        : t("Votre choix", "Your choice")}
                </span>
                <dl className="decision-ledger">
                  {pending?.kind === "loan-due" ? (
                    <>
                      <div>
                        <dt>
                          {t("Montant dû", "Total owed", "Tổng nợ đến hạn")}
                        </dt>
                        <dd>{money(pending.owed)}</dd>
                      </div>
                      <div className="ledger-main">
                        <dt>
                          {t(
                            "Intérêts pour refinancer",
                            "Interest to refinance",
                            "Lãi cần trả để đảo nợ",
                          )}
                        </dt>
                        <dd>{money(pending.interest)}</dd>
                      </div>
                      <div>
                        <dt>{t("Votre argent", "Your cash")}</dt>
                        <dd>{money(active?.cash ?? 0)}</dd>
                      </div>
                    </>
                  ) : pending?.kind === "hui" ? (
                    <>
                      <div>
                        <dt>{t("Cagnotte", "Current pot", "Quỹ hụi")}</dt>
                        <dd>{money(huiOf(state).pot)}</dd>
                      </div>
                      <div>
                        <dt>
                          {t(
                            "Intérêts réservés",
                            "Interest for final member",
                            "Lãi để lại cho người hốt chót",
                          )}
                        </dt>
                        <dd>{money(nextHuiBid(pending))}</dd>
                      </div>
                      <div className="ledger-main">
                        <dt>
                          {t(
                            "Gain net",
                            "Net if you win",
                            "Thực nhận nếu thắng",
                          )}
                        </dt>
                        <dd>
                          +{money(huiOf(state).pot - nextHuiBid(pending))}
                        </dd>
                      </div>
                    </>
                  ) : pending?.kind === "rent-card" ? (
                    <>
                      <div>
                        <dt>
                          {t(
                            "Loyer avant protection",
                            "Rent before protection",
                          )}
                        </dt>
                        <dd>{money(pending.amount)}</dd>
                      </div>
                      <div className="ledger-main">
                        <dt>{t("À payer", "Amount due")}</dt>
                        <dd>{money(cost)}</dd>
                      </div>
                    </>
                  ) : refund !== null ? (
                    <div className="ledger-main">
                      <dt>
                        {t("Revente à la banque", "Sell back to the bank")}
                      </dt>
                      <dd>+{money(refund)}</dd>
                    </div>
                  ) : selectedAction && cost > 0 ? (
                    <div className="ledger-main">
                      <dt>
                        {pending?.kind === "buy"
                          ? t("Prix total", "Total price")
                          : pending?.kind === "build"
                            ? t("Coût des travaux", "Building cost")
                            : t("À payer", "Amount due")}
                      </dt>
                      <dd>{money(cost)}</dd>
                    </div>
                  ) : (
                    <div className="ledger-main">
                      <dt>{t("Votre argent", "Your cash")}</dt>
                      <dd>{money(active?.cash ?? 0)}</dd>
                    </div>
                  )}
                  {rent !== null &&
                    !bankruptcy &&
                    pending?.kind !== "rent-card" && (
                      <div>
                        <dt>
                          {construction || pending?.kind === "buyout" || hosting
                            ? t("Nouveau loyer", "New rent")
                            : t("Loyer actuel", "Current rent")}
                        </dt>
                        <dd>{money(rent)}</dd>
                      </div>
                    )}
                  {salary > 0 && !bankruptcy && (
                    <div>
                      <dt>{t("Salaire au départ", "Salary at Start")}</dt>
                      <dd>+{money(salary)}</dd>
                    </div>
                  )}
                  {construction &&
                    decisionTile !== undefined &&
                    !bankruptcy && (
                      <div className="ledger-buyout">
                        <dt>
                          {t("Rachat par un adversaire", "Opponent buyout")}
                        </dt>
                        <dd>
                          {(() => {
                            const price = buyoutPriceAt(
                              state,
                              decisionTile,
                              selectedLevel,
                            );
                            return price === null
                              ? t("Protégé", "Protected")
                              : money(price);
                          })()}
                        </dd>
                      </div>
                    )}
                  {projectedCash !== null && !bankruptcy && (
                    <div
                      className="ledger-balance"
                      data-negative={projectedCash < 0}
                    >
                      <dt>
                        {refund !== null
                          ? t(
                              "Disponible pour la dette",
                              "Available to settle the debt",
                            )
                          : pending?.kind === "travel"
                            ? t("Après le voyage", "After the trip")
                            : t("Argent restant", "Cash remaining")}
                      </dt>
                      <dd>{money(projectedCash)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            <div className="decision-actions">
              {construction && !bankruptcy ? (
                levelSteps.length > 0 && (
                  <fieldset
                    className="decision-construction-steps"
                    style={{ "--steps": levelSteps.length } as CSSProperties}
                    aria-label={t(
                      "Choisir une construction",
                      "Choose a building level",
                    )}
                  >
                    {levelSteps.map(({ action, legal }) => {
                      const futureRent =
                        decisionTile !== undefined
                          ? previewPropertyRent(
                              state,
                              decisionTile,
                              seat,
                              action.level,
                            )
                          : 0;
                      const chosen =
                        legal &&
                        selectedAction !== undefined &&
                        actionKey(selectedAction) === actionKey(action);
                      return (
                        <ActionButton
                          type="button"
                          className="construction-choice"
                          key={actionKey(action)}
                          data-locked={!legal}
                          aria-pressed={legal ? chosen : undefined}
                          aria-label={
                            legal
                              ? t(
                                  `${actionLabel(action, state)} · loyer futur ${money(futureRent)}`,
                                  `${actionLabel(action, state)} · future rent ${money(futureRent)}`,
                                  `${actionLabel(action, state)} · tiền thuê sau này ${money(futureRent)}`,
                                )
                              : `${levelName(action.level)} · ${lockedReason(action.level)}`
                          }
                          disabledReason={
                            !legal
                              ? lockedReason(action.level)
                              : unavailableReason
                          }
                          disabled={blocked || !legal}
                          onClick={() => choose(action)}
                        >
                          <span
                            className="construction-pips"
                            aria-hidden="true"
                          >
                            {[0, 1, 2, 3, 4].map((step) => (
                              <i key={step} data-on={step <= action.level} />
                            ))}
                          </span>
                          <CityIllustration
                            level={action.level}
                            color={PLAYER_COLORS[seat]}
                          />
                          <span className="construction-name">
                            {levelName(action.level)}
                          </span>
                          <strong className="construction-cost">
                            {money(actionCost(state, action))}
                          </strong>
                          {legal && loanFor(action, state) > 0 && (
                            <span className="construction-rent">
                              {t("Prêt", "Loan", "Vay")}{" "}
                              {money(loanFor(action, state))}
                            </span>
                          )}
                          <span className="construction-rent">
                            {t("Loyer", "Rent")} {money(futureRent)}
                          </span>
                          <span
                            className="construction-selected"
                            aria-hidden="true"
                          >
                            {!legal ? (
                              <Icon name="lock" size={15} />
                            ) : chosen ? (
                              <Icon name="check" size={15} />
                            ) : null}
                          </span>
                        </ActionButton>
                      );
                    })}
                  </fieldset>
                )
              ) : destinations.length > 0 && !bankruptcy ? (
                <div className="destination-choice">
                  <label htmlFor="destination">
                    {pending?.kind === "sell"
                      ? t("Propriété à vendre", "Property to sell")
                      : pending?.kind === "host"
                        ? t("Ville hôte", "Host city")
                        : t("Destination", "Destination")}
                  </label>
                  <select
                    id="destination"
                    value={
                      selectedAction &&
                      "tile" in selectedAction &&
                      selectedAction.tile !== null
                        ? selectedAction.tile
                        : destinations[0]?.tile
                    }
                    disabled={blocked}
                    data-disabled-reason={unavailableReason}
                    onChange={(event) => {
                      const action = destinations.find(
                        (choice) => choice.tile === Number(event.target.value),
                      );
                      if (action) choose(action);
                    }}
                  >
                    {destinations.map((action) => (
                      <option key={actionKey(action)} value={action.tile}>
                        {tileName(action.tile, state.config)}
                        {action.type === "Sell"
                          ? ` · ${money(netSaleRefund(state, seat, action.tile))}`
                          : action.type === "ChooseHost"
                            ? ` · ×${nextChampionship(state, action.tile).multiplier}${actionCost(state, action) > 0 ? ` · ${money(actionCost(state, action))}` : ""}`
                            : ""}
                      </option>
                    ))}
                  </select>
                  {pending?.kind === "travel" && freeRoll && (
                    <fieldset
                      className="decision-other-choices"
                      aria-label={t(
                        "Choisir le lancer ou le voyage",
                        "Choose rolling or travel",
                      )}
                    >
                      <ActionButton
                        type="button"
                        className="button secondary"
                        aria-label={t(
                          "Choisir le lancer gratuit",
                          "Choose a free roll",
                        )}
                        aria-pressed={selectedAction?.type === "Roll"}
                        disabled={blocked}
                        disabledReason={unavailableReason}
                        onClick={() => choose(freeRoll)}
                      >
                        {t("Lancer gratuitement", "Roll for free")}
                      </ActionButton>
                      {destinationChoice && (
                        <ActionButton
                          type="button"
                          className="button secondary"
                          aria-label={t(
                            `Choisir le voyage vers ${tileName(destinationChoice.tile, state.config)}`,
                            `Choose travel to ${tileName(destinationChoice.tile, state.config)}`,
                            `Chọn du lịch tới ${tileName(destinationChoice.tile, state.config)}`,
                          )}
                          aria-pressed={selectedAction?.type === "Travel"}
                          disabled={blocked}
                          disabledReason={unavailableReason}
                          onClick={() => choose(destinationChoice)}
                        >
                          {t("Voyager ici", "Travel here")} ·{" "}
                          {money(actionCost(state, destinationChoice))}
                        </ActionButton>
                      )}
                    </fieldset>
                  )}
                </div>
              ) : pending?.kind === "island" ? (
                <fieldset
                  className="decision-other-choices"
                  aria-label={t(
                    "Choisir comment quitter l’île",
                    "Choose how to leave the Island",
                  )}
                >
                  {islandChoices.map((action) => {
                    const legal = actions.find(
                      (choice) => choice.type === action.type,
                    );
                    const reason = blocked
                      ? unavailableReason
                      : action.type === "UseEscapeCard"
                        ? active?.heldCards.some(isEscapeCard)
                          ? t(
                              "Cette carte ne peut pas être utilisée maintenant.",
                              "This card cannot be used right now.",
                              "Không thể sử dụng thẻ này vào lúc này.",
                            )
                          : state.config.escapeCard === true
                            ? t(
                                "Vous n’avez pas de carte d’évasion. Obtenez-la sur une case Chance ou Destin.",
                                "You do not have an escape card. Draw one on a Chance or Fortune space.",
                                "Bạn chưa có thẻ Ra Tù Miễn Phí. Hãy rút ở ô Cơ Hội hoặc Khí Vận.",
                              )
                            : t(
                                "Les cartes d’évasion ne font pas partie des règles de cette salle.",
                                "Escape cards are not part of this room’s rules.",
                                "Phòng này không bật thẻ Ra Tù Miễn Phí.",
                              )
                        : t(
                            "Pas assez d’argent",
                            "Not enough cash",
                            "Không đủ tiền mặt",
                          );
                    return (
                      <ActionButton
                        type="button"
                        key={actionKey(action)}
                        className="button secondary"
                        data-locked={!legal}
                        aria-pressed={
                          legal
                            ? selectedAction?.type === action.type
                            : undefined
                        }
                        disabled={blocked || !legal}
                        disabledReason={reason}
                        onClick={() => legal && choose(legal)}
                      >
                        {!legal && <Icon name="lock" size={16} />}
                        {actionLabel(action, state)}
                      </ActionButton>
                    );
                  })}
                </fieldset>
              ) : choices.length > 1 && !bankruptcy ? (
                <fieldset
                  className="decision-other-choices"
                  aria-label={t("Choisir une action", "Choose an action")}
                >
                  {choices.map((action) => (
                    <ActionButton
                      type="button"
                      key={actionKey(action)}
                      className="button secondary"
                      aria-pressed={
                        selectedAction &&
                        actionKey(selectedAction) === actionKey(action)
                      }
                      disabled={blocked}
                      disabledReason={unavailableReason}
                      onClick={() => choose(action)}
                    >
                      {actionLabel(action, state)}
                    </ActionButton>
                  ))}
                </fieldset>
              ) : null}
            </div>
          </>
        )}
        <div className="decision-confirmation">
          {decline && (
            <ActionButton
              type="button"
              className="button quiet"
              data-kb-selected={selectedAction?.type === "Decline"}
              disabled={blocked}
              disabledReason={unavailableReason}
              onClick={() => {
                if (pending?.kind === "sell") {
                  if (bankruptcy && fallbackChoice) choose(fallbackChoice);
                  else choose(decline);
                } else act(decline);
              }}
            >
              {bankruptcy
                ? t("Revenir aux ventes", "Back to property sales")
                : actionLabel(decline, state)}
            </ActionButton>
          )}
          <ActionButton
            type="button"
            className={`button primary decision-confirm ${bankruptcy ? "decision-bankruptcy" : ""}`}
            disabled={blocked || !selectedAction}
            disabledReason={unavailableReason}
            onClick={confirm}
          >
            {blocked
              ? t("Veuillez patienter…", "Please wait…")
              : selectedAction
                ? confirmLabel(selectedAction, state, seat)
                : t("Choisir une option", "Choose an option")}
            <Icon name="arrow" size={20} />
          </ActionButton>
        </div>
        <p className="decision-kb-hint" aria-hidden="true">
          {t(
            "← → Choisir · Entrée / Espace Confirmer",
            "← → Select · Enter / Space Confirm",
            "← → Di chuyển chọn · Enter / Space Xác nhận",
          )}
        </p>
      </motion.div>
    </dialog>,
    document.body,
  );
}
