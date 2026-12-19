import type { ExtraRule } from "../../shared/engine/index.js";

export type RuleKey =
  | ExtraRule
  | "constructionLoans"
  | "creditRating"
  | "refinance"
  | "choiHui";

// The numbers identify the owner's files, independently of display order.
const PRINTS: Record<RuleKey, number> = {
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

const localPrints: Record<string, string> =
  import.meta.env.LOCAL_RULE_PRINTS ?? {};

export function ruleImage(key: RuleKey): string | null {
  return localPrints[PRINTS[key]] ?? null;
}
