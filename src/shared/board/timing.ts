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

/** Tuning values for the 20 Profession ("Nghe Nghiep") cards (rule 30). */
export const CAREER_RULES = {
  skillCooldownRounds: 3,
  // 1. Chu Hui Pho Thi
  huiCommission: 5_000,
  huiHotLoanCollect: 30_000,
  huiCollapseCompensation: 30_000,
  // 2. Co Dat / Moi Gioi
  brokerBuyoutPercent: 85,
  brokerCommissionPercent: 10,
  brokerDepositDiscountPercent: 15,
  brokerVacantTaxMultiplier: 2,
  // 3. Nha Thau Xay Dung
  contractorBuildPercent: 80,
  contractorHelpDiscountPercent: 85,
  contractorHelpFee: 15_000,
  contractorPenaltyPercent: 120,
  // 4. Giam Doc Ngan Hang
  bankerLimitPercent: 200,
  bankerLoanRatePercent: 50,
  bankerTaxExtraPercent: 5,
  bankerDividend: 25_000,
  bankerBadDebtDiscountPercent: 90,
  // 6. Thanh Tra Quy Hoach
  inspectorFee: 10_000,
  inspectorSealRounds: 1,
  inspectorMaxHotels: 2,
  // 7. KOL / Trum Truyen Thong
  kolPromoDiscountPercent: 50,
  kolTrendRentPercent: 140,
  kolTrendRounds: 2,
  kolFineMultiplier: 2,
  // 8. Ca Map Chung Khoan
  sharkVentureStakePercent: 50,
  sharkShortStake: 50_000,
  sharkShortPayout: 125_000,
  sharkEmptyLandRentPercent: 80,
  // 9. Ong Trum Logistics
  logisticsResortRentPercent: 150,
  logisticsTourDiscountPercent: 50,
  logisticsOffHubBuildPercent: 110,
  // 10. Kien Truc Su & Du Lich
  architectDiscountPercent: 70,
  architectSeasonRentPercent: 140,
  architectSeasonRounds: 2,
  architectExtraUpkeepPerHouse: 5_000,
  // 11. Tham Dinh Vien BDS
  appraiserExtraLtvPercent: 15,
  appraiserExtraRefundPercent: 15,
  appraiserRevalueDeltaPercent: 20,
  appraiserRevalueRounds: 2,
  appraiserLegalFee: 10_000,
  // 12. Ong Chu Chuoi F&B
  fnbPassiveBonus: 10_000,
  fnbBoothBonus: 15_000,
  fnbBoothRounds: 2,
  fnbPenaltyExtraPercent: 10,
  // 13. Trum Bao Hiem
  insurerDamagePercent: 50,
  insurerCommission: 10_000,
  insurerContractFee: 25_000,
  insurerContractRounds: 2,
  // 14. Chu Tiem Cam Do
  pawnPrincipal: 100_000,
  pawnMaxPrincipal: 150_000,
  pawnRatePercent: 25,
  pawnLaps: 2,
  // 15. Founder Cong Nghe / AI
  aiMaintenancePercent: 50,
  aiRentBonusPercent: 105,
  aiBondBonusPercent: 110,
  aiSmartRentPercent: 125,
  aiSmartRounds: 3,
  aiBlackSwanServerFee: 30_000,
  // 16. Tham Tu Dieu Tra
  detectiveBounty: 30_000,
  detectiveLockRounds: 1,
  // 17. Chuyen Gia Dau Gia
  auctioneerCommissionPercent: 10,
  auctioneerStepPercent: 5,
  auctioneerSkillDiscountPercent: 80,
  auctioneerDirectBuyPercent: 110,
  // 18. Ke Toan Truong
  accountantTaxPercent: 50,
  accountantDepositBonusPercent: 5,
  accountantAuditFee: 35_000,
  accountantHotMoneyFee: 15_000,
  // 19. Nha Tai Tro Cong Dong
  philanthropistFameBonus: 25_000,
  philanthropistReliefGift: 40_000,
  // 20. Dai Gia Nang Luong Xanh
  greenUtilityDiceBonus: 15_000,
  greenGridPerHotel: 15_000,
  greenNonGreenBuildPercent: 110,
} as const;

/** Tuning values for the expanded San Choi board rules & 50-card event deck. */
export const PLAYGROUND_EXPANSION = {
  // 33. Dat Vang 2 Mat Tien
  cornerRentPercent: 125,
  cornerArchitectRentPercent: 135,
  cornerBuildPercent: 120,
  cornerFnbBonus: 15_000,
  // 34. Homestay / Airbnb
  homestayCost: 40_000,
  homestayArchitectCost: 25_000,
  homestayPayout: 20_000,
  homestayKolPayout: 30_000,
  homestayFnbBonus: 10_000,
  // 35. Bao Ton Pho Co
  heritageCost: 50_000,
  heritageArchitectDiscountPercent: 50,
  heritageRentPercent: 140,
  heritageInspectorRentPercent: 150,
  heritageAppraiserRentPercent: 170,
  // 36. Khu Do Thi Compound
  compoundCost: 80_000,
  compoundTechDiscountPercent: 75,
  compoundRentPercent: 120,
  compoundTechRentPercent: 130,
  // 37. Su Co Sap Mong
  collapseFine: 40_000,
  // 38. Len Tho Cu
  rawLandDiscountPercent: 70,
  zoningWaitRounds: 2,
  zoningFee: 30_000,
  zoningAppraiserFee: 15_000,
  // 39. Vay Von Nong
  hotLoanPrincipal: 100_000,
  hotLoanBankerPrincipal: 130_000,
  hotLoanRatePercent: 20,
  hotLoanPawnRatePercent: 10,
  hotLoanLaps: 2,
  hotLoanAccountantLaps: 3,
  // 40. 50-card San Choi deck values
  materialSurgeBuildPercent: 150,
  materialSurgeRounds: 2,
  materialSurgeDelayFine: 15_000,
  marketFreezeRounds: 3,
  marketFreezeBrokerRelief: 15_000,
  lockdownRounds: 2,
  stalledZoningRounds: 2,
  megaSportsRentPercent: 140,
  megaSportsRounds: 3,
  megaSportsTourismBonus: 20_000,
  smartCityDividend: 50_000,
  smartCityStopBonus: 15_000,
  cryptoCrashFee: 15_000,
  cryptoSharkBottomBonus: 20_000,
  energyCrisisFee: 15_000,
  energyGreenBonus: 30_000,
  globalFundGrant: 40_000,
  recordDividend: 35_000,
  recordDividendShark: 50_000,
  busStopBonus: 15_000,
  busRentPercent: 110,
  publicWorksCost: 30_000,
  publicWorksRebate: 20_000,
  publicWorksRentPercent: 115,
  mediaPromoCost: 15_000,
  mediaPromoStopFee: 10_000,
  trademarkCost: 10_000,
  trademarkRentPercent: 120,
  digitalUpgradeCost: 20_000,
  digitalRentBonus: 15_000,
  propertyInsuranceCost: 15_000,
  propertyInsuranceRounds: 4,
  economicCourtFine: 35_000,
  economicCourtWin: 25_000,
  nationalAuditTax: 30_000,
  urbanFeePerBuilding: 5_000,
  urbanFeeCap: 25_000,
  backTaxEmpty: 5_000,
  backTaxBuilt: 10_000,
  fireRepairFee: 20_000,
  floodRepairFee: 20_000,
  worldExpoGrant: 35_000,
  streetFestivalRevenue: 30_000,
  transitHubCost: 30_000,
  transitHubRentPercent: 200,
  expandPremisesCost: 25_000,
  expandPremisesRentPercent: 125,
  greenProjectRentPercent: 125,
  highwayRentPercent: 130,
  newLandLawRentPercent: 135,
  freezeAccountRounds: 2,
  disputeRounds: 2,
  seizureRounds: 2,
  strikeRounds: 2,
  strikeFee: 15_000,
  foreclosureAuctioneerPercent: 15,
  takeoverLawyerPercent: 70,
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
