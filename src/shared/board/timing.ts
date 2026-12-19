/**
 * Rules and animation budgets, shared by the engine and presentation.
 * Animation budgets are the 1× durations the client plays; the engine adds
 * them to the next decision so its clock never runs during an animation.
 */
export const DECISION_TIMING = {
  roll: 10_000,
  choice: 15_000,
  sell: 30_000,
  /** Opening wheel: 3.6 seconds of selection, then 3.4 seconds for the result. */
  startAnimation: 7_000,
  startSpinAnimation: 3_600,
  diceAnimation: 1_700,
  stepAnimation: 300,
  /** The longest walk (twelve hops): longer moves hop faster to fit it. */
  walkAnimation: 3_600,
  jumpAnimation: 900,
  cardAnimation: 8_000,
  taxAnimation: 6_000,
  /** The public "cannot afford" notice for a city or a buyout. */
  noticeAnimation: 4_000,
  moneyAnimation: 650,
  propertyAnimation: 1_100,
  /** Earthquake: the city shakes, its top building sinks, the rest settle. */
  wreckAnimation: 2_000,
  islandAnimation: 700,
} as const;

/** Server bots act only after the 1× presentation, then pause like a player. */
export const BOT_TIMING = {
  roll: 700,
  choice: 1_400,
  /** After a wake-up or reconnect, when no animation is left to wait for. */
  resume: 900,
} as const;

/** Multiplayer pause requests share one cooldown, even when declined or expired. */
export const PAUSE_TIMING = {
  vote: 30_000,
  cooldown: 5 * 60_000,
} as const;

export const CHANCE_AMOUNTS = {
  windfall: 150_000,
  fine: 100_000,
  birthday: 50_000,
  auditPercent: 10,
  charity: 100_000,
  /** Original rule only; reworked rooms roll a die for Detour and Tailwind. */
  detourSteps: 3,
  /** Start passes the owner makes before a cut city earns rent again. */
  powerCutLaps: 3,
  /** A full country, a festival and a newly hosted championship each double rent. */
  countryMultiplier: 2,
  initialHostMultiplier: 2,
} as const;

/** Construction loans and credit tiers (rooms with `constructionLoans`). */
export const LOAN_RULES = {
  termLaps: 3,
  refinanceLaps: 2,
  refinanceRatePercent: 5,
  foreclosurePenaltyPercent: 20,
  /** On-time repayments that lift a borrower to tier A, then S. */
  onTimeForA: 2,
  onTimeForS: 4,
  tiers: {
    S: { limit: 500_000, ratePercent: 5, loanToValuePercent: 100 },
    A: { limit: 300_000, ratePercent: 5, loanToValuePercent: 70 },
    B: { limit: 150_000, ratePercent: 10, loanToValuePercent: 70 },
    C: { limit: 50_000, ratePercent: 20, loanToValuePercent: 70 },
  },
} as const;

/** Numbers of the expanded "Sân Chơi" rules. */
export const EXTRA_RULE_AMOUNTS = {
  doublesToTurnCycle: 3,
  boomRentPercent: 150,
  boomBuildPercent: 80,
  recessionRentPercent: 50,
  recessionLoanRatePercent: 20,
  bubbleHotels: 3,
  bubbleRentPercent: 30,
  bubbleRounds: 2,
  infrastructureRentPercent: 130,
  inflationEveryRounds: 5,
  inflationPercent: 10,
  inflationSalary: 10_000,
  eminentDomainEveryRounds: 10,
  eminentLandPercent: 150,
  oddRollsForMaintenance: 3,
  maintenancePerHouse: 10_000,
  maintenancePerHotel: 40_000,
  takeoverLandPercent: 250,
  toll: 10_000,
  tollResorts: 2,
  taxFreeBelow: 300_000,
  taxLowUpTo: 700_000,
  taxLowPercent: 10,
  taxHighPercent: 20,
  vacantLapsAllowed: 3,
  vacantTax: 15_000,
  bond: 100_000,
  bondInterest: 15_000,
  deposit: 100_000,
  depositLaps: 2,
  depositInterestPercent: 20,
  earlyWithdrawalPenaltyPercent: 15,
  ventureStake: 50_000,
  /** Venture payout by die face, 1 to 6. */
  venturePayout: [0, 50_000, 50_000, 100_000, 100_000, 200_000],
  coverPremium: 30_000,
  disasterCoverPercent: 80,
  defaultCoverLaps: 2,
  communityService: 10_000,
  protectionLaps: 2,
  mallLandPercent: 200,
  mallRentPercent: 200,
  mallPassFee: 10_000,
  rezoneLandPercent: 100,
  estateLandPercent: 30,
  contractorBuildPercent: 80,
  bankerLimitPercent: 200,
  brokerBuyoutPercent: 85,
  p2pPrincipal: 100_000,
  p2pRepay: 130_000,
  p2pLaps: 2,
  venturePartnerPercent: 50,
  leaseRounds: 3,
  tenantRentPercent: 70,
  allyRentPercent: 50,
  allianceOutsiderPercent: 120,
  auctionStartPercent: 50,
  auctionStepPercent: 10,
  huiContribution: 20_000,
  huiAfterCollection: 25_000,
  huiBidStep: 1_000,
  huiMaxBid: 5_000,
} as const;

/** Amounts printed on the Cờ Tỷ Phú Cơ Hội and Khí Vận cards. */
export const CTP_AMOUNTS = {
  feverMultiplier: 3,
  quakeFee: 50_000,
  blackFridayDiscountPercent: 50,
  gambleWin: 150_000,
  gambleLoss: 100_000,
  islandVisitFromEach: 100_000,
  islandVisitFromBank: 50_000,
  expressSteps: 3,
  viralPerBuilding: 30_000,
  richStealPercent: 10,
  worldTicketSalary: 200_000,
  contractFee: 50_000,
  stormMultiplier: 3,
  allyRelief: 150_000,
  houseSaleRefundPercent: 50,
  jackpot: 500_000,
  jackpotCharity: 50_000,
  startupStake: 100_000,
  startupReturn: 300_000,
  /** A startup die at or above this pays off. */
  startupWinFrom: 4,
  taxPerHouse: 30_000,
  taxPerHotel: 120_000,
  disasterDonation: 30_000,
  dividend: 100_000,
  dividendOthers: 20_000,
  taxRaidPercent: 10,
  slushFound: 150_000,
  slushTax: 20_000,
  scandalPerPlayer: 25_000,
  farmRescue: 40_000,
  partnerGrant: 80_000,
  weddingFee: 50_000,
  weddingGift: 25_000,
  communityFromRicher: 20_000,
  crisisLevy: 40_000,
  lottery: 150_000,
  inheritance: 200_000,
  inheritanceLegalFee: 50_000,
  healthCare: 80_000,
  healthCareOnIsland: 120_000,
  recessionThreshold: 300_000,
  recessionLevy: 80_000,
  recessionAid: 40_000,
  craftFairPerProperty: 20_000,
  bailoutLoan: 150_000,
} as const;

/**
 * Copies of a card in a reworked deck; unlisted cards appear once. The bad
 * cards fill 18 of 36 slots, so half the draws cost the drawer. Fan Trip
 * stays a rare single copy.
 */
export const CHANCE_DECK_COPIES = {
  "Parking Fine": 3,
  Audit: 3,
  Charity: 3,
  Detour: 3,
  Stranded: 3,
  Gift: 2,
} as const;
