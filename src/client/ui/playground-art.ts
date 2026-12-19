import type { ExtraRule } from "../../shared/engine/index.js";

export type RuleKey =
  | ExtraRule
  | "constructionLoans"
  | "creditRating"
  | "refinance"
  | "choiHui";

// Original card prints. Missing prints use the rule text, never an unrelated card.
const PRINTS: Record<RuleKey, string | null> = {
  constructionLoans: "construction-loan",
  creditRating: "credit-rating",
  refinance: "refinance",
  p2pLending: "peer-loan",
  foreclosureAuction: "debt-auction",
  cycles: "cycles",
  bubbles: "bubbles",
  infrastructure: "infrastructure",
  inflation: "inflation",
  bonds: "bonds",
  mall: null,
  jointVenture: "joint-venture",
  zoning: null,
  eminentDomain: "eminent-domain",
  sublease: "sublease",
  maintenance: "maintenance",
  takeover: "takeover",
  insurance: "insurance",
  reverseAuction: "reverse-auction",
  alliances: "alliance",
  communityService: "community-service",
  tolls: "tolls",
  progressiveTax: "progressive-tax",
  vacantTax: "vacant-tax",
  inheritance: "inheritance",
  communityFund: "community-fund",
  deposits: "deposits",
  venture: "venture",
  chapter11: "chapter-11",
  careers: "careers",
  choiHui: "choi-hui",
};

export function ruleImage(key: RuleKey): string | null {
  const print = PRINTS[key];
  return print ? `/assets/playground/${print}.png` : null;
}
