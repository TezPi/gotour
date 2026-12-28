import type {
  Career,
  ExtraRule,
  PlaygroundCardId,
} from "../../shared/engine/index.js";

export type RuleKey =
  | ExtraRule
  | "constructionLoans"
  | "creditRating"
  | "refinance";

// The numbers identify the owner's files, independently of display order.
// Rules without a print fall back cleanly to the vector RuleCard SVG.
const PRINTS: Partial<Record<RuleKey, number>> = {
  constructionLoans: 1,
  creditRating: 2,
  refinance: 3,
  p2pLending: 4,
  foreclosureAuction: 5,
  cycles: 6,
  bubbles: 7,
  infrastructure: 8,
  inflation: 9,
  bonds: 10,
  mall: 11,
  jointVenture: 12,
  zoning: 13,
  eminentDomain: 14,
  sublease: 15,
  maintenance: 16,
  takeover: 17,
  insurance: 18,
  reverseAuction: 19,
  alliances: 20,
  communityService: 21,
  tolls: 22,
  progressiveTax: 23,
  vacantTax: 24,
  inheritance: 25,
  communityFund: 26,
  deposits: 27,
  venture: 28,
  chapter11: 29,
  careers: 30,
  choiHui: 31,
};

// High-resolution illustrated emerald cards provided for the expanded San Choi rules.
const CUSTOM_CARD_PRINTS: Partial<Record<RuleKey, string>> = {
  foreclosureAuction: "/assets/playground-cards/foreclosureAuction.jpg",
  eminentDomain: "/assets/playground-cards/eminentDomain.jpg",
  takeover: "/assets/playground-cards/takeover.jpg",
  cornerGoldLand: "/assets/playground-cards/cornerGoldLand.jpg",
  homestay: "/assets/playground-cards/homestay.jpg",
  heritageZone: "/assets/playground-cards/heritageZone.jpg",
  compoundEstate: "/assets/playground-cards/compoundEstate.jpg",
  foundationCollapse: "/assets/playground-cards/foundationCollapse.jpg",
  residentialZoning: "/assets/playground-cards/residentialZoning.jpg",
  hotLoan: "/assets/playground-cards/hotLoan.jpg",
};

export function ruleImage(key: RuleKey): string | null {
  const custom = CUSTOM_CARD_PRINTS[key];
  if (custom) return custom;
  const number = PRINTS[key];
  return number === undefined ? null : `/assets/playground/${number}.png`;
}

export function careerImage(career: Career): string {
  return `/assets/careers/${career}.jpg`;
}

export function playgroundCardImage(card: PlaygroundCardId): string {
  return `/assets/playground-cards/${card}.jpg`;
}
