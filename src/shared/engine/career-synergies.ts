import {
  type Career,
  PLAYGROUND_CARDS,
  type PlaygroundCardId,
} from "./types.js";

/**
 * Canonical mapping from each of the 50 Playground Event cards to the
 * Professions that have explicit gameplay or thematic synergy with it.
 * Used as default recommendations when a room leader selects professions.
 */
export const PLAYGROUND_CARD_CAREERS: Readonly<
  Record<PlaygroundCardId, readonly Career[]>
> = {
  depositFlip: ["appraiser", "auctioneer", "broker"],
  subdivideLot: ["appraiser", "broker", "inspector"],
  ghostProject: ["broker", "kol", "inspector", "appraiser", "detective"],
  cheapContractor: ["contractor", "detective", "lawyer"],
  shortSellMarket: ["stock_shark", "lawyer"],
  cryptoCrash: ["stock_shark", "ai_founder", "detective"],
  creditLine: ["banker", "pawnbroker", "accountant", "hui_master"],
  forcedBuyout: ["stock_shark", "appraiser", "broker", "pawnbroker"],
  angelFund: ["ai_founder", "philanthropist", "hui_master"],
  freezeAccount: ["lawyer", "banker"],
  recordDividend: ["stock_shark", "logistics", "green_energy"],
  highwayPlan: ["contractor", "broker"],
  buildPermit: ["architect", "contractor", "inspector"],
  greenProject: ["green_energy", "architect", "philanthropist"],
  buildingInspection: ["inspector", "contractor", "lawyer"],
  busRoute: ["architect", "logistics", "fnb_owner"],
  publicWorks: ["contractor", "philanthropist"],
  reclaimVacant: ["broker"],
  stalledZoning: ["inspector", "lawyer"],
  illegalFloor: ["contractor", "detective"],
  taxAudit: ["accountant", "lawyer"],
  landDispute: ["lawyer", "appraiser", "detective"],
  fireIncident: ["inspector", "contractor", "philanthropist", "insurer"],
  propertyInsurance: ["banker", "accountant", "insurer"],
  economicCourt: ["lawyer", "detective"],
  newLandLaw: ["broker"],
  urbanFee: ["architect", "contractor"],
  reclaimLease: ["appraiser", "lawyer"],
  assetSeizure: ["lawyer", "auctioneer", "pawnbroker"],
  villageCharter: ["philanthropist", "fnb_owner"],
  expandPremises: ["architect", "broker"],
  strategicPartner: ["stock_shark", "logistics"],
  materialSurge: ["contractor", "architect", "accountant"],
  mediaPromo: ["ai_founder", "fnb_owner", "philanthropist", "kol"],
  nationalGrid: ["green_energy"],
  trademarkSet: ["lawyer", "ai_founder"],
  streetFestival: ["fnb_owner", "philanthropist", "kol"],
  transitHub: ["logistics"],
  laborStrike: ["contractor", "lawyer", "accountant"],
  digitalTransform: ["ai_founder", "banker"],
  globalFund: ["stock_shark", "ai_founder", "logistics"],
  energyCrisis: ["green_energy", "accountant", "contractor"],
  backTax: ["lawyer", "accountant", "appraiser"],
  urbanLockdown: ["logistics"],
  floodDisaster: ["contractor", "philanthropist", "lawyer", "insurer"],
  worldExpo: ["logistics", "fnb_owner", "philanthropist"],
  megaSports: ["fnb_owner", "auctioneer"],
  nationalAudit: ["accountant", "banker", "lawyer", "hui_master"],
  marketFreeze: ["broker"],
  smartCityEra: ["ai_founder", "green_energy", "architect"],
};

/**
 * Returns every Playground Event card compatible with at least one of the
 * supplied professions, preserving canonical deck order.
 */
export function compatiblePlaygroundCards(
  careers: readonly Career[],
): PlaygroundCardId[] {
  if (careers.length === 0) return [];
  const active = new Set(careers);
  return PLAYGROUND_CARDS.filter((card) =>
    PLAYGROUND_CARD_CAREERS[card].some((career) => active.has(career)),
  );
}
