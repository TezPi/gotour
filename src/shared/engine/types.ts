import type { CountryMapId } from "../board/country-maps.js";
import type {
  BoardRule,
  BoardSize,
  BuildLevel,
  ChanceRule,
  EconomyRule,
  WorldTourRule,
} from "../board/types.js";

export const ALL_SEATS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
export type Seat = (typeof ALL_SEATS)[number];
export type SeatInfo = {
  readonly playerId: string;
  readonly name: string;
  readonly control: "human" | "bot";
  /** An individual bot's choice, frozen when its match starts. */
  readonly botDifficulty?: BotDifficulty;
  /**
   * The table seat (colour and token). Defaults to the list index, so a room
   * of 2 to 8 players can keep the seats they chose in the lobby.
   */
  readonly seat?: Seat;
};
export type GameConfig = {
  readonly gameId: string;
  readonly countryMap?: CountryMapId;
  readonly maxPlayers?: number;
  /** Custom board tile count (32 = 24 landmarks, 40 = 32 landmarks, 48 = 39 landmarks). */
  readonly boardSize?: BoardSize;
  readonly startingCash: number;
  readonly startSalary: number;
  readonly roundLimit: number;
  readonly decisionSeconds?: number;
  /** null disables time and round limits; undefined retains round-only games. */
  readonly timeLimitMinutes?: number | null;
  readonly festivalCount?: number;
  /** Missing on saved rooms before version 12: retain the original random draw. */
  readonly festivalDistribution?: "spread" | "random";
  /** Missing on older saves: retain the economy's original resort festivals. */
  readonly resortFestivals?: boolean;
  readonly lineMonopoly?: boolean;
  readonly tripleMonopoly?: boolean;
  /** Missing on saved matches made before the option: they keep the win enabled. */
  readonly resortMonopoly?: boolean;
  readonly hotelsDirectly?: boolean;
  /** Missing on existing saves: preserve the original lap-only hotel rule. */
  readonly hotelPurchaseRule?: "staged-hotels" | "legacy-lap";
  /** Missing on existing saves: preserve the prototype economy and Landmark. */
  readonly economyRule?: EconomyRule;
  /** Missing on saved matches: keep the original production tile indices. */
  readonly boardRule?: BoardRule;
  /** Missing on saves before rules version 6: own properties only when none is free. */
  readonly worldTourRule?: WorldTourRule;
  /** Missing on saves before rules version 8: four resorts pay what three do. */
  readonly fourResortRent?: boolean;
  /** Missing on saves before rules version 8: a bought-out city is not built on. */
  readonly buildAfterBuyout?: boolean;
  /** Missing on saves before rules version 11: landing on Start pays a flat salary. */
  readonly startLandingBonus?: boolean;
  /** Missing on saves before rules version 9: retain the original Chance deck. */
  readonly escapeCard?: boolean;
  /** Missing on saves before rules version 10: the original card set. */
  readonly chanceRule?: ChanceRule;
  /** Missing on saves before rules version 11: their recorded order stays shuffled. */
  readonly turnOrderRule?: "clockwise" | "shuffled";
  /** An explicit room rule wins; old prototype saves default to 50%. */
  readonly sellBackPercent?: 50 | 100;
  /** Missing on saves before rules version 14: a forced sale stops at zero. */
  readonly sellBeyondDebt?: boolean;
  readonly extraRollOnDouble?: boolean;
  /** Missing on existing saves: the third consecutive double sends you to the island. */
  readonly tripleDoubleToIsland?: boolean;
  readonly botCanBuild?: boolean;
  /** Missing on saved matches: retain Medium decisions. */
  readonly botDifficulty?: BotDifficulty;
  readonly giftCanBankrupt?: boolean;
  /**
   * "classic" uses the separate 16-card Cơ Hội and 16-card Khí Vận decks;
   * "cotyphu" the separate 21-card Cờ Tỷ Phú Cơ Hội and Khí Vận decks.
   */
  readonly cardDeck?: CardDeckMode;
  /** Construction loans, credit tiers and foreclosure; off when missing. */
  readonly constructionLoans?: boolean;
  /** Expanded "Sân Chơi" rules switched on for this room. */
  readonly extraRules?: readonly ExtraRule[];
  /** Individual cards chosen from the 50-card Playground deck; undefined uses all 50 when playgroundEvents is on. */
  readonly playgroundCards?: readonly PlaygroundCardId[];
  /** Custom subset of the 20 Professions enabled for this match; undefined uses all 20 when careers is on. */
  readonly enabledCareers?: readonly Career[];
};
/** The expanded rules a room can switch on, by their Sân Chơi number. */
export const EXTRA_RULES = [
  "cycles", // 6
  "bubbles", // 7
  "infrastructure", // 8
  "inflation", // 9
  "eminentDomain", // 14
  "maintenance", // 16
  "takeover", // 17
  "tolls", // 22
  "progressiveTax", // 23
  "vacantTax", // 24
  "communityFund", // 26
  "bonds", // 10
  "mall", // 11
  "zoning", // 13
  "insurance", // 18
  "communityService", // 21
  "inheritance", // 25
  "deposits", // 27
  "venture", // 28
  "chapter11", // 29
  "careers", // 30
  "p2pLending", // 4
  "foreclosureAuction", // 5
  "jointVenture", // 12
  "sublease", // 15
  "reverseAuction", // 19
  "alliances", // 20
  "choiHui", // 31
  "bankLoans", // 32
  "cornerGoldLand", // 33
  "homestay", // 34
  "heritageZone", // 35
  "compoundEstate", // 36
  "foundationCollapse", // 37
  "residentialZoning", // 38
  "hotLoan", // 39
  "playgroundEvents", // 40
] as const;
/** 50-card San Choi Policy & Event Deck (rule 40). */
export const PLAYGROUND_CARDS = [
  "depositFlip",
  "subdivideLot",
  "ghostProject",
  "cheapContractor",
  "shortSellMarket",
  "cryptoCrash",
  "creditLine",
  "forcedBuyout",
  "angelFund",
  "freezeAccount",
  "recordDividend",
  "highwayPlan",
  "buildPermit",
  "greenProject",
  "buildingInspection",
  "busRoute",
  "publicWorks",
  "reclaimVacant",
  "stalledZoning",
  "illegalFloor",
  "taxAudit",
  "landDispute",
  "fireIncident",
  "propertyInsurance",
  "economicCourt",
  "newLandLaw",
  "urbanFee",
  "reclaimLease",
  "assetSeizure",
  "villageCharter",
  "expandPremises",
  "strategicPartner",
  "materialSurge",
  "mediaPromo",
  "nationalGrid",
  "trademarkSet",
  "streetFestival",
  "transitHub",
  "laborStrike",
  "digitalTransform",
  "globalFund",
  "energyCrisis",
  "backTax",
  "urbanLockdown",
  "floodDisaster",
  "worldExpo",
  "megaSports",
  "nationalAudit",
  "marketFreeze",
  "smartCityEra",
] as const;
export type PlaygroundCardId = (typeof PLAYGROUND_CARDS)[number];
/** What one player can propose to another (rules 4, 12, 15, 20). */
export type Offer =
  | { readonly type: "loan"; readonly tile: number }
  | { readonly type: "venture"; readonly tile: number }
  | { readonly type: "lease"; readonly tile: number }
  | { readonly type: "alliance" };
export const CAREERS = [
  "contractor",
  "banker",
  "broker",
  "lawyer",
  "hui_master",
  "inspector",
  "kol",
  "stock_shark",
  "logistics",
  "architect",
  "appraiser",
  "fnb_owner",
  "insurer",
  "pawnbroker",
  "ai_founder",
  "detective",
  "auctioneer",
  "accountant",
  "philanthropist",
  "green_energy",
] as const;
export type Career = (typeof CAREERS)[number];
export type Cover = "disaster" | "default";
export type ExtraRule = (typeof EXTRA_RULES)[number];
export type EconomyPhase = "stable" | "boom" | "recession";
/** A savings circle. The bank holds the pot and reserves bids for the last member. */
export type HuiState = {
  readonly pot: number;
  readonly interest: number;
  readonly paid: readonly Seat[];
  readonly collected: readonly Seat[];
};
/** Table-wide economy of the expanded rules. */
export type EconomyState = {
  readonly phase: EconomyPhase;
  /** Doubles rolled in a row, by anyone. */
  readonly doubles: number;
  /** Community relief fund, held by the bank until paid out. */
  readonly fund: number;
  readonly hui?: HuiState;
  /** Material price surge (+50% build cost) until this round. */
  readonly materialSurgeUntilRound?: number;
  /** Real estate market freeze (no buyouts, 2x build cost) until this round. */
  readonly marketFreezeUntilRound?: number;
  /** Board side (0..3) locked down until this round (no buy/build/rent). */
  readonly lockdownSide?: {
    readonly side: number;
    readonly untilRound: number;
  };
  /** Board side (0..3) under stalled zoning (no builds) until this round. */
  readonly stalledSide?: { readonly side: number; readonly untilRound: number };
  /** Board side (0..3) hosting Mega Sports (+40% rent) until this round. */
  readonly sportsSide?: { readonly side: number; readonly untilRound: number };
  /** Board side (0..3) upgraded with Public Works (+15% rent). */
  readonly publicWorksSides?: readonly number[];
  /** Highway plan active (+30% resort & adjacent rent). */
  readonly highwayActive?: true;
  /** Smart City Era active (+15,000 hotel/mall stop bonus). */
  readonly smartCityEra?: true;
  /** Most recently drawn San Choi Policy/Event card. */
  readonly lastPlaygroundCard?: {
    readonly seat: Seat;
    readonly card: PlaygroundCardId;
    readonly round: number;
  };
};
export type PlayerExtras = {
  /** Odd move totals in a row (maintenance). */
  readonly oddStreak?: number;
  /** Bank bonds held, each at its face value. */
  readonly bonds?: number;
  readonly deposit?: { readonly amount: number; readonly maturesLap: number };
  /** The round of this player's last bank operation (one per round). */
  readonly financeRound?: number;
  readonly disasterCover?: true;
  readonly defaultCover?: true;
  /** Bankruptcy protection: debts frozen until this lap. */
  readonly protectedUntilLap?: number;
  readonly usedProtection?: true;
  readonly career?: Career;
  /** Round when the player's active career skill is ready again (3-round cooldown). */
  readonly skillReadyRound?: number;
  /** Detective dossier expose: career skill locked until this round. */
  readonly skillLockedUntilRound?: number;
  /** Logistics skill: signed offset (-2..+2) applied to the next move dice total. */
  readonly diceAdjust?: -2 | -1 | 1 | 2;
  /** Contractor passive: first Start crossing on a construction loan waives interest. */
  readonly loanFirstLapFree?: true;
  /** Lawyer active skill: auto-cancels the next fine, tax or bad-card charge. */
  readonly lawyerImmunity?: true;
  /** Banker active skill: 10% extra discount on the next buyout or auction purchase. */
  readonly badDebtDiscount?: true;
  /** Broker active skill fallback: 15% deposit discount on next unowned land buy. */
  readonly brokerDepositReady?: true;
  /** Insurer active skill: protected by an insurer until this round. */
  readonly insuredBy?: { readonly seat: Seat; readonly untilRound: number };
  /** Unsecured hot loan (rule 39) repaid with interest on dueLap. */
  readonly hotLoan?: {
    readonly owed: number;
    readonly dueLap: number;
  };
  /** Account frozen (no buy/build) until this round. */
  readonly accountFrozenUntilRound?: number;
  /** Construction labor strike (no building) until this round. */
  readonly strikeUntilRound?: number;
  /** VIP credit line audit shield + bonus loan capacity. */
  readonly vipCredit?: true;
  /** Digital transformation (+15,000 rent bonus on owned properties). */
  readonly digitalApp?: true;
  /** Fast-track build permit (-15% next build cost). */
  readonly buildPermitReady?: true;
  /** Round of last Playground event card draw (one per round). */
  readonly playgroundCardRound?: number;
  /** A loan from another player, secured on one property (rule 4). */
  readonly p2pLoan?: {
    readonly lender: Seat;
    readonly owed: number;
    readonly dueLap: number;
    readonly tile: number;
  };
  /** Real estate alliance partner (rule 20). */
  readonly ally?: Seat;
};
export type PropertyExtras = {
  /** Laps this city stayed empty at its owner's passes of Start. */
  readonly vacantLaps?: number;
  /** A burst bubble: reduced rent until this round. */
  readonly burstUntilRound?: number;
  /** A Hotel converted into a shopping mall. */
  readonly mall?: true;
  /** Rezoned into another country's set. */
  readonly country?: string;
  /** Joint venture partner sharing half the rent (rule 12). */
  readonly partner?: Seat;
  /** A tenant who may build here and keeps most of the rent (rule 15). */
  readonly tenant?: { readonly seat: Seat; readonly untilRound: number };
  /** Inspector active skill: property sealed (zero rent, no build) until this round. */
  readonly sealedUntilRound?: number;
  /** KOL active skill: viral check-in trend (+40% rent) until this round. */
  readonly trendUntilRound?: number;
  /** Architect active skill: peak tourism season (+40% rent for color set) until this round. */
  readonly seasonUntilRound?: number;
  /** AI Founder active skill: Smart AI (+25% rent, immune to power cuts/bubbles) until this round. */
  readonly smartAiUntilRound?: number;
  /** F&B Owner active skill: pop-up booth earning +15,000 per stop until this round. */
  readonly fnbBooth?: { readonly owner: Seat; readonly untilRound: number };
  /** Appraiser active skill: revalued buyout/auction price (+/-20%) until this round. */
  readonly revaluedPercent?: number;
  readonly revaluedUntilRound?: number;
  /** Green Energy active skill: green grid installed (no traditional build surcharge). */
  readonly greenGrid?: true;
  /** Homestay / Airbnb active: pays out when anyone rolls 7 or 11 (9 for AI Founder). */
  readonly homestay?: true;
  /** Protected Heritage Zone: +40% rent, immune to quake/buyout, capped below Hotel. */
  readonly heritage?: true;
  /** Gated Compound Estate: +20% (+30% AI/Green) rent, immune to buyout/swap. */
  readonly compound?: true;
  /** Raw land bought under Residential Zoning (rule 38): build locked until zoned after readyRound. */
  readonly rawLandReadyRound?: number;
  /** Property-level disaster/fire insurance active until this round. */
  readonly insuredUntilRound?: number;
  /** Bus Stop placed (+10% rent, +15,000 stop fee). */
  readonly busStop?: true;
  /** Media Promo active (+10,000 service fee per rival stop). */
  readonly mediaPromo?: true;
  /** Trademark registered on this city (+20% rent). */
  readonly trademarked?: true;
  /** Transit Hub upgraded resort (x2 rent). */
  readonly transitHub?: true;
  /** Commercial premises expanded (+25% rent). */
  readonly expanded?: true;
  /** National Grid upgraded utility/resort (+15,000 stop bonus). */
  readonly nationalGrid?: true;
  /** Commercial Complex merged under New Land Law (+35% rent). */
  readonly commercialComplex?: true;
  /** Angel investor sharing 30% rent. */
  readonly angelInvestor?: Seat;
  /** Cheap contractor shoddy build (-20% rent). */
  readonly shoddyBuild?: true;
  /** Ghost project signboard active (+30,000 survey fee on rival buyout). */
  readonly ghostSign?: true;
};
export type CreditTier = "S" | "A" | "B" | "C";
export type Credit = { readonly tier: CreditTier; readonly onTime: number };
/** A bank loan secured by one property, or unsecured (null) at tier S. */
export type BuildLoan = {
  readonly tile: number | null;
  readonly principal: number;
  /** Principal plus the interest added on each pass of Start. */
  readonly owed: number;
  readonly rate: number;
  /** Due once the borrower's lap count reaches this value. */
  readonly dueLap: number;
};
export type CardDeckMode = "classic" | "reworked" | "cotyphu";
export type BotDifficulty = "easy" | "medium" | "hard";
export const LEGACY_CHANCE_CARDS = [
  "Grand Tour",
  "Stranded",
  "Jet Set",
  "Stadium Call",
  "Windfall",
  "Parking Fine",
  "Birthday",
  "Audit",
  "Guardian Angel",
  "Coupon",
  "Earthquake",
  "Land Swap",
  "Detour",
  "Contractor",
  "Rescue Boat",
  "Charity",
] as const;
/** Reworked decks only (rules version 10). */
export const REWORKED_CHANCE_CARDS = [
  "Tailwind",
  "Power Cut",
  "Forced Sale",
  "Shield",
  "Patron",
  "Fan Trip",
  "Gift",
  "Roll Again",
] as const;
export const CHANCE_CARDS = [
  ...LEGACY_CHANCE_CARDS,
  "Escape",
  ...REWORKED_CHANCE_CARDS,
] as const;
/** Classic 16 Cơ Hội (Chance) cards. */
export const CLASSIC_CHANCE_CARDS = [
  "ChanceAdvanceStart",
  "ChanceTopEstate",
  "ChanceMidAvenue",
  "ChanceEarlyAvenue",
  "ChanceNearestUtility",
  "ChanceNearestStation",
  "ChanceFirstStation",
  "ChanceNextStation",
  "ChanceFreeEscape",
  "ChanceBackThree",
  "ChanceGoToJail",
  "ChancePropertyRepair",
  "ChanceSpeedFine",
  "ChanceBankDividend",
  "ChanceChairman",
  "ChanceLoanMatures",
] as const;
/** Classic 16 Khí Vận (Fortune) cards. */
export const CLASSIC_FORTUNE_CARDS = [
  "FortuneAdvanceStart",
  "FortuneBankInterest",
  "FortuneDoctorFee",
  "FortuneStockSale",
  "FortuneFreeEscape",
  "FortuneGoToJail",
  "FortuneHolidayFund",
  "FortuneTaxRefund",
  "FortuneBirthday",
  "FortuneLifeInsurance",
  "FortuneHospitalFee",
  "FortuneSchoolFee",
  "FortuneConsultFee",
  "FortuneStreetRepair",
  "FortuneBeautyPrize",
  "FortuneInheritance",
] as const;
export const CLASSIC_CARDS = [
  ...CLASSIC_CHANCE_CARDS,
  ...CLASSIC_FORTUNE_CARDS,
] as const;
/** The 21 Cờ Tỷ Phú Cơ Hội cards. */
export const CTP_CHANCE_CARDS = [
  "CtpLandFever",
  "CtpPositionSwap",
  "CtpQuake",
  "CtpBlackFriday",
  "CtpZoning",
  "CtpFireSale",
  "CtpGamble",
  "CtpVisitIsland",
  "CtpExpress",
  "CtpShakeUp",
  "CtpViral",
  "CtpAssetSwap",
  "CtpRichSteal",
  "CtpInsurance",
  "CtpWorldTicket",
  "CtpMonopolyContract",
  "CtpStormRide",
  "CtpGetaway",
  "CtpAllyRelief",
  "CtpGoldenChance",
  "CtpMaterialStorm",
] as const;
/** The 21 Cờ Tỷ Phú Khí Vận cards. */
export const CTP_FORTUNE_CARDS = [
  "CtpForcedHouseSale",
  "CtpJackpot",
  "CtpStartup",
  "CtpPropertyTax",
  "CtpDisasterFund",
  "CtpDividend",
  "CtpTaxRaid",
  "CtpSlushFund",
  "CtpScandal",
  "CtpFarmRescue",
  "CtpStartupPartner",
  "CtpAppeal",
  "CtpWedding",
  "CtpCommunity",
  "CtpCrisis",
  "CtpLottery",
  "CtpInheritance",
  "CtpHealthInsurance",
  "CtpRecession",
  "CtpCraftFair",
  "CtpBailout",
] as const;
export const CTP_CARDS = [
  ...CTP_CHANCE_CARDS,
  ...CTP_FORTUNE_CARDS,
  "CtpEstate",
] as const;
export type CtpChanceCard = (typeof CTP_CHANCE_CARDS)[number];
export type CtpFortuneCard = (typeof CTP_FORTUNE_CARDS)[number];
export type CtpCard = (typeof CTP_CARDS)[number] | "CtpEstate";
export type ClassicChanceCard = (typeof CLASSIC_CHANCE_CARDS)[number];
export type ClassicFortuneCard = (typeof CLASSIC_FORTUNE_CARDS)[number];
export type ClassicCard = (typeof CLASSIC_CARDS)[number];
export type PolytourChanceCard = (typeof CHANCE_CARDS)[number];
export type ChanceCard = PolytourChanceCard | ClassicCard | CtpCard;
export function isCtpCard(card: ChanceCard): card is CtpCard {
  return (CTP_CARDS as readonly string[]).includes(card);
}
/** Cards that belong to a separate Khí Vận deck, classic or Cờ Tỷ Phú. */
export function isFortuneDeckCard(card: ChanceCard): boolean {
  return (
    (CLASSIC_FORTUNE_CARDS as readonly string[]).includes(card) ||
    (CTP_FORTUNE_CARDS as readonly string[]).includes(card)
  );
}
/** Cards that cost the drawer money, a turn or ground; framed as bad cards. */
export const BAD_CHANCE_CARDS: readonly ChanceCard[] = [
  "Stranded",
  "Parking Fine",
  "Audit",
  "Charity",
  "Detour",
  "Fan Trip",
  "Gift",
  "ChanceBackThree",
  "ChanceGoToJail",
  "ChancePropertyRepair",
  "ChanceSpeedFine",
  "ChanceChairman",
  "FortuneDoctorFee",
  "FortuneGoToJail",
  "FortuneHospitalFee",
  "FortuneSchoolFee",
  "FortuneStreetRepair",
  "CtpGamble",
  "CtpVisitIsland",
  "CtpShakeUp",
  "CtpStormRide",
  "CtpGetaway",
  "CtpStartup",
  "CtpPropertyTax",
  "CtpDisasterFund",
  "CtpTaxRaid",
  "CtpScandal",
  "CtpFarmRescue",
  "CtpWedding",
  "CtpCrisis",
  "CtpInheritance",
  "CtpRecession",
];
/** Attacks a Shield absorbs: the first one aimed at a shielded property. */
export const SHIELDED_CARDS: readonly ChanceCard[] = [
  "Earthquake",
  "Power Cut",
  "Forced Sale",
  "Land Swap",
  "CtpQuake",
  "CtpZoning",
  "CtpFireSale",
  "CtpAssetSwap",
  "CtpMaterialStorm",
  "CtpForcedHouseSale",
];
export type RentCard = "Guardian Angel" | "Coupon" | "CtpInsurance";
export type EscapeCard =
  | "Escape"
  | "ChanceFreeEscape"
  | "FortuneFreeEscape"
  | "CtpAppeal";
/** Bailout is held but never chosen: it opens a loan when cash runs out. */
export type KeepCard = RentCard | EscapeCard | "CtpBailout";
export function isEscapeCard(card: ChanceCard): card is EscapeCard {
  return (
    card === "Escape" ||
    card === "ChanceFreeEscape" ||
    card === "FortuneFreeEscape" ||
    card === "CtpAppeal"
  );
}
export function isRentCard(card: ChanceCard): card is RentCard {
  return (
    card === "Guardian Angel" || card === "Coupon" || card === "CtpInsurance"
  );
}
export function isKeepCard(card: ChanceCard): card is KeepCard {
  return isRentCard(card) || isEscapeCard(card) || card === "CtpBailout";
}
export function isClassicFortuneCard(
  card: ChanceCard,
): card is ClassicFortuneCard {
  return (CLASSIC_FORTUNE_CARDS as readonly string[]).includes(card);
}
export function isClassicChanceCard(
  card: ChanceCard,
): card is ClassicChanceCard {
  return (CLASSIC_CHANCE_CARDS as readonly string[]).includes(card);
}
export type TargetCard =
  | "Earthquake"
  | "Land Swap"
  | "Contractor"
  | "Power Cut"
  | "Forced Sale"
  | "Shield"
  | "Patron"
  | "Gift"
  | "CtpLandFever"
  | "CtpQuake"
  | "CtpZoning"
  | "CtpFireSale"
  | "CtpAssetSwap"
  | "CtpWorldTicket"
  | "CtpMonopolyContract"
  | "CtpMaterialStorm"
  | "CtpForcedHouseSale"
  | "CtpEstate";
/** Cards that make the drawer pick another player. */
export type PlayerCard = "CtpPositionSwap" | "CtpAllyRelief";
export type PlayerState = {
  readonly playerId: string;
  readonly name: string;
  readonly control: "human" | "bot";
  /** Missing saved fields use the match's default, then Medium. */
  readonly botDifficulty?: BotDifficulty;
  readonly seat: Seat;
  readonly cash: number;
  readonly position: number;
  readonly laps: number;
  readonly onIsland: boolean;
  readonly islandTurns: number;
  readonly bankrupt: boolean;
  readonly properties: readonly number[];
  readonly heldCards: readonly KeepCard[];
  readonly travelPending: boolean;
  /** Farm Rescue: the next property this player stops on charges no rent. */
  readonly freeRent?: true;
  /** Bailout: a bank loan repaid on the next pass of Start. */
  readonly loan?: number;
  readonly buildLoan?: BuildLoan;
  /** Missing until the first construction loan event: tier B. */
  readonly credit?: Credit;
  readonly extras?: PlayerExtras;
};
export type PropertyState = {
  readonly tile: number;
  readonly owner: Seat | null;
  readonly level: BuildLevel;
  /** Power Cut: no rent until the owner's lap count reaches this value. */
  readonly powerCutUntilLap?: number;
  /** Shield: absorbs the next attack card aimed at this property. */
  readonly shielded?: true;
  /** Land Fever: triple rent until the owner's next turn starts. */
  readonly fever?: true;
  /** Foreclosed: no rent until the owner pays this debt on a pass of Start. */
  readonly foreclosedDebt?: number;
  readonly extras?: PropertyExtras;
};
type DecisionBase = { readonly seat: Seat; readonly deadline: number };
export type PendingDecision = DecisionBase &
  (
    | { readonly kind: "roll" }
    | { readonly kind: "island"; readonly fee: number }
    | {
        readonly kind: "travel";
        readonly fee: number;
        readonly targets: readonly number[];
      }
    | {
        readonly kind: "buy";
        readonly tile: number;
        readonly maxLevel: BuildLevel;
        /** Black Friday: this purchase costs this percentage less. */
        readonly discountPercent?: number;
      }
    | {
        readonly kind: "build";
        readonly tile: number;
        readonly maxLevel: BuildLevel;
      }
    | { readonly kind: "buyout"; readonly tile: number; readonly price: number }
    | {
        readonly kind: "rent-card";
        readonly tile: number;
        readonly owner: Seat;
        readonly amount: number;
        readonly cards: readonly RentCard[];
      }
    | { readonly kind: "host"; readonly targets: readonly number[] }
    | {
        readonly kind: "card-target";
        readonly card: TargetCard;
        readonly targets: readonly number[];
        readonly sourceTile?: number;
      }
    | {
        readonly kind: "sell";
        readonly targets: readonly number[];
        readonly creditor: Seat | null;
      }
    | {
        readonly kind: "card-player";
        readonly card: PlayerCard;
        readonly targets: readonly Seat[];
      }
    /** Golden Chance: keep one of these drawn cards, the other is discarded. */
    | { readonly kind: "card-choice"; readonly cards: readonly ChanceCard[] }
    /** Another player's proposal, for this seat to accept or decline. */
    | { readonly kind: "offer"; readonly from: Seat; readonly offer: Offer }
    /** An auction; this seat bids next or drops out (rules 5, 19). */
    | {
        readonly kind: "auction";
        readonly tile: number;
        /** The current bid, or the opening price before anyone has bid. */
        readonly price: number;
        readonly leader: Seat | null;
        /** Bidders still in, in turn order, the leader included. */
        readonly bidders: readonly Seat[];
        /** Who is paid: the selling player, or the bank (null). */
        readonly seller: Seat | null;
      }
    /** Savings circle. The first bidder in the queue acts next. */
    | {
        readonly kind: "hui";
        readonly leader: Seat | null;
        readonly interest: number;
        readonly bidders: readonly Seat[];
      }
    /** Careers: pick one before the first roll. */
    | { readonly kind: "career"; readonly options: readonly Career[] }
    /** A bank loan fell due without the cash to repay it. */
    | {
        readonly kind: "loan-due";
        readonly tile: number | null;
        readonly owed: number;
        /** What refinancing costs now: the interest accrued so far. */
        readonly interest: number;
      }
  );
export type PauseState =
  | {
      readonly kind: "vote";
      readonly requestedBy: Seat;
      readonly requiredSeats: readonly Seat[];
      readonly acceptedSeats: readonly Seat[];
      readonly deadline: number;
    }
  | {
      readonly kind: "paused";
      readonly requestedBy: Seat;
      readonly startedAt: number;
    };
export type PublicState = {
  readonly gameId: string;
  readonly config: GameConfig;
  readonly players: readonly PlayerState[];
  readonly properties: readonly PropertyState[];
  readonly turnOrder: readonly Seat[];
  readonly startingTurnOrder: readonly Seat[];
  readonly roundSeatsRemaining: readonly Seat[];
  readonly eliminated: readonly Seat[];
  readonly activeSeat: Seat;
  readonly round: number;
  readonly phase: "roll" | "resolve";
  readonly doublesInTurn: number;
  readonly pending: PendingDecision | null;
  readonly pause: PauseState | null;
  readonly pauseCooldownUntil: number;
  readonly lastRoll: {
    readonly seat: Seat;
    readonly dice: readonly [number, number];
  } | null;
  readonly lastCard: {
    readonly seat: Seat;
    readonly card: ChanceCard;
    readonly deckKind?: "chance" | "fortune";
  } | null;
  readonly bankLedger: number;
  /**
   * The bank's own account: salaries and money that cards, taxes and fines move
   * between players and the bank. Property purchases, building, sales and
   * written-off debts stay in `bankLedger` only.
   */
  readonly bankReceived: number;
  readonly bankPaidOut: number;
  readonly championshipHost: {
    readonly tile: number;
    readonly multiplier: number;
  } | null;
  readonly status: "active" | "finished";
  readonly result: GameResult | null;
  readonly startedAt: number;
  readonly matchDeadline: number | null;
  readonly festivalTiles: readonly number[];
  /** Present once an expanded economy rule has changed something. */
  readonly economy?: EconomyState;
};
export type WinKind =
  | "last-standing"
  | "triple-monopoly"
  | "line-monopoly"
  | "resort-monopoly"
  | "round-limit"
  | "time-limit";
export type Standing = { readonly seat: Seat; readonly netWorth: number };
export type GameResult = {
  readonly winner: Seat;
  readonly kind: WinKind;
  readonly standings: readonly Standing[];
};
export type ResolutionTask =
  | { readonly kind: "landing"; readonly seat: Seat }
  | { readonly kind: "finish" }
  | {
      readonly kind: "payment";
      readonly from: Seat;
      readonly to: Seat | null;
      readonly amount: number;
      readonly reason: string;
    }
  | {
      readonly kind: "rent";
      readonly from: Seat;
      readonly to: Seat;
      readonly amount: number;
      readonly tile: number;
    }
  | { readonly kind: "buyout"; readonly seat: Seat; readonly tile: number }
  /** Offers the new owner of a bought-out city the chance to build on it. */
  | { readonly kind: "improve"; readonly seat: Seat; readonly tile: number }
  | { readonly kind: "wins" };
export type GameState = PublicState & {
  readonly rngState: number;
  readonly deck: readonly ChanceCard[];
  readonly discard: readonly ChanceCard[];
  /** Separate Khí Vận (Fortune) deck when playing the dual classic decks. */
  readonly fortuneDeck?: readonly ChanceCard[];
  readonly fortuneDiscard?: readonly ChanceCard[];
  readonly resolutionQueue: readonly ResolutionTask[];
  readonly extraRoll: boolean;
  readonly turnEnded: boolean;
};
export type GameCreatedEvent = {
  readonly type: "GameCreated";
  readonly state: PublicState;
};
export type DiceRolledEvent = {
  readonly type: "DiceRolled";
  readonly seat: Seat;
  readonly dice: readonly [number, number];
  readonly isDouble: boolean;
  readonly purpose: "move" | "escape";
};
export type PlayerMovedEvent = {
  readonly type: "PlayerMoved";
  readonly seat: Seat;
  readonly position: number;
  readonly laps: number;
  readonly from?: number;
  readonly steps?: number;
};
export type SalaryPaidEvent = {
  readonly type: "SalaryPaid";
  readonly seat: Seat;
  readonly amount: number;
  /** Legacy absolute balance retained for wire compatibility; the reducer credits amount. */
  readonly cash: number;
};
export type TurnPhaseChangedEvent = {
  readonly type: "TurnPhaseChanged";
  readonly phase: "roll" | "resolve";
};
export type TurnAdvancedEvent = {
  readonly type: "TurnAdvanced";
  readonly activeSeat: Seat;
  readonly round: number;
  readonly roundSeatsRemaining: readonly Seat[];
};
export type SentToIslandEvent = {
  readonly type: "SentToIsland";
  readonly seat: Seat;
  readonly reason: "tile" | "triple-double" | "card";
};
export type IslandEscapeFailedEvent = {
  readonly type: "IslandEscapeFailed";
  readonly seat: Seat;
  readonly islandTurns: number;
};
export type LeftIslandEvent = {
  readonly type: "LeftIsland";
  readonly seat: Seat;
  readonly method: "doubles" | "released" | "paid" | "card";
};
export type GameOverEvent = { readonly type: "GameOver" } & GameResult;
export type GameEvent =
  | GameCreatedEvent
  | DiceRolledEvent
  | PlayerMovedEvent
  | SalaryPaidEvent
  | TurnPhaseChangedEvent
  | TurnAdvancedEvent
  | SentToIslandEvent
  | IslandEscapeFailedEvent
  | LeftIslandEvent
  | GameOverEvent
  | {
      readonly type: "PauseChanged";
      readonly pause: PauseState | null;
      readonly pauseCooldownUntil: number;
    }
  | {
      readonly type: "GameResumed";
      readonly seat: Seat;
      readonly pending: PendingDecision | null;
      readonly matchDeadline: number | null;
    }
  | { readonly type: "DecisionOpened"; readonly pending: PendingDecision }
  | { readonly type: "DecisionClosed" }
  | {
      readonly type: "TravelOptionChanged";
      readonly seat: Seat;
      readonly available: boolean;
    }
  | {
      readonly type: "PropertyBought";
      readonly seat: Seat;
      readonly tile: number;
      readonly level: BuildLevel;
      readonly amount: number;
    }
  | {
      readonly type: "PropertyUpgraded";
      readonly seat: Seat;
      readonly tile: number;
      readonly level: BuildLevel;
      readonly amount: number;
      readonly free: boolean;
    }
  | {
      readonly type: "PropertySold";
      readonly seat: Seat;
      readonly tile: number;
      readonly amount: number;
    }
  | {
      readonly type: "BoughtOut";
      readonly seat: Seat;
      readonly previousOwner: Seat;
      readonly tile: number;
      readonly amount: number;
    }
  /**
   * A player cannot pay for the city or resort they landed on: the land of a
   * free one, or the buyout of an opponent's. Public notice only; no state change.
   */
  | {
      readonly type: "PurchaseUnaffordable";
      readonly seat: Seat;
      readonly tile: number;
      readonly purchase: "buy" | "buyout";
      readonly price: number;
    }
  | {
      readonly type: "RentPaid";
      readonly seat: Seat;
      readonly owner: Seat;
      readonly tile: number;
      readonly amount: number;
    }
  | {
      readonly type: "MoneyTransferred";
      readonly from: Seat | null;
      readonly to: Seat | null;
      readonly amount: number;
      readonly reason: string;
    }
  | {
      readonly type: "ChampionshipChanged";
      readonly host: PublicState["championshipHost"];
    }
  | {
      readonly type: "CardDrawn";
      readonly seat: Seat;
      readonly card: ChanceCard;
      readonly kept: boolean;
      /** Which deck was drawn from in classic dual-deck matches ("chance" = Cơ Hội, "fortune" = Khí Vận). */
      readonly deckKind?: "chance" | "fortune";
      /** The die (or dice total for Utility) rolled with the card. */
      readonly roll?: number;
    }
  | { readonly type: "CardUsed"; readonly seat: Seat; readonly card: KeepCard }
  | {
      readonly type: "PropertyDowngraded";
      readonly tile: number;
      readonly level: BuildLevel;
    }
  | {
      readonly type: "ShieldRaised";
      readonly seat: Seat;
      readonly tile: number;
    }
  /** An attack card hit a shield: the shield breaks and the attack is lost. */
  | {
      readonly type: "ShieldBroken";
      readonly seat: Seat;
      readonly tile: number;
    }
  | {
      readonly type: "PropertyGiven";
      readonly seat: Seat;
      readonly to: Seat;
      readonly tile: number;
    }
  | {
      readonly type: "PowerCut";
      readonly seat: Seat;
      readonly tile: number;
      readonly untilLap: number;
    }
  | {
      readonly type: "PropertiesSwapped";
      readonly seat: Seat;
      readonly otherSeat: Seat;
      readonly tile: number;
      readonly otherTile: number;
    }
  | {
      readonly type: "PlayerBankrupt";
      readonly seat: Seat;
      readonly creditor: Seat | null;
      readonly writtenOff: number;
      readonly turnOrder: readonly Seat[];
      readonly roundSeatsRemaining: readonly Seat[];
    }
  | {
      readonly type: "RentFever";
      readonly tile: number;
      readonly active: boolean;
    }
  | {
      readonly type: "FreeRentChanged";
      readonly seat: Seat;
      readonly active: boolean;
    }
  | { readonly type: "EconomyChanged"; readonly economy: EconomyState }
  | {
      readonly type: "PlayerExtrasChanged";
      readonly seat: Seat;
      readonly extras: PlayerExtras;
    }
  | {
      readonly type: "PropertyExtrasChanged";
      readonly tile: number;
      readonly extras: PropertyExtras;
    }
  | {
      readonly type: "BuildLoanChanged";
      readonly seat: Seat;
      readonly loan: BuildLoan | null;
    }
  | {
      readonly type: "CreditChanged";
      readonly seat: Seat;
      readonly tier: CreditTier;
      readonly onTime: number;
    }
  | {
      readonly type: "ForeclosureChanged";
      readonly tile: number;
      readonly debt: number | null;
    }
  /** A Bailout loan opened (amount > 0) or was repaid (0). */
  | {
      readonly type: "LoanChanged";
      readonly seat: Seat;
      readonly amount: number;
    }
  | {
      readonly type: "PlayerControlChanged";
      readonly seat: Seat;
      readonly control: "human" | "bot";
      /** The new controller's name, when a person takes over a bot's place. */
      readonly name?: string;
    };
export type RollAction = { readonly type: "Roll" };
export type Action =
  | RollAction
  | { readonly type: "RequestPause" }
  | { readonly type: "VotePause"; readonly accept: boolean }
  | { readonly type: "ResumeGame" }
  | { readonly type: "PayIsland" }
  | { readonly type: "UseEscapeCard" }
  | { readonly type: "Travel"; readonly tile: number }
  | { readonly type: "Decline" }
  | { readonly type: "Buy"; readonly level: BuildLevel }
  /** With `loan`, a construction loan pays part of the cost. */
  | { readonly type: "Build"; readonly level: BuildLevel; readonly loan?: true }
  | { readonly type: "Refinance" }
  /** Bank cash loan (rule 32): collateral tile for tiers B/A/C, null for tier S. */
  | { readonly type: "TakeBankLoan"; readonly tile: number | null }
  /** Early repayment of an active bank loan before rolling (rule 32). */
  | { readonly type: "RepayLoan" }
  | { readonly type: "BuyBond" }
  | { readonly type: "SellBond" }
  | { readonly type: "Deposit" }
  | { readonly type: "Withdraw" }
  | { readonly type: "Venture" }
  | { readonly type: "BuyCover"; readonly cover: Cover }
  | { readonly type: "CommunityService" }
  | { readonly type: "Chapter11" }
  | { readonly type: "BuildMall" }
  | { readonly type: "Reclassify"; readonly country: string }
  | { readonly type: "ChooseCareer"; readonly career: Career }
  | {
      readonly type: "UseCareerSkill";
      readonly tile?: number;
      readonly target?: Seat;
      readonly delta?: -2 | -1 | 1 | 2;
    }
  | {
      readonly type: "PlaygroundEstate";
      readonly kind: "homestay" | "heritage" | "compound" | "zone";
      readonly tile: number;
    }
  | { readonly type: "TakeHotLoan" }
  | { readonly type: "DrawPlaygroundCard" }
  | { readonly type: "Propose"; readonly to: Seat; readonly offer: Offer }
  | { readonly type: "AcceptOffer" }
  | { readonly type: "Bid" }
  | { readonly type: "AuctionProperty"; readonly tile: number }
  | { readonly type: "Buyout" }
  | { readonly type: "Sell"; readonly tile: number }
  | { readonly type: "ChooseHost"; readonly tile: number }
  | { readonly type: "ChooseTarget"; readonly tile: number }
  | { readonly type: "UseRentCard"; readonly card: RentCard }
  | { readonly type: "ChoosePlayer"; readonly seat: Seat }
  | { readonly type: "ChooseCard"; readonly index: number };
export type RuleError = {
  readonly code:
    | "not-active-seat"
    | "invalid-phase"
    | "game-over"
    | "game-paused"
    | "pause-cooldown"
    | "illegal-action"
    | "invalid-dice";
  readonly message: string;
};
export type ApplyActionResult =
  | {
      readonly ok: true;
      readonly state: GameState;
      readonly events: readonly GameEvent[];
    }
  | { readonly ok: false; readonly error: RuleError };
export type EngineContext = {
  readonly now: number;
  /** Permanent human seats, including those under temporary disconnect takeover. */
  readonly pauseSeats?: readonly Seat[];
  readonly dice?: readonly [number, number];
  /** Fresh server uint32 words for live Chance draws; omit for seeded simulation. */
  readonly chanceEntropy?: readonly number[];
};
export type CreateGameResult = {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
};
