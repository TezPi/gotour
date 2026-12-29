import { BOT_POLICY } from "../board/bot-policy.js";
import type {
  BoardRule,
  BuildLevel,
  ChanceRule,
  ChanceVariant,
  CityTile,
  CountryId,
  EconomyRule,
  ResortTile,
  WorldTourRule,
} from "../board/index.js";
import {
  BOT_TIMING,
  boardSizeOf,
  CAREER_RULES as C,
  CHANCE_AMOUNTS,
  CHANCE_DECK_COPIES,
  COUNTRY_MAP_IDS,
  CTP_AMOUNTS,
  chanceVariant,
  DECISION_TIMING,
  DEFAULT_BOARD_SIZE,
  DEFAULT_COUNTRY_MAP,
  ECONOMY,
  findBoardTileIndex,
  getBoard,
  getBoardCountryIds,
  getCountryCityTiles,
  getIslandTileIndex,
  getResortRent,
  getTile,
  getTileBaseRent,
  getTileInvestedValue,
  getTileLandPrice,
  isBoardSize,
  isCityTile,
  isResortTile,
  LOAN_RULES,
  PLAYGROUND_EXPANSION as P,
  PAUSE_TIMING,
  ruleEconomy,
  startLandingSalary,
  EXTRA_RULE_AMOUNTS as X,
} from "../board/index.js";
import { selectInitialFestivals } from "./festivals.js";
import { resolvePlaygroundCard } from "./playground-deck.js";
import { applyEvent, toPublic } from "./reducer.js";
import { createEntropySampler, nextRandom, shuffle } from "./rng.js";
import type {
  Action,
  ApplyActionResult,
  BotDifficulty,
  BuildLoan,
  Career,
  ChanceCard,
  CreateGameResult,
  Credit,
  CtpCard,
  EconomyState,
  EngineContext,
  ExtraRule,
  GameConfig,
  GameEvent,
  GameState,
  HuiState,
  KeepCard,
  Offer,
  PendingDecision,
  PlayerExtras,
  PlayerState,
  PlaygroundCardId,
  PropertyExtras,
  PropertyState,
  PublicState,
  ResolutionTask,
  Seat,
  SeatInfo,
  Standing,
  WinKind,
} from "./types.js";
import {
  CAREERS,
  CHANCE_CARDS,
  CLASSIC_CHANCE_CARDS,
  CLASSIC_FORTUNE_CARDS,
  CTP_CHANCE_CARDS,
  CTP_FORTUNE_CARDS,
  isCtpCard,
  isEscapeCard,
  isFortuneDeckCard,
  isKeepCard,
  isRentCard,
  LEGACY_CHANCE_CARDS,
  PLAYGROUND_CARDS,
  SHIELDED_CARDS,
} from "./types.js";

export { applyEvent, toPublic } from "./reducer.js";
export const DEFAULT_GAME_CONFIG = {
  gameId: "local-game",
  countryMap: DEFAULT_COUNTRY_MAP,
  maxPlayers: 4,
  boardSize: DEFAULT_BOARD_SIZE,
  startingCash: ECONOMY.startingCash,
  startSalary: ECONOMY.startSalary,
  roundLimit: 10_000,
  timeLimitMinutes: 120,
  festivalCount: 3,
  festivalDistribution: "spread",
  resortFestivals: false,
  lineMonopoly: true,
  tripleMonopoly: true,
  resortMonopoly: false,
  hotelsDirectly: false,
  hotelPurchaseRule: "staged-hotels",
  economyRule: "reference",
  boardRule: "country",
  worldTourRule: "free-and-own",
  fourResortRent: true,
  buildAfterBuyout: true,
  startLandingBonus: true,
  escapeCard: true,
  chanceRule: "reworked",
  turnOrderRule: "clockwise",
  sellBackPercent: 100,
  sellBeyondDebt: true,
  extraRollOnDouble: true,
  tripleDoubleToIsland: true,
  botCanBuild: true,
  botDifficulty: "medium",
  giftCanBankrupt: true,
} as const satisfies GameConfig;
/** Saves made before rules version 4 carry no marker: keep the prototype economy. */
export function economyRule(config: GameConfig): EconomyRule {
  return config.economyRule ?? "prototype";
}
/** Missing markers belong to matches made on the original production board. */
export function boardRule(config: Pick<GameConfig, "boardRule">): BoardRule {
  return config.boardRule ?? "legacy";
}
/** Saves made before rules version 6 reach own properties only when none is free. */
export function worldTourRule(
  config: Pick<GameConfig, "worldTourRule">,
): WorldTourRule {
  return config.worldTourRule ?? "free-first";
}
/** Saves before rules version 10 keep the original card set. */
export function chanceRule(config: Pick<GameConfig, "chanceRule">): ChanceRule {
  return config.chanceRule ?? "original";
}
/** The separate Cơ Hội and Khí Vận piles of a dual-deck match, or null. */
export function dualDecks(
  config: Pick<GameConfig, "cardDeck" | "chanceRule">,
): readonly [readonly ChanceCard[], readonly ChanceCard[]] | null {
  if (chanceRule(config) !== "reworked") return null;
  if (config.cardDeck === "classic")
    return [CLASSIC_CHANCE_CARDS, CLASSIC_FORTUNE_CARDS];
  if (config.cardDeck === "cotyphu")
    return [CTP_CHANCE_CARDS, CTP_FORTUNE_CARDS];
  return null;
}
/** True when a match draws Cơ Hội and Khí Vận from separate decks. */
export function usesClassicDualDeck(
  config: Pick<GameConfig, "cardDeck" | "chanceRule">,
): boolean {
  return dualDecks(config) !== null;
}
/**
 * The salary an arrival on Start pays: the bonus rate from rules version 11,
 * and the flat salary on saves made before it.
 */
export function arrivalSalary(
  config: Pick<GameConfig, "startSalary" | "startLandingBonus">,
): number {
  return config.startLandingBonus === true
    ? startLandingSalary(config.startSalary)
    : config.startSalary;
}
/**
 * The cards a full deck holds under the match's frozen rules: classic dual
 * Cơ Hội + Khí Vận decks (32), reworked deck (36), or legacy 16/17 cards.
 */
export function chanceDeck(
  config: Pick<
    GameConfig,
    "chanceRule" | "escapeCard" | "cardDeck" | "extraRules"
  >,
): ChanceCard[] {
  const dual = dualDecks(config);
  const estate: ChanceCard[] = config.extraRules?.includes("inheritance")
    ? ["CtpEstate"]
    : [];
  if (dual) return [...dual[0], ...estate, ...dual[1]];
  const copies: Partial<Record<ChanceCard, number>> = CHANCE_DECK_COPIES;
  if (chanceRule(config) === "reworked")
    return [
      ...CHANCE_CARDS.flatMap((card) =>
        Array<ChanceCard>(copies[card] ?? 1).fill(card),
      ),
      ...estate,
    ];
  return config.escapeCard === true
    ? [...LEGACY_CHANCE_CARDS, "Escape"]
    : [...LEGACY_CHANCE_CARDS];
}
function rules(state: PublicState) {
  return ruleEconomy(economyRule(state.config));
}
/** New matches exclude resorts; unmarked saves retain their original economy. */
export function resortFestivals(
  config: Pick<GameConfig, "resortFestivals" | "economyRule">,
): boolean {
  return (
    config.resortFestivals ??
    ruleEconomy(config.economyRule ?? "prototype").resortFestivals
  );
}
export function getPlayer(state: PublicState, seat: Seat): PlayerState {
  const player = state.players.find((candidate) => candidate.seat === seat);
  if (!player) throw new RangeError(`Unknown seat ${seat}`);
  return player;
}
export function getProperty(
  state: PublicState,
  tile: number,
): PropertyState | undefined {
  return state.properties.find((property) => property.tile === tile);
}
/** A Power Cut lasts until the owner has passed Start enough times. */
export function powerCutActive(
  state: PublicState,
  property: PropertyState,
): boolean {
  if (
    property.extras?.smartAiUntilRound !== undefined &&
    state.round < property.extras.smartAiUntilRound
  )
    return false;
  return (
    property.powerCutUntilLap !== undefined &&
    property.owner !== null &&
    getPlayer(state, property.owner).laps < property.powerCutUntilLap
  );
}
/** The opponent still in play with the least (or most) cash; ties keep turn order. */
export function cashRankedOpponent(
  state: PublicState,
  seat: Seat,
  most: boolean,
): Seat | undefined {
  return state.turnOrder
    .filter((other) => other !== seat)
    .map((other) => getPlayer(state, other))
    .sort(
      (a, b) =>
        (most ? b.cash - a.cash : a.cash - b.cash) ||
        state.turnOrder.indexOf(a.seat) - state.turnOrder.indexOf(b.seat),
    )[0]?.seat;
}
export function propertyOwner(state: PublicState, tile: number): Seat | null {
  return getProperty(state, tile)?.owner ?? null;
}
export function propertyInvestedValue(
  state: PublicState,
  tileIndex: number,
): number {
  const tile = getTile(tileIndex, state.config);
  if (tile && isCityTile(tile))
    return getTileInvestedValue(
      tileIndex,
      getProperty(state, tileIndex)?.level ?? 0,
      economyRule(state.config),
      state.config,
    );
  if (tile && isResortTile(tile)) return ECONOMY.resortPrice;
  return 0;
}
export function netWorth(state: PublicState, seat: Seat | PlayerState): number {
  const player = typeof seat === "number" ? getPlayer(state, seat) : seat;
  return (
    player.cash +
    player.properties.reduce(
      (value, tile) => value + propertyInvestedValue(state, tile),
      0,
    ) -
    (player.buildLoan?.owed ?? 0)
  );
}
export function resortCount(state: PublicState, seat: Seat): number {
  return state.properties.filter(
    (property) =>
      property.owner === seat &&
      getTile(property.tile, state.config)?.kind === "resort",
  ).length;
}
/** A city's country set, after any rezoning (rule 13). */
export function effectiveCountry(state: PublicState, tile: CityTile): string {
  return getProperty(state, tile.index)?.extras?.country ?? tile.country;
}
function ownsCountry(
  state: PublicState,
  seat: Seat,
  country: CountryId,
): boolean {
  const cities = ruleOn(state, "zoning")
    ? getBoard(state.config).filter(
        (tile): tile is CityTile =>
          isCityTile(tile) && effectiveCountry(state, tile) === country,
      )
    : getCountryCityTiles(country, state.config);
  return (
    cities.length > 0 &&
    cities.every((tile) => propertyOwner(state, tile.index) === seat)
  );
}
/**
 * Prototype rooms apply the single largest modifier. Reference rooms add each
 * modifier's bonus: a full country (×2) and a ×2 championship make ×3.
 */
function rentMultiplier(
  state: PublicState,
  modifiers: readonly number[],
): number {
  const economy = rules(state);
  return economy.rentModifiers === "largest"
    ? Math.max(1, ...modifiers)
    : Math.min(
        economy.maxRentMultiplier,
        modifiers.reduce((total, modifier) => total + modifier - 1, 1),
      );
}
export function careerOf(state: PublicState, seat: Seat): Career | undefined {
  return ruleOn(state, "careers")
    ? getPlayer(state, seat).extras?.career
    : undefined;
}
/** Whether tileIndex sits immediately adjacent to any resort/hub space. */
function isNearResort(state: PublicState, tileIndex: number): boolean {
  const size = boardSizeOf(state.config);
  return [tileIndex - 1, tileIndex + 1].some(
    (index) => getTile((index + size) % size, state.config)?.kind === "resort",
  );
}
/** Whether tileIndex sits immediately next to any board corner (rule 33). */
function isCornerAdjacent(state: PublicState, tileIndex: number): boolean {
  const sideLen = boardSizeOf(state.config) / 4;
  const offset = tileIndex % sideLen;
  return offset === 1 || offset === sideLen - 1;
}
/** Fee for structural San Choi estate upgrades (rules 34, 35, 36, 38). */
export function playgroundEstateCost(
  state: PublicState,
  seat: Seat,
  kind: "homestay" | "heritage" | "compound" | "zone",
): number {
  const career = careerOf(state, seat);
  switch (kind) {
    case "homestay":
      return career === "architect" ? P.homestayArchitectCost : P.homestayCost;
    case "heritage":
      return career === "architect"
        ? percentOf(P.heritageCost, P.heritageArchitectDiscountPercent)
        : P.heritageCost;
    case "compound":
      return career === "ai_founder" || career === "green_energy"
        ? percentOf(P.compoundCost, P.compoundTechDiscountPercent)
        : P.compoundCost;
    case "zone":
      return career === "inspector"
        ? 0
        : career === "appraiser"
          ? P.zoningAppraiserFee
          : P.zoningFee;
  }
}
/** Cooldown and lock status for a player's active career skill (3-round cooldown). */
export function careerSkillStatus(
  state: PublicState,
  seat: Seat,
): {
  readonly career: Career | undefined;
  readonly ready: boolean;
  readonly cooldownLeft: number;
  readonly locked: boolean;
} {
  const career = careerOf(state, seat);
  if (!career)
    return { career: undefined, ready: false, cooldownLeft: 0, locked: false };
  const extras = getPlayer(state, seat).extras;
  const locked =
    extras?.skillLockedUntilRound !== undefined &&
    state.round < extras.skillLockedUntilRound;
  const readyRound = extras?.skillReadyRound ?? 1;
  const cooldownLeft = Math.max(0, readyRound - state.round);
  return {
    career,
    ready: !locked && cooldownLeft === 0,
    cooldownLeft,
    locked,
  };
}
/** Active non-bankrupt seats holding a specific career. */
function seatsWithCareer(state: PublicState, career: Career): Seat[] {
  return state.turnOrder.filter((seat) => careerOf(state, seat) === career);
}
/** Effective credit tier when borrowing from the Bank (Pawnbroker drops 1 tier). */
function effectiveCreditTier(state: PublicState, seat: Seat): Credit["tier"] {
  const tier = creditOf(getPlayer(state, seat)).tier;
  if (careerOf(state, seat) !== "pawnbroker") return tier;
  return tier === "S" ? "A" : tier === "A" ? "B" : "C";
}
function protectedNow(state: PublicState, seat: Seat): boolean {
  const player = getPlayer(state, seat);
  const until = player.extras?.protectedUntilLap;
  return until !== undefined && player.laps < until;
}
/** Whether the room switched on an expanded "Sân Chơi" rule. */
export function ruleOn(
  state: Pick<PublicState, "config">,
  rule: ExtraRule,
): boolean {
  return state.config.extraRules?.includes(rule) === true;
}
/** Active subset of the 50 Playground Event cards enabled for this match. */
export function activePlaygroundDeck(
  config: Pick<GameConfig, "extraRules" | "playgroundCards">,
): readonly PlaygroundCardId[] {
  if (!config.extraRules?.includes("playgroundEvents")) return [];
  if (config.playgroundCards === undefined) return PLAYGROUND_CARDS;
  const valid = new Set<PlaygroundCardId>(PLAYGROUND_CARDS);
  return [...new Set(config.playgroundCards.filter((card) => valid.has(card)))];
}
/** Active subset of the 20 Professions enabled for this match. */
export function activeCareerPool(
  config: Pick<GameConfig, "extraRules" | "enabledCareers">,
): readonly Career[] {
  if (!config.extraRules?.includes("careers")) return [];
  if (config.enabledCareers === undefined) return CAREERS;
  const valid = new Set<Career>(CAREERS);
  return [
    ...new Set(config.enabledCareers.filter((career) => valid.has(career))),
  ];
}
export function economyOf(state: Pick<PublicState, "economy">): EconomyState {
  return state.economy ?? { phase: "stable", doubles: 0, fund: 0 };
}
export function huiOf(state: Pick<PublicState, "economy">): HuiState {
  return state.economy?.hui ?? { pot: 0, interest: 0, paid: [], collected: [] };
}
type HuiBid = Extract<PendingDecision, { kind: "hui" }>;
export function nextHuiBid(pending: HuiBid): number {
  return pending.leader === null ? 0 : pending.interest + X.huiBidStep;
}
/** Inflation steps reached: one per five rounds. */
export function inflationSteps(
  state: Pick<PublicState, "config" | "round">,
): number {
  return ruleOn(state, "inflation")
    ? Math.floor((state.round - 1) / X.inflationEveryRounds)
    : 0;
}
/** A charge scaled by a percentage, rounded up like every charge. */
function percentOf(amount: number, percent: number): number {
  return Math.ceil((amount * percent) / 100);
}
export function propertyRent(state: PublicState, tileIndex: number): number {
  const rent = baseRent(state, tileIndex);
  const property = getProperty(state, tileIndex);
  if (property?.foreclosedDebt) return 0;
  // Planning Inspector skill: sealed property yields zero rent until expiry.
  if (
    property?.extras?.sealedUntilRound !== undefined &&
    state.round < property.extras.sealedUntilRound
  )
    return 0;
  let total = property?.fever ? rent * CTP_AMOUNTS.feverMultiplier : rent;
  if (total === 0 || !property) return total;
  const smartAi =
    property.extras?.smartAiUntilRound !== undefined &&
    state.round < property.extras.smartAiUntilRound;
  const ownerCareer =
    property.owner !== null ? careerOf(state, property.owner) : undefined;
  const econ = economyOf(state);
  const sideLen = boardSizeOf(state.config) / 4;
  const side = Math.floor(tileIndex / sideLen);
  if (
    econ.lockdownSide &&
    state.round < econ.lockdownSide.untilRound &&
    econ.lockdownSide.side === side &&
    ownerCareer !== "logistics"
  )
    return 0;
  const steps = inflationSteps(state);
  if (steps) total = percentOf(total, 100 + steps * X.inflationPercent);
  const inRecession =
    ruleOn(state, "cycles") && economyOf(state).phase === "recession";
  if (ruleOn(state, "cycles")) {
    const phase = economyOf(state).phase;
    if (phase === "boom") total = percentOf(total, X.boomRentPercent);
    if (phase === "recession") total = percentOf(total, X.recessionRentPercent);
  }
  const burst = property.extras?.burstUntilRound;
  const burstActive =
    !smartAi &&
    ruleOn(state, "bubbles") &&
    burst !== undefined &&
    state.round < burst;
  if (burstActive) total = percentOf(total, X.bubbleRentPercent);
  // F&B Owner weakness: downturn or bubble hurts rent by an extra 10%.
  if (ownerCareer === "fnb_owner" && (burstActive || inRecession))
    total = percentOf(total, 100 - C.fnbPenaltyExtraPercent);
  if (ruleOn(state, "mall") && property.extras?.mall)
    total = percentOf(total, X.mallRentPercent);
  if (ruleOn(state, "infrastructure") && property.owner !== null) {
    const size = boardSizeOf(state.config);
    const nextToOwnBeach = [tileIndex - 1, tileIndex + 1].some((index) => {
      const near = (index + size) % size;
      return (
        getTile(near, state.config)?.kind === "resort" &&
        propertyOwner(state, near) === property.owner
      );
    });
    if (nextToOwnBeach && getTile(tileIndex, state.config)?.kind === "city")
      total = percentOf(total, X.infrastructureRentPercent);
  }
  // Profession rent modifiers & active skill buffs.
  if (ownerCareer === "stock_shark" && property.level === 0)
    total = percentOf(total, C.sharkEmptyLandRentPercent);
  if (
    ownerCareer === "logistics" &&
    getTile(tileIndex, state.config)?.kind === "resort"
  )
    total = percentOf(total, C.logisticsResortRentPercent);
  if (ownerCareer === "ai_founder")
    total = percentOf(total, C.aiRentBonusPercent);
  if (smartAi) total = percentOf(total, C.aiSmartRentPercent);
  if (
    property.extras?.trendUntilRound !== undefined &&
    state.round < property.extras.trendUntilRound
  )
    total = percentOf(total, C.kolTrendRentPercent);
  if (
    property.extras?.seasonUntilRound !== undefined &&
    state.round < property.extras.seasonUntilRound
  )
    total = percentOf(total, C.architectSeasonRentPercent);
  // Expanded San Choi rent modifiers (rules 33, 35, 36, 40).
  const tile = getTile(tileIndex, state.config);
  if (
    ruleOn(state, "cornerGoldLand") &&
    tile &&
    isCityTile(tile) &&
    isCornerAdjacent(state, tileIndex)
  )
    total = percentOf(
      total,
      ownerCareer === "architect"
        ? P.cornerArchitectRentPercent
        : P.cornerRentPercent,
    );
  if (property.extras?.heritage)
    total = percentOf(
      total,
      ownerCareer === "appraiser"
        ? P.heritageAppraiserRentPercent
        : ownerCareer === "inspector"
          ? P.heritageInspectorRentPercent
          : P.heritageRentPercent,
    );
  if (property.extras?.compound)
    total = percentOf(
      total,
      ownerCareer === "ai_founder" || ownerCareer === "green_energy"
        ? P.compoundTechRentPercent
        : P.compoundRentPercent,
    );
  if (property.extras?.busStop) total = percentOf(total, P.busRentPercent);
  if (property.extras?.trademarked)
    total = percentOf(total, P.trademarkRentPercent);
  if (property.extras?.expanded)
    total = percentOf(total, P.expandPremisesRentPercent);
  if (ruleOn(state, "playgroundEvents") && property.extras?.greenGrid)
    total = percentOf(total, P.greenProjectRentPercent);
  if (property.extras?.commercialComplex)
    total = percentOf(total, P.newLandLawRentPercent);
  if (property.extras?.transitHub)
    total = percentOf(total, P.transitHubRentPercent);
  if (property.extras?.shoddyBuild) total = percentOf(total, 80);
  if (
    econ.highwayActive &&
    (tile?.kind === "resort" || isNearResort(state, tileIndex))
  )
    total = percentOf(total, P.highwayRentPercent);
  if (
    econ.sportsSide &&
    state.round < econ.sportsSide.untilRound &&
    econ.sportsSide.side === side
  )
    total = percentOf(total, P.megaSportsRentPercent);
  if (econ.publicWorksSides?.includes(side))
    total = percentOf(total, P.publicWorksRentPercent);
  if (
    property.owner !== null &&
    getPlayer(state, property.owner).extras?.digitalApp
  )
    total += P.digitalRentBonus;
  return total;
}
/** Land and construction prices after inflation, boom and career modifiers. */
function marketCost(
  state: PublicState,
  land: number,
  construction: number,
  builder?: Seat | null,
  tileIndex?: number,
  targetLevel?: BuildLevel,
): number {
  const career =
    builder !== undefined && builder !== null
      ? careerOf(state, builder)
      : undefined;
  if (career === "contractor")
    construction = percentOf(construction, C.contractorBuildPercent);
  else if (career === "architect" && targetLevel === 4)
    construction = percentOf(construction, C.architectDiscountPercent);
  else if (
    career === "logistics" &&
    construction > 0 &&
    tileIndex !== undefined &&
    !isNearResort(state, tileIndex)
  )
    construction = percentOf(construction, C.logisticsOffHubBuildPercent);
  else if (
    career === "green_energy" &&
    construction > 0 &&
    tileIndex !== undefined &&
    !getProperty(state, tileIndex)?.extras?.greenGrid
  )
    construction = percentOf(construction, C.greenNonGreenBuildPercent);
  // Expanded San Choi land & construction cost modifiers (rules 33, 38, 40).
  const econ = economyOf(state);
  if (
    ruleOn(state, "residentialZoning") &&
    land > 0 &&
    tileIndex !== undefined &&
    getTile(tileIndex, state.config)?.kind === "city"
  )
    land = percentOf(land, P.rawLandDiscountPercent);
  if (
    ruleOn(state, "cornerGoldLand") &&
    construction > 0 &&
    tileIndex !== undefined &&
    isCornerAdjacent(state, tileIndex) &&
    career !== "contractor"
  )
    construction = percentOf(construction, P.cornerBuildPercent);
  if (
    econ.materialSurgeUntilRound !== undefined &&
    state.round < econ.materialSurgeUntilRound &&
    construction > 0 &&
    career !== "contractor"
  )
    construction = percentOf(
      construction,
      career === "architect" ? 120 : P.materialSurgeBuildPercent,
    );
  if (
    econ.marketFreezeUntilRound !== undefined &&
    state.round < econ.marketFreezeUntilRound &&
    construction > 0
  )
    construction *= 2;
  if (
    construction > 0 &&
    builder !== undefined &&
    builder !== null &&
    getPlayer(state, builder).extras?.buildPermitReady
  )
    construction = percentOf(construction, career === "architect" ? 70 : 85);
  const steps = inflationSteps(state);
  const inflate = (amount: number) =>
    steps ? percentOf(amount, 100 + steps * X.inflationPercent) : amount;
  const boom =
    ruleOn(state, "cycles") && economyOf(state).phase === "boom"
      ? X.boomBuildPercent
      : 100;
  return inflate(land) + percentOf(inflate(construction), boom);
}
/** What raising an own city to a level costs now. */
export function buildCost(
  state: PublicState,
  tile: number,
  level: BuildLevel,
): number {
  return marketCost(
    state,
    0,
    Math.max(
      0,
      purchaseCost(state, tile, level) - propertyInvestedValue(state, tile),
    ),
    propertyOwner(state, tile),
    tile,
    level,
  );
}
function baseRent(state: PublicState, tileIndex: number): number {
  const tile = getTile(tileIndex, state.config);
  const property = getProperty(state, tileIndex);
  const rule = economyRule(state.config);
  const festival = state.festivalTiles.includes(tileIndex)
    ? CHANCE_AMOUNTS.initialHostMultiplier
    : 1;
  if (tile && isResortTile(tile)) {
    const count =
      property?.owner !== null && property?.owner !== undefined
        ? resortCount(state, property.owner)
        : 1;
    // Saves before rules version 8 pay a fourth resort like the third.
    const top = state.config.fourResortRent === true ? 4 : 3;
    const rent = getResortRent(
      Math.min(top, Math.max(1, count)) as 1 | 2 | 3 | 4,
      rule,
    );
    return resortFestivals(state.config)
      ? rent * rentMultiplier(state, [festival])
      : rent;
  }
  if (!tile || !isCityTile(tile) || !property) return 0;
  if (powerCutActive(state, property)) return 0;
  const rent = getTileBaseRent(tileIndex, property.level, rule, state.config);
  if (property.level === 5) return rent;
  const country =
    property.owner !== null &&
    ownsCountry(
      state,
      property.owner,
      effectiveCountry(state, tile) as CountryId,
    )
      ? CHANCE_AMOUNTS.countryMultiplier
      : 1;
  const host =
    state.championshipHost?.tile === tileIndex
      ? state.championshipHost.multiplier
      : 1;
  return rent * rentMultiplier(state, [country, host, festival]);
}
export type RentBoost = {
  readonly multiplier: number;
  readonly source: "championship" | "festival" | "country" | "combined";
};
/** Uses the same frozen stacking rule as the live rent calculation. */
export function rentBoost(
  state: PublicState,
  tileIndex: number,
): RentBoost | null {
  const tile = getTile(tileIndex, state.config);
  const property = getProperty(state, tileIndex);
  if (!tile || !property || (!isCityTile(tile) && !isResortTile(tile)))
    return null;
  if (isCityTile(tile) && property.level === 5) return null;
  if (isResortTile(tile) && !resortFestivals(state.config)) return null;
  if (powerCutActive(state, property)) return null;
  const boosts: RentBoost[] = [];
  if (isCityTile(tile) && state.championshipHost?.tile === tileIndex)
    boosts.push({
      multiplier: state.championshipHost.multiplier,
      source: "championship",
    });
  if (state.festivalTiles.includes(tileIndex))
    boosts.push({
      multiplier: CHANCE_AMOUNTS.initialHostMultiplier,
      source: "festival",
    });
  if (
    isCityTile(tile) &&
    property.owner !== null &&
    ownsCountry(state, property.owner, tile.country)
  )
    boosts.push({
      multiplier: CHANCE_AMOUNTS.countryMultiplier,
      source: "country",
    });
  if (boosts.length === 0) return null;
  if (rules(state).rentModifiers === "additive")
    return {
      multiplier: rentMultiplier(
        state,
        boosts.map((boost) => boost.multiplier),
      ),
      source: boosts.length > 1 ? "combined" : boosts[0].source,
    };
  return boosts.reduce((best, boost) =>
    best.multiplier >= boost.multiplier ? best : boost,
  );
}
/** Quote another build level without changing ownership or frozen bonuses. */
export function propertyRentAt(
  state: PublicState,
  tile: number,
  level: BuildLevel,
): number {
  return propertyRent(
    {
      ...state,
      properties: state.properties.map((property) =>
        property.tile === tile ? { ...property, level } : property,
      ),
    },
    tile,
  );
}
/** Quote the current owned city; the protected Hotel/legacy Landmark cannot be bought out. */
export function buyoutPrice(state: PublicState, tile: number): number | null {
  const property = getProperty(state, tile);
  return !property || property.owner === null
    ? null
    : buyoutPriceAt(state, tile, property.level);
}
/** Projects a single purchase or upgrade through the same rent rules as live play. */
export function previewPropertyRent(
  state: PublicState,
  tile: number,
  seat: Seat,
  level: BuildLevel,
): number {
  const property = getProperty(state, tile);
  if (!property) return 0;
  const hostChangesOwner =
    !rules(state).championshipPersists &&
    property.owner !== seat &&
    state.championshipHost?.tile === tile;
  return propertyRent(
    {
      ...state,
      properties: state.properties.map((candidate) =>
        candidate.tile === tile
          ? { ...candidate, owner: seat, level }
          : candidate,
      ),
      championshipHost: hostChangesOwner ? null : state.championshipHost,
    },
    tile,
  );
}

/** Construction cap before checking the player's budget or stored decision cap. */
/** A borrower's credit; everyone starts at tier B. */
export function creditOf(player: PlayerState): Credit {
  return player.credit ?? { tier: "B", onTime: 0 };
}
/** Per-lap rate for a new bank loan, raised during recession and halved for Bankers. */
export function loanRatePercent(state: PublicState, seat: Seat): number {
  const base = LOAN_RULES.tiers[effectiveCreditTier(state, seat)].ratePercent;
  const cycleRate =
    ruleOn(state, "cycles") && economyOf(state).phase === "recession"
      ? Math.max(base, X.recessionLoanRatePercent)
      : base;
  return careerOf(state, seat) === "banker"
    ? Math.max(1, Math.ceil((cycleRate * C.bankerLoanRatePercent) / 100))
    : cycleRate;
}
/** Credit-tier loan limit for this seat (doubled for Bankers). */
export function bankLoanLimit(state: PublicState, seat: Seat): number {
  const terms = LOAN_RULES.tiers[effectiveCreditTier(state, seat)];
  return careerOf(state, seat) === "banker"
    ? percentOf(terms.limit, C.bankerLimitPercent)
    : terms.limit;
}
/** Early payoff for an active bank loan: accrued debt, at least one lap's interest. */
export function earlyRepayCost(loan: BuildLoan): number {
  return Math.max(
    loan.owed,
    loan.principal + Math.ceil((loan.principal * loan.rate) / 100),
  );
}
/** The construction loan offered toward a build cost, or 0 when none is. */
export function buildLoanOffer(
  state: PublicState,
  seat: Seat,
  tile: number,
  cost: number,
): number {
  if (state.config.constructionLoans !== true) return 0;
  const player = getPlayer(state, seat);
  if (player.buildLoan || getProperty(state, tile)?.foreclosedDebt) return 0;
  const terms = LOAN_RULES.tiers[effectiveCreditTier(state, seat)];
  const ltv =
    careerOf(state, seat) === "appraiser"
      ? Math.min(100, terms.loanToValuePercent + C.appraiserExtraLtvPercent)
      : terms.loanToValuePercent;
  return Math.min(bankLoanLimit(state, seat), Math.floor((cost * ltv) / 100));
}
/**
 * Bank cash loan offered under rule 32, or 0 if unavailable.
 * Tier S borrows unsecured (`tile === null`) up to its limit; tiers B/A/C
 * pledge one owned, unencumbered property up to 70% (85% for Appraisers) of its value.
 */
export function bankLoanOffer(
  state: PublicState,
  seat: Seat,
  tile: number | null,
): number {
  if (!ruleOn(state, "bankLoans")) return 0;
  const player = getPlayer(state, seat);
  if (player.bankrupt || player.buildLoan || protectedNow(state, seat))
    return 0;
  const tier = effectiveCreditTier(state, seat);
  const limit = bankLoanLimit(state, seat);
  if (tier === "S") return tile === null ? limit : 0;
  if (tile === null) return 0;
  const property = getProperty(state, tile);
  if (
    !property ||
    property.owner !== seat ||
    property.foreclosedDebt ||
    player.extras?.p2pLoan?.tile === tile
  )
    return 0;
  const terms = LOAN_RULES.tiers[tier];
  const ltv =
    careerOf(state, seat) === "appraiser"
      ? Math.min(100, terms.loanToValuePercent + C.appraiserExtraLtvPercent)
      : terms.loanToValuePercent;
  return Math.min(
    limit,
    Math.floor((propertyInvestedValue(state, tile) * ltv) / 100),
  );
}
/** Legal TakeBankLoan actions for this seat under rule 32. */
function bankLoanActions(
  state: PublicState,
  seat: Seat,
): Extract<Action, { type: "TakeBankLoan" }>[] {
  if (!ruleOn(state, "bankLoans")) return [];
  const player = getPlayer(state, seat);
  if (player.bankrupt || player.buildLoan || protectedNow(state, seat))
    return [];
  if (effectiveCreditTier(state, seat) === "S")
    return bankLoanOffer(state, seat, null) > 0
      ? [{ type: "TakeBankLoan", tile: null }]
      : [];
  return player.properties
    .filter((tile) => bankLoanOffer(state, seat, tile) > 0)
    .map((tile) => ({ type: "TakeBankLoan" as const, tile }));
}
export function maxBuildLevel(
  state: PublicState,
  seat: Seat,
  tileIndex: number,
  purchasing: boolean,
): BuildLevel {
  if (
    ruleOn(state, "residentialZoning") &&
    purchasing &&
    getTile(tileIndex, state.config)?.kind === "city" &&
    careerOf(state, seat) !== "inspector"
  )
    return 0;
  const prop = getProperty(state, tileIndex);
  if (prop?.extras?.rawLandReadyRound !== undefined) return 0;
  let level = baseBuildLevel(state, seat, tileIndex, purchasing);
  if (prop?.extras?.heritage) level = Math.min(level, 3) as BuildLevel;
  // Tier C borrowers may not raise a Hotel.
  if (
    (state.config.constructionLoans === true || ruleOn(state, "bankLoans")) &&
    effectiveCreditTier(state, seat) === "C"
  )
    level = Math.min(level, 3) as BuildLevel;
  // Planning Inspector weakness: at most 2 Hotels owned simultaneously.
  if (careerOf(state, seat) === "inspector" && level >= 4) {
    const hotels = state.properties.filter(
      (property) =>
        property.owner === seat &&
        property.tile !== tileIndex &&
        property.level >= 4,
    ).length;
    if (hotels >= C.inspectorMaxHotels)
      level = Math.min(level, 3) as BuildLevel;
  }
  return level;
}
function baseBuildLevel(
  state: PublicState,
  seat: Seat,
  tileIndex: number,
  purchasing: boolean,
): BuildLevel {
  if (getTile(tileIndex, state.config)?.kind === "resort") return 0;
  const level = getProperty(state, tileIndex)?.level ?? 0;
  if (!purchasing && level === 4) return rules(state).topLevel;
  if (state.config.hotelsDirectly === true) return 4;
  // Reference rooms allow two houses before a first completed lap, then three.
  const lapped = getPlayer(state, seat).laps > 0;
  const houses = lapped ? 3 : rules(state).firstLapHouseCap;
  if (
    state.config.hotelPurchaseRule === "staged-hotels" &&
    (purchasing || level < 3)
  )
    return houses;
  return lapped ? 4 : houses;
}
/**
 * Whether a forced sale is now the seller's own choice: the debt is settled
 * and the room lets them keep raising cash. Saves before rules version 14
 * close the phase the moment cash reaches zero.
 */
function optionalSale(state: PublicState, seat: Seat): boolean {
  return (
    state.config.sellBeyondDebt === true && getPlayer(state, seat).cash >= 0
  );
}
export function propertyRefund(state: PublicState, tile: number): number {
  const owner = propertyOwner(state, tile);
  const basePct = state.config.sellBackPercent ?? rules(state).sellBackPercent;
  const pct =
    owner !== null && careerOf(state, owner) === "appraiser"
      ? Math.min(100, basePct + C.appraiserExtraRefundPercent)
      : basePct;
  return Math.floor((propertyInvestedValue(state, tile) * pct) / 100);
}
/** Cash a sale nets after settling any bank loan secured on that property. */
export function netSaleRefund(
  state: PublicState,
  seat: Seat,
  tile: number,
): number {
  const refund = propertyRefund(state, tile);
  const loan = getPlayer(state, seat).buildLoan;
  return loan && loan.tile === tile ? Math.max(0, refund - loan.owed) : refund;
}
function purchaseCost(
  state: PublicState,
  tileIndex: number,
  level: BuildLevel,
): number {
  const tile = getTile(tileIndex, state.config);
  return tile && isCityTile(tile)
    ? getTileInvestedValue(
        tileIndex,
        level,
        economyRule(state.config),
        state.config,
      )
    : ECONOMY.resortPrice;
}
/** A purchase price after a Black Friday discount, rounded up as a charge. */
function buyCost(
  state: PublicState,
  pending: {
    readonly tile: number;
    readonly discountPercent?: number;
    readonly seat?: Seat;
  },
  level: BuildLevel,
): number {
  const buyer = pending.seat ?? state.pending?.seat;
  const land = purchaseCost(state, pending.tile, 0);
  let cost = marketCost(
    state,
    land,
    purchaseCost(state, pending.tile, level) - land,
    buyer,
    pending.tile,
    level,
  );
  // Auctioneer weakness: buying land directly from the Bank costs +10%.
  if (buyer !== undefined && careerOf(state, buyer) === "auctioneer")
    cost = percentOf(cost, C.auctioneerDirectBuyPercent);
  // Broker skill deposit waiver: 15% off next unowned buy.
  if (buyer !== undefined && getPlayer(state, buyer).extras?.brokerDepositReady)
    cost = percentOf(cost, 100 - C.brokerDepositDiscountPercent);
  return pending.discountPercent
    ? Math.ceil((cost * (100 - pending.discountPercent)) / 100)
    : cost;
}
/**
 * What an opponent would pay to buy out this city at a level, or null when
 * the level (reference Hotel, prototype Landmark), a resort or Philanthropist
 * weakness protects it.
 */
export function buyoutPriceAt(
  state: PublicState,
  tileIndex: number,
  level: BuildLevel,
  buyer?: Seat,
): number | null {
  const owner = propertyOwner(state, tileIndex);
  const extras = getProperty(state, tileIndex)?.extras;
  const econ = economyOf(state);
  if (
    extras?.heritage ||
    extras?.compound ||
    (econ.marketFreezeUntilRound !== undefined &&
      state.round < econ.marketFreezeUntilRound) ||
    (ruleOn(state, "takeover") &&
      level === 0 &&
      owner !== null &&
      careerOf(state, owner) === "detective")
  )
    return null;
  // Community Sponsor weakness: cannot hostile-buyout a poorer player.
  if (
    buyer !== undefined &&
    owner !== null &&
    careerOf(state, buyer) === "philanthropist" &&
    netWorth(state, owner) < netWorth(state, buyer)
  )
    return null;
  let price = baseBuyoutPrice(state, tileIndex, level);
  if (price === null) return null;
  if (
    ruleOn(state, "takeover") &&
    level === 0 &&
    buyer !== undefined &&
    careerOf(state, buyer) === "lawyer"
  )
    price = percentOf(price, P.takeoverLawyerPercent);
  if (
    extras?.revaluedPercent !== undefined &&
    extras.revaluedUntilRound !== undefined &&
    state.round < extras.revaluedUntilRound
  )
    price = percentOf(price, extras.revaluedPercent);
  if (buyer !== undefined && careerOf(state, buyer) === "broker")
    price = percentOf(price, C.brokerBuyoutPercent);
  if (buyer !== undefined && getPlayer(state, buyer).extras?.badDebtDiscount)
    price = percentOf(price, C.bankerBadDebtDiscountPercent);
  return price;
}
function baseBuyoutPrice(
  state: PublicState,
  tileIndex: number,
  level: BuildLevel,
): number | null {
  const tile = getTile(tileIndex, state.config);
  if (!tile || !isCityTile(tile) || level >= rules(state).protectedLevel)
    return null;
  // Hostile takeover: empty land at 2.5 times its price, never a full set.
  if (ruleOn(state, "takeover") && level === 0) {
    const owner = propertyOwner(state, tileIndex);
    if (owner !== null && ownsCountry(state, owner, tile.country)) return null;
    return percentOf(landPrice(state, tileIndex), X.takeoverLandPercent);
  }
  return (
    getTileInvestedValue(
      tileIndex,
      level,
      economyRule(state.config),
      state.config,
    ) * ECONOMY.buyoutMultiplier
  );
}
/** Hosting again on the current host is free; moving the championship has a fee. */
export function championshipCost(
  state: PublicState,
  tile: number,
  seat?: Seat,
): number {
  if (state.championshipHost?.tile === tile) return 0;
  let fee = rules(state).championshipFee;
  const hostSeat = seat ?? state.pending?.seat;
  if (hostSeat !== undefined) {
    const career = careerOf(state, hostSeat);
    if (career === "kol") fee = percentOf(fee, C.kolPromoDiscountPercent);
    else if (career === "architect")
      fee = percentOf(fee, C.architectDiscountPercent);
  }
  return fee;
}
/** The championship after hosting it on a tile: a prototype move restarts at ×2. */
export function nextChampionship(
  state: PublicState,
  tile: number,
): NonNullable<PublicState["championshipHost"]> {
  const economy = rules(state);
  const host = state.championshipHost;
  return {
    tile,
    multiplier:
      host && (host.tile === tile || economy.championshipPersists)
        ? Math.min(economy.maxHostMultiplier, host.multiplier + 1)
        : CHANCE_AMOUNTS.initialHostMultiplier,
  };
}
/** The rent owed after choosing at most one protection; null pays it in full. */
export function rentCardPayment(amount: number, card: KeepCard | null): number {
  return card === "Guardian Angel" || card === "CtpInsurance"
    ? 0
    : card === "Coupon"
      ? Math.ceil(amount / 2)
      : amount;
}
/** Destinations are quoted from the same rule used when opening a flight. */
export function worldTourTargets(state: PublicState, seat: Seat): number[] {
  const player = getPlayer(state, seat);
  const others = getBoard(state.config)
    .filter((tile) => tile.index !== player.position)
    .map((tile) => tile.index);
  if (!rules(state).travelToFreeProperties) return others;
  const owned = (...owners: (Seat | null)[]) =>
    others.filter(
      (tile) =>
        getProperty(state, tile) !== undefined &&
        owners.includes(propertyOwner(state, tile)),
    );
  if (worldTourRule(state.config) === "free-and-own") return owned(null, seat);
  const free = owned(null);
  return free.length > 0 ? free : owned(seat);
}
/** Tiles from one space to another going clockwise; the same space is a lap. */
function clockwiseSteps(from: number, to: number, size: number): number {
  return (to - from + size) % size || size;
}
/** The Start salary a flight to this tile collects on its clockwise route. */
export function travelSalary(
  state: PublicState,
  seat: Seat,
  tile: number,
): number {
  const position = getPlayer(state, seat).position;
  const size = boardSizeOf(state.config);
  return position + clockwiseSteps(position, tile, size) >= size
    ? state.config.startSalary
    : 0;
}
export function actionCost(state: PublicState, action: Action): number {
  const pending = state.pending;
  if (!pending) return 0;
  switch (action.type) {
    case "Buy":
      return pending.kind === "buy" ? buyCost(state, pending, action.level) : 0;
    case "Build":
      return pending.kind === "build"
        ? buildCost(state, pending.tile, action.level)
        : 0;
    case "Buyout":
      return pending.kind === "buyout" ? pending.price : 0;
    case "PayIsland":
      return pending.kind === "island" ? pending.fee : 0;
    case "Travel":
      return pending.kind === "travel" ? pending.fee : 0;
    case "ChooseHost":
      return pending.kind === "host" ? championshipCost(state, action.tile) : 0;
    case "AcceptOffer":
      return pending.kind !== "offer"
        ? 0
        : pending.offer.type === "loan"
          ? X.p2pPrincipal
          : pending.offer.type === "venture"
            ? ventureShare(state, pending.offer.tile)
            : 0;
    case "Bid":
      return pending.kind === "auction" ? nextBid(pending) : 0;
    case "RepayLoan": {
      const loan = getPlayer(state, pending.seat).buildLoan;
      return loan ? earlyRepayCost(loan) : 0;
    }
    case "PlaygroundEstate":
      return playgroundEstateCost(state, pending.seat, action.kind);
    default:
      return 0;
  }
}
export function legalActions(state: PublicState, seat: Seat): Action[] {
  const pending = state.pending;
  if (
    state.status !== "active" ||
    state.pause?.kind === "paused" ||
    !pending ||
    pending.seat !== seat ||
    getPlayer(state, seat).bankrupt
  )
    return [];
  const player = getPlayer(state, seat);
  switch (pending.kind) {
    case "roll":
      return [
        { type: "Roll" },
        ...careerSkillActions(state, seat),
        ...playgroundActions(state, seat),
        ...financeActions(state, seat),
        ...offerActions(state, seat),
      ];
    case "offer": {
      const offer = pending.offer;
      const affordable =
        offer.type === "loan"
          ? player.cash >= X.p2pPrincipal
          : offer.type === "venture"
            ? player.cash >= ventureShare(state, offer.tile)
            : true;
      return [
        { type: "Decline" },
        ...(affordable ? [{ type: "AcceptOffer" as const }] : []),
      ];
    }
    case "hui":
      return [{ type: "Decline" }, { type: "Bid" }];
    case "auction":
      return [
        { type: "Decline" },
        ...(player.cash >= nextBid(pending, careerOf(state, seat)) &&
        pending.leader !== seat
          ? [{ type: "Bid" as const }]
          : []),
      ];
    case "career":
      return pending.options.map((career) => ({
        type: "ChooseCareer" as const,
        career,
      }));
    case "island":
      return [
        { type: "Roll" },
        ...(ruleOn(state, "communityService") &&
        player.cash >= X.communityService &&
        state.turnOrder.length > 1
          ? [{ type: "CommunityService" as const }]
          : []),
        ...(player.cash >= pending.fee ? [{ type: "PayIsland" as const }] : []),
        ...(player.heldCards.some(isEscapeCard)
          ? [{ type: "UseEscapeCard" as const }]
          : []),
      ];
    case "travel":
      return player.cash >= pending.fee
        ? [
            { type: "Roll" },
            ...pending.targets.map((tile) => ({
              type: "Travel" as const,
              tile,
            })),
          ]
        : [{ type: "Roll" }];
    case "buy": {
      const actions: Action[] = [{ type: "Decline" }];
      // Bankruptcy protection, frozen account, or side lockdown blocks buying.
      const buyEcon = economyOf(state);
      const buySide = Math.floor(
        pending.tile / (boardSizeOf(state.config) / 4),
      );
      if (
        protectedNow(state, seat) ||
        (player.extras?.accountFrozenUntilRound !== undefined &&
          state.round < player.extras.accountFrozenUntilRound) ||
        (buyEcon.lockdownSide &&
          state.round < buyEcon.lockdownSide.untilRound &&
          buyEcon.lockdownSide.side === buySide)
      )
        return actions;
      const purchaseCap =
        state.config.hotelPurchaseRule === "staged-hotels"
          ? Math.min(
              pending.maxLevel,
              maxBuildLevel(state, seat, pending.tile, true),
            )
          : pending.maxLevel;
      const maxLevel =
        player.control === "bot" && state.config.botCanBuild === false
          ? 0
          : purchaseCap;
      for (let level = 0; level <= maxLevel; level++)
        if (buyCost(state, pending, level as BuildLevel) <= player.cash)
          actions.push({ type: "Buy", level: level as BuildLevel });
      return actions;
    }
    case "build": {
      const actions: Action[] = [{ type: "Decline" }];
      const buildEcon = economyOf(state);
      const buildSide = Math.floor(
        pending.tile / (boardSizeOf(state.config) / 4),
      );
      if (
        protectedNow(state, seat) ||
        (player.extras?.accountFrozenUntilRound !== undefined &&
          state.round < player.extras.accountFrozenUntilRound) ||
        (player.extras?.strikeUntilRound !== undefined &&
          state.round < player.extras.strikeUntilRound) ||
        (buildEcon.lockdownSide &&
          state.round < buildEcon.lockdownSide.untilRound &&
          buildEcon.lockdownSide.side === buildSide) ||
        (buildEcon.stalledSide &&
          state.round < buildEcon.stalledSide.untilRound &&
          buildEcon.stalledSide.side === buildSide) ||
        getProperty(state, pending.tile)?.extras?.rawLandReadyRound !==
          undefined
      )
        return actions;
      actions.push(...estateActions(state, seat, pending.tile));
      if (player.control === "bot" && state.config.botCanBuild === false)
        return actions;
      const current = getProperty(state, pending.tile)?.level ?? 0;
      const upgradeCap =
        state.config.hotelPurchaseRule === "staged-hotels"
          ? Math.min(
              pending.maxLevel,
              maxBuildLevel(state, seat, pending.tile, false),
            )
          : pending.maxLevel;
      for (let level = current + 1; level <= upgradeCap; level++) {
        const action: Action = { type: "Build", level: level as BuildLevel };
        if (actionCost(state, action) <= player.cash) actions.push(action);
      }
      // Short of cash, a construction loan can pay part of the cost.
      for (let level = current + 1; level <= upgradeCap; level++) {
        const cost = actionCost(state, {
          type: "Build",
          level: level as BuildLevel,
        });
        const loan = buildLoanOffer(state, seat, pending.tile, cost);
        if (cost > player.cash && loan > 0 && cost - loan <= player.cash)
          actions.push({
            type: "Build",
            level: level as BuildLevel,
            loan: true,
          });
      }
      return actions;
    }
    case "buyout":
      return player.cash >= pending.price
        ? [{ type: "Decline" }, { type: "Buyout" }]
        : [{ type: "Decline" }];
    case "rent-card":
      return [
        { type: "Decline" },
        ...pending.cards.map((card) => ({
          type: "UseRentCard" as const,
          card,
        })),
      ];
    case "host":
      return [
        // A paid championship is optional; the prototype host is mandatory.
        ...(rules(state).championshipFee > 0
          ? [{ type: "Decline" as const }]
          : []),
        ...pending.targets
          .filter((tile) => championshipCost(state, tile) <= player.cash)
          .map((tile) => ({ type: "ChooseHost" as const, tile })),
      ];
    case "card-target":
      return [
        ...(OPTIONAL_TARGET_CARDS.includes(pending.card)
          ? [{ type: "Decline" as const }]
          : []),
        ...pending.targets.map((tile) => ({
          type: "ChooseTarget" as const,
          tile,
        })),
      ];
    case "loan-due":
      return [
        { type: "Decline" },
        ...(player.cash >= pending.interest
          ? [{ type: "Refinance" as const }]
          : []),
      ];
    case "card-player":
      return pending.targets.map((target) => ({
        type: "ChoosePlayer" as const,
        seat: target,
      }));
    case "card-choice":
      return pending.cards.map((_, index) => ({
        type: "ChooseCard" as const,
        index,
      }));
    case "sell":
      // Settling the debt turns the phase optional: Decline finishes it.
      return [
        ...(optionalSale(state, seat) ? [{ type: "Decline" as const }] : []),
        ...pending.targets.map((tile) => ({ type: "Sell" as const, tile })),
        ...(player.cash < 0 ? bankLoanActions(state, seat) : []),
        ...(ruleOn(state, "chapter11") &&
        !player.extras?.usedProtection &&
        careerOf(state, seat) !== "detective" &&
        player.cash < 0
          ? [{ type: "Chapter11" as const }]
          : []),
        // One reverse auction per round, so a sale cannot stall the turn.
        ...(ruleOn(state, "reverseAuction") &&
        player.extras?.financeRound !== state.round
          ? pending.targets
              .filter(
                (tile) =>
                  tile !== player.buildLoan?.tile &&
                  state.turnOrder.some(
                    (other) =>
                      other !== seat &&
                      getPlayer(state, other).cash >= auctionStart(state, tile),
                  ),
              )
              .map((tile) => ({ type: "AuctionProperty" as const, tile }))
          : []),
      ];
  }
}
/** Legal active career skill actions before rolling (3-round cooldown). */
export function careerSkillActions(
  state: PublicState,
  seat: Seat,
): Extract<Action, { type: "UseCareerSkill" }>[] {
  const status = careerSkillStatus(state, seat);
  if (!status.career || !status.ready) return [];
  const player = getPlayer(state, seat);
  if (player.bankrupt || protectedNow(state, seat)) return [];
  const others = state.turnOrder.filter((other) => other !== seat);
  switch (status.career) {
    case "hui_master": {
      if (ruleOn(state, "choiHui") && huiOf(state).pot > 0 && others.length > 0)
        return [{ type: "UseCareerSkill" }];
      return others
        .filter((other) => getPlayer(state, other).cash > 0)
        .map((target) => ({ type: "UseCareerSkill" as const, target }));
    }
    case "broker": {
      const actions: Extract<Action, { type: "UseCareerSkill" }>[] = [];
      if (!player.extras?.brokerDepositReady)
        actions.push({ type: "UseCareerSkill" });
      for (const property of state.properties) {
        if (
          property.owner === null &&
          getTile(property.tile, state.config)?.kind === "city" &&
          state.turnOrder.some(
            (bidder) =>
              getPlayer(state, bidder).cash >=
              auctionStart(state, property.tile),
          )
        )
          actions.push({ type: "UseCareerSkill", tile: property.tile });
      }
      return actions;
    }
    case "contractor":
      return state.properties
        .filter((property) => {
          if (
            property.owner === null ||
            property.owner === seat ||
            property.level >= 3 ||
            getTile(property.tile, state.config)?.kind !== "city"
          )
            return false;
          const next = (property.level + 1) as BuildLevel;
          const baseBuild = Math.max(
            0,
            purchaseCost(state, property.tile, next) -
              propertyInvestedValue(state, property.tile),
          );
          const ownerCost =
            percentOf(baseBuild, C.contractorHelpDiscountPercent) +
            C.contractorHelpFee;
          return getPlayer(state, property.owner).cash >= ownerCost;
        })
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "banker":
      return [
        { type: "UseCareerSkill", delta: 1 },
        { type: "UseCareerSkill", delta: -1 },
      ];
    case "lawyer":
      return player.extras?.lawyerImmunity ? [] : [{ type: "UseCareerSkill" }];
    case "inspector":
      return state.properties
        .filter(
          (property) =>
            property.owner !== null &&
            property.owner !== seat &&
            (property.extras?.sealedUntilRound === undefined ||
              state.round >= property.extras.sealedUntilRound),
        )
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "kol":
      return state.properties
        .filter((property) => property.owner === seat)
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "stock_shark":
      return player.cash >= C.sharkShortStake
        ? [{ type: "UseCareerSkill" }]
        : [];
    case "logistics":
      return player.extras?.diceAdjust !== undefined
        ? []
        : ([-2, -1, 1, 2] as const).map((delta) => ({
            type: "UseCareerSkill" as const,
            delta,
          }));
    case "architect":
      return state.properties
        .filter(
          (property) =>
            property.owner === seat &&
            getTile(property.tile, state.config)?.kind === "city",
        )
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "appraiser": {
      const ownedCities = state.properties.filter(
        (property) =>
          property.owner !== null &&
          getTile(property.tile, state.config)?.kind === "city",
      );
      return ownedCities.flatMap((property) => [
        {
          type: "UseCareerSkill" as const,
          tile: property.tile,
          delta: 1 as const,
        },
        {
          type: "UseCareerSkill" as const,
          tile: property.tile,
          delta: -1 as const,
        },
      ]);
    }
    case "fnb_owner":
      return state.properties
        .filter((property) => property.owner !== null)
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "insurer":
      return others
        .filter((other) => getPlayer(state, other).cash >= C.insurerContractFee)
        .map((target) => ({ type: "UseCareerSkill" as const, target }));
    case "pawnbroker": {
      if (player.cash < C.pawnPrincipal) return [];
      return others
        .filter((other) => {
          const target = getPlayer(state, other);
          if (target.extras?.p2pLoan) return false;
          return target.properties.some(
            (tile) =>
              !getProperty(state, tile)?.foreclosedDebt &&
              tile !== target.buildLoan?.tile,
          );
        })
        .map((target) => ({ type: "UseCareerSkill" as const, target }));
    }
    case "ai_founder":
      return state.properties
        .filter(
          (property) =>
            property.owner === seat &&
            property.level >= 1 &&
            getTile(property.tile, state.config)?.kind === "city",
        )
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "detective":
      return others.map((target) => ({
        type: "UseCareerSkill" as const,
        target,
      }));
    case "auctioneer":
      return state.properties
        .filter((property) => {
          const isTarget =
            (property.owner === null &&
              getTile(property.tile, state.config)?.kind === "city") ||
            Boolean(property.foreclosedDebt);
          if (!isTarget) return false;
          const start = auctionStart(
            state,
            property.tile,
            C.auctioneerSkillDiscountPercent,
          );
          return state.turnOrder.some(
            (bidder) =>
              bidder !== property.owner &&
              getPlayer(state, bidder).cash >= start,
          );
        })
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
    case "accountant":
      return others.map((target) => ({
        type: "UseCareerSkill" as const,
        target,
      }));
    case "philanthropist":
      return others.length > 0 && player.cash >= C.philanthropistReliefGift
        ? [{ type: "UseCareerSkill" }]
        : [];
    case "green_energy":
      return state.properties
        .filter((property) => property.owner === seat)
        .map((property) => ({
          type: "UseCareerSkill" as const,
          tile: property.tile,
        }));
  }
}
/** Pre-roll San Choi expansion actions (rules 34, 35, 36, 38, 39, 40). */
function playgroundActions(state: PublicState, seat: Seat): Action[] {
  const player = getPlayer(state, seat);
  if (player.bankrupt || protectedNow(state, seat)) return [];
  const extras = player.extras ?? {};
  const career = careerOf(state, seat);
  const actions: Action[] = [];
  if (
    activePlaygroundDeck(state.config).length > 0 &&
    extras.playgroundCardRound !== state.round
  )
    actions.push({ type: "DrawPlaygroundCard" });
  if (ruleOn(state, "hotLoan") && !extras.hotLoan)
    actions.push({ type: "TakeHotLoan" });
  if (ruleOn(state, "homestay")) {
    const cost = playgroundEstateCost(state, seat, "homestay");
    if (player.cash >= cost) {
      for (const prop of state.properties) {
        if (
          prop.owner === seat &&
          prop.level >= 1 &&
          !prop.extras?.homestay &&
          getTile(prop.tile, state.config)?.kind === "city"
        )
          actions.push({
            type: "PlaygroundEstate",
            kind: "homestay",
            tile: prop.tile,
          });
      }
    }
  }
  if (ruleOn(state, "heritageZone")) {
    const cost = playgroundEstateCost(state, seat, "heritage");
    if (player.cash >= cost) {
      for (const prop of state.properties) {
        if (
          prop.owner === seat &&
          prop.level >= 1 &&
          prop.level < 4 &&
          !prop.extras?.heritage &&
          getTile(prop.tile, state.config)?.kind === "city"
        )
          actions.push({
            type: "PlaygroundEstate",
            kind: "heritage",
            tile: prop.tile,
          });
      }
    }
  }
  if (ruleOn(state, "compoundEstate")) {
    const cost = playgroundEstateCost(state, seat, "compound");
    if (player.cash >= cost) {
      const minHouses =
        career === "architect" || career === "contractor" ? 1 : 2;
      for (const country of getBoardCountryIds(state.config)) {
        if (!ownsCountry(state, seat, country)) continue;
        const cities = getCountryCityTiles(country, state.config);
        const ready =
          cities.length > 0 &&
          cities.every((c) => {
            const p = getProperty(state, c.index);
            return (
              p !== undefined && p.level >= minHouses && !p.extras?.compound
            );
          });
        if (ready)
          actions.push({
            type: "PlaygroundEstate",
            kind: "compound",
            tile: cities[0].index,
          });
      }
    }
  }
  if (ruleOn(state, "residentialZoning")) {
    const cost = playgroundEstateCost(state, seat, "zone");
    if (player.cash >= cost) {
      for (const prop of state.properties) {
        const ready = prop.extras?.rawLandReadyRound;
        if (
          prop.owner === seat &&
          ready !== undefined &&
          (state.round >= ready || career === "inspector")
        )
          actions.push({
            type: "PlaygroundEstate",
            kind: "zone",
            tile: prop.tile,
          });
      }
    }
  }
  return actions;
}
/** Bank products a player may use before rolling (rules 10, 18, 27, 28, 32). */
function financeActions(state: PublicState, seat: Seat): Action[] {
  const player = getPlayer(state, seat);
  const extras = player.extras ?? {};
  const career = careerOf(state, seat);
  const actions: Action[] = [];
  // One bank operation per round, so a turn cannot be stalled indefinitely.
  if (extras.financeRound === state.round) return actions;
  if (ruleOn(state, "bankLoans") && !protectedNow(state, seat)) {
    if (player.buildLoan) {
      if (player.cash >= earlyRepayCost(player.buildLoan))
        actions.push({ type: "RepayLoan" });
    } else actions.push(...bankLoanActions(state, seat));
  }
  if (ruleOn(state, "bonds")) {
    if (player.cash >= X.bond) actions.push({ type: "BuyBond" });
    if ((extras.bonds ?? 0) > 0) actions.push({ type: "SellBond" });
  }
  if (ruleOn(state, "deposits")) {
    if (!extras.deposit && player.cash >= X.deposit)
      actions.push({ type: "Deposit" });
    if (extras.deposit) actions.push({ type: "Withdraw" });
  }
  const ventureStake =
    career === "stock_shark"
      ? percentOf(X.ventureStake, C.sharkVentureStakePercent)
      : X.ventureStake +
        (career === "accountant" ? C.accountantHotMoneyFee : 0);
  if (
    ruleOn(state, "venture") &&
    career !== "lawyer" &&
    career !== "insurer" &&
    player.cash >= ventureStake
  )
    actions.push({ type: "Venture" });
  if (ruleOn(state, "insurance") && player.cash >= X.coverPremium) {
    if (!extras.disasterCover)
      actions.push({ type: "BuyCover", cover: "disaster" });
    if (!extras.defaultCover)
      actions.push({ type: "BuyCover", cover: "default" });
  }
  return actions;
}
/** A mall on a Hotel (rule 11) and rezoning into a neighbour's set (rule 13). */
function estateActions(state: PublicState, seat: Seat, tile: number): Action[] {
  const property = getProperty(state, tile);
  const city = getTile(tile, state.config);
  if (!property || !city || !isCityTile(city)) return [];
  const cash = getPlayer(state, seat).cash;
  const land = landPrice(state, tile);
  const career = careerOf(state, seat);
  const actions: Action[] = [];
  const mallCost =
    career === "architect"
      ? percentOf(
          percentOf(land, X.mallLandPercent),
          C.architectDiscountPercent,
        )
      : percentOf(land, X.mallLandPercent);
  if (
    ruleOn(state, "mall") &&
    property.level === 4 &&
    !property.extras?.mall &&
    mallCost <= cash
  )
    actions.push({ type: "BuildMall" });
  const own = effectiveCountry(state, city);
  const rezoneCost =
    career === "lawyer" ? 0 : percentOf(land, X.rezoneLandPercent);
  if (
    ruleOn(state, "zoning") &&
    career !== "detective" &&
    rezoneCost <= cash &&
    !ownsCountry(state, seat, own as CountryId)
  ) {
    const size = boardSizeOf(state.config);
    const neighbours = new Set<string>();
    for (const index of [tile - 1, tile + 1]) {
      const near = getTile((index + size) % size, state.config);
      if (near && isCityTile(near)) {
        const country = effectiveCountry(state, near);
        if (country !== own) neighbours.add(country);
      }
    }
    for (const country of neighbours)
      actions.push({ type: "Reclassify", country });
  }
  return actions;
}
/** The next bid in an auction: opening price, then +10% (+5% for Auctioneer). */
export function nextBid(
  pending: {
    readonly price: number;
    readonly leader: Seat | null;
  },
  bidderCareer?: Career,
): number {
  const step =
    bidderCareer === "auctioneer"
      ? C.auctioneerStepPercent
      : X.auctionStepPercent;
  return pending.leader === null
    ? pending.price
    : percentOf(pending.price, 100 + step);
}
/** The opening price of an auction: half the property's value, scaled by appraisal/skill. */
function auctionStart(
  state: PublicState,
  tile: number,
  discountPercent = 100,
): number {
  const property = getProperty(state, tile);
  let base =
    property?.owner === null
      ? landPrice(state, tile)
      : propertyInvestedValue(state, tile);
  if (
    property?.extras?.revaluedPercent !== undefined &&
    property.extras.revaluedUntilRound !== undefined &&
    state.round < property.extras.revaluedUntilRound
  )
    base = percentOf(base, property.extras.revaluedPercent);
  return Math.max(
    1,
    percentOf(percentOf(base, X.auctionStartPercent), discountPercent),
  );
}
/** What a joint venture partner pays for half of a property (rule 12). */
export function ventureShare(state: PublicState, tile: number): number {
  return percentOf(propertyInvestedValue(state, tile), X.venturePartnerPercent);
}
/** Proposals a player may make to another before rolling (rules 4, 12, 15, 20). */
function offerActions(state: PublicState, seat: Seat): Action[] {
  const player = getPlayer(state, seat);
  const extras = player.extras ?? {};
  if (extras.financeRound === state.round) return [];
  const others = state.turnOrder
    .filter((other) => other !== seat)
    .map((other) => getPlayer(state, other));
  const own = state.properties.filter((property) => property.owner === seat);
  const free = (property: PropertyState) =>
    !property.extras?.partner && !property.extras?.tenant;
  const actions: Action[] = [];
  const offer = (to: Seat, value: Offer) =>
    actions.push({ type: "Propose", to, offer: value });
  if (
    ruleOn(state, "p2pLending") &&
    !extras.p2pLoan &&
    careerOf(state, seat) !== "lawyer"
  ) {
    const collateral = own
      .filter(
        (property) =>
          !property.foreclosedDebt && property.tile !== player.buildLoan?.tile,
      )
      .sort(
        (a, b) =>
          landPrice(state, a.tile) - landPrice(state, b.tile) ||
          a.tile - b.tile,
      )[0];
    if (collateral)
      for (const other of others)
        if (other.cash >= X.p2pPrincipal)
          offer(other.seat, { type: "loan", tile: collateral.tile });
  }
  const cities = own.filter(
    (property) =>
      getTile(property.tile, state.config)?.kind === "city" && free(property),
  );
  if (ruleOn(state, "jointVenture")) {
    const best = [...cities].sort(
      (a, b) =>
        propertyInvestedValue(state, b.tile) -
          propertyInvestedValue(state, a.tile) || a.tile - b.tile,
    )[0];
    if (best)
      for (const other of others)
        if (other.cash >= ventureShare(state, best.tile))
          offer(other.seat, { type: "venture", tile: best.tile });
  }
  if (ruleOn(state, "sublease")) {
    const empty = cities
      .filter((property) => property.level === 0)
      .sort(
        (a, b) =>
          landPrice(state, a.tile) - landPrice(state, b.tile) ||
          a.tile - b.tile,
      )[0];
    if (empty)
      for (const other of others)
        offer(other.seat, { type: "lease", tile: empty.tile });
  }
  if (ruleOn(state, "alliances") && extras.ally === undefined)
    for (const other of others)
      if (other.extras?.ally === undefined)
        offer(other.seat, { type: "alliance" });
  return actions;
}
/** Rent between allies is halved; outsiders pay more on allied land (rule 20). */
function allianceRent(
  state: PublicState,
  payer: Seat,
  owner: Seat,
  rent: number,
): number {
  if (!ruleOn(state, "alliances")) return rent;
  const ally = getPlayer(state, owner).extras?.ally;
  if (ally === undefined) return rent;
  return ally === payer
    ? Math.ceil((rent * X.allyRentPercent) / 100)
    : percentOf(rent, X.allianceOutsiderPercent);
}
/** Bank payments that feed the community relief fund. */
const FUND_REASONS: readonly string[] = [
  "Tax",
  "Maintenance",
  "VacantTax",
  "Foreclosure",
  "Parking Fine",
];
/** Houses at a price each, Hotels (and above) at another. */
function buildingCount(
  state: PublicState,
  seat: Seat,
  perHouse: number,
  perHotel: number,
): number {
  return state.properties
    .filter(
      (property) =>
        property.owner === seat &&
        getTile(property.tile, state.config)?.kind === "city",
    )
    .reduce(
      (sum, property) =>
        sum + (property.level >= 4 ? perHotel : property.level * perHouse),
      0,
    );
}
/** Target cards the drawer may decline because they cost the drawer. */
const OPTIONAL_TARGET_CARDS: readonly ChanceCard[] = [
  "Land Swap",
  "CtpFireSale",
  "CtpAssetSwap",
];
function sameAction(a: Action, b: Action): boolean {
  const left = a as Readonly<Record<string, unknown>>;
  const right = b as Readonly<Record<string, unknown>>;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  // Offers nest an object, so values compare by content.
  return [...keys].every(
    (key) => JSON.stringify(left[key]) === JSON.stringify(right[key]),
  );
}
function rankStandings(state: PublicState, winner?: Seat): Standing[] {
  const rank = (seat: Seat) => state.startingTurnOrder.indexOf(seat);
  const living = state.players
    .filter((player) => !player.bankrupt)
    .sort(
      (a, b) =>
        netWorth(state, b) - netWorth(state, a) ||
        b.cash - a.cash ||
        resortCount(state, b.seat) - resortCount(state, a.seat) ||
        rank(a.seat) - rank(b.seat),
    );
  const eliminated = [...state.eliminated]
    .reverse()
    .map((seat) => getPlayer(state, seat));
  const players = [...living, ...eliminated];
  if (winner !== undefined)
    players.sort((a, b) =>
      a.seat === winner ? -1 : b.seat === winner ? 1 : 0,
    );
  return players.map((player) => ({
    seat: player.seat,
    netWorth: netWorth(state, player),
  }));
}
function instantWin(state: PublicState, seat: Seat): WinKind | null {
  if (getPlayer(state, seat).bankrupt) return null;
  if (state.players.filter((player) => !player.bankrupt).length === 1)
    return "last-standing";
  if (
    state.config.tripleMonopoly !== false &&
    getBoardCountryIds(state.config).filter((country) =>
      ownsCountry(state, seat, country),
    ).length >= 3
  )
    return "triple-monopoly";
  for (let side = 1; state.config.lineMonopoly !== false && side <= 4; side++) {
    const tiles = getBoard(state.config).filter(
      (tile) => (isCityTile(tile) || isResortTile(tile)) && tile.side === side,
    );
    if (tiles.every((tile) => propertyOwner(state, tile.index) === seat))
      return "line-monopoly";
  }
  if (state.config.resortMonopoly !== false && resortCount(state, seat) === 4)
    return "resort-monopoly";
  return null;
}
function animationBudget(events: readonly GameEvent[]): number {
  return events.reduce((total, event) => {
    switch (event.type) {
      case "GameCreated":
        return (
          total +
          (event.state.config.turnOrderRule === "clockwise"
            ? DECISION_TIMING.startAnimation
            : 0)
        );
      case "DiceRolled":
        return total + DECISION_TIMING.diceAnimation;
      case "PlayerMoved": {
        // Mirrors the client: a move walks its route tile by tile, a long one
        // hops faster; only a move without a route jumps.
        const steps = Math.abs(event.steps ?? 0);
        return (
          total +
          (steps === 0
            ? DECISION_TIMING.jumpAnimation
            : Math.min(
                steps * DECISION_TIMING.stepAnimation,
                DECISION_TIMING.walkAnimation,
              ))
        );
      }
      case "SentToIsland":
      case "PlayerBankrupt":
        return total + DECISION_TIMING.islandAnimation;
      case "CardDrawn":
        return total + DECISION_TIMING.cardAnimation;
      case "SalaryPaid":
      case "RentPaid":
        return total + DECISION_TIMING.moneyAnimation;
      case "MoneyTransferred":
        return (
          total +
          (event.reason === "Tax"
            ? Math.max(
                DECISION_TIMING.moneyAnimation,
                DECISION_TIMING.taxAnimation,
              )
            : DECISION_TIMING.moneyAnimation)
        );
      case "BoughtOut":
      case "PropertyBought":
      case "PropertySold":
      case "PropertyUpgraded":
        return (
          total +
          DECISION_TIMING.moneyAnimation +
          DECISION_TIMING.propertyAnimation
        );
      case "PurchaseUnaffordable":
        return total + DECISION_TIMING.noticeAnimation;
      case "PropertyDowngraded":
        return total + DECISION_TIMING.wreckAnimation;
      case "PropertiesSwapped":
      case "PowerCut":
      case "ShieldRaised":
      case "ShieldBroken":
      case "PropertyGiven":
        return total + DECISION_TIMING.propertyAnimation;
      default:
        return total;
    }
  }, 0);
}
/** A player's own time for a decision, after the animations that open it. */
export function decisionWindow(
  config: GameConfig,
  kind: PendingDecision["kind"],
): number {
  return config.decisionSeconds !== undefined
    ? config.decisionSeconds * 1_000
    : kind === "sell"
      ? DECISION_TIMING.sell
      : kind === "roll" || kind === "island" || kind === "travel"
        ? DECISION_TIMING.roll
        : DECISION_TIMING.choice;
}
/**
 * When the animations that opened the pending decision finish at 1× speed.
 * The deadline already holds that presentation budget.
 */
export function decisionOpensAt(state: PublicState): number | null {
  const pending = state.pending;
  if (!pending || state.pause?.kind === "paused") return null;
  return pending.deadline - decisionWindow(state.config, pending.kind);
}
/** Server bots wait for the full presentation, followed by their thinking pause. */
export function botDecisionAt(state: PublicState): number | null {
  const presented = decisionOpensAt(state);
  if (presented === null || !state.pending) return null;
  return (
    presented +
    (state.pending.kind === "roll" ? BOT_TIMING.roll : BOT_TIMING.choice)
  );
}
type DecisionInput = PendingDecision extends infer T
  ? T extends PendingDecision
    ? Omit<T, "deadline">
    : never
  : never;

type ResolutionContext = EngineContext & {
  readonly chanceIndex?: (range: number) => number;
};
function resolutionContext(context: EngineContext): ResolutionContext {
  return {
    ...context,
    chanceIndex:
      context.chanceEntropy === undefined
        ? undefined
        : createEntropySampler(context.chanceEntropy),
  };
}

/** An action-local resolver: all public writes go through emit/applyEvent. */
function resolver(
  initial: GameState,
  context: ResolutionContext,
  openingEvents: readonly GameEvent[] = [],
) {
  let state = initial;
  const events: GameEvent[] = [...openingEvents];
  /** Black Friday: the next landing of this seat on this tile buys at a discount. */
  let discount: { seat: Seat; tile: number } | null = null;
  const emit = (event: GameEvent) => {
    state = { ...state, ...applyEvent(toPublic(state), event) };
    events.push(event);
  };
  const secrets = (
    changes: Partial<
      Pick<
        GameState,
        | "rngState"
        | "deck"
        | "discard"
        | "fortuneDeck"
        | "fortuneDiscard"
        | "resolutionQueue"
        | "extraRoll"
        | "turnEnded"
      >
    >,
  ) => {
    state = { ...state, ...changes };
  };
  const prepend = (...tasks: ResolutionTask[]) =>
    secrets({ resolutionQueue: [...tasks, ...state.resolutionQueue] });
  const open = (decision: DecisionInput) => {
    emit({
      type: "DecisionOpened",
      pending: {
        ...decision,
        deadline:
          context.now +
          decisionWindow(state.config, decision.kind) +
          animationBudget(events),
      } as PendingDecision,
    });
  };
  /** An ownership change clears a prototype host; a reference host stays put. */
  const clearHost = (tiles: readonly number[]) => {
    if (
      !rules(state).championshipPersists &&
      state.championshipHost &&
      tiles.includes(state.championshipHost.tile)
    )
      emit({ type: "ChampionshipChanged", host: null });
  };
  const checkWins = (): boolean => {
    const order = [
      state.activeSeat,
      ...state.startingTurnOrder.slice(
        state.startingTurnOrder.indexOf(state.activeSeat) + 1,
      ),
      ...state.startingTurnOrder.slice(
        0,
        state.startingTurnOrder.indexOf(state.activeSeat),
      ),
    ];
    for (const seat of order) {
      const kind = instantWin(state, seat);
      if (kind) {
        emit({
          type: "GameOver",
          winner: seat,
          kind,
          standings: rankStandings(state, seat),
        });
        secrets({ resolutionQueue: [], extraRoll: false });
        return true;
      }
    }
    return false;
  };
  const bankrupt = (seat: Seat, creditor: Seat | null) => {
    const player = getPlayer(state, seat);
    clearHost(player.properties);
    const fortuneHeld =
      state.fortuneDiscard !== undefined
        ? player.heldCards.filter(isFortuneDeckCard)
        : [];
    const chanceHeld =
      state.fortuneDiscard !== undefined
        ? player.heldCards.filter((card) => !isFortuneDeckCard(card))
        : player.heldCards;
    secrets({
      discard: [...state.discard, ...chanceHeld],
      ...(state.fortuneDiscard !== undefined
        ? { fortuneDiscard: [...state.fortuneDiscard, ...fortuneHeld] }
        : {}),
    });
    emit({
      type: "PlayerBankrupt",
      seat,
      creditor,
      writtenOff: -Math.min(0, player.cash),
      turnOrder: state.turnOrder.filter((candidate) => candidate !== seat),
      roundSeatsRemaining: state.roundSeatsRemaining.filter(
        (candidate) => candidate !== seat,
      ),
    });
    // Detective passive: bank bounty when an opponent goes bankrupt / defaults.
    for (const det of seatsWithCareer(state, "detective")) {
      if (det !== seat)
        emit({
          type: "MoneyTransferred",
          from: null,
          to: det,
          amount: C.detectiveBounty,
          reason: "DetectiveBounty",
        });
    }
    // Hui Master weakness: if a Hui circle is active when someone collapses,
    // compensate the poorest remaining player 30,000 first.
    if (
      ruleOn(state, "choiHui") &&
      huiOf(state).pot > 0 &&
      state.turnOrder.length > 0
    ) {
      for (const master of seatsWithCareer(state, "hui_master")) {
        const poorest = cashRankedOpponent(state, master, false);
        if (poorest !== undefined) {
          const comp = Math.min(
            C.huiCollapseCompensation,
            Math.max(0, getPlayer(state, master).cash),
          );
          if (comp > 0)
            emit({
              type: "MoneyTransferred",
              from: master,
              to: poorest,
              amount: comp,
              reason: "HuiCollapse",
            });
        }
      }
    }
  };
  /** Returns a used card to the discard pile of the deck it came from. */
  const discardUsed = (card: ChanceCard) => {
    if (isFortuneDeckCard(card) && state.fortuneDiscard !== undefined)
      secrets({ fortuneDiscard: [...state.fortuneDiscard, card] });
    else secrets({ discard: [...state.discard, card] });
  };
  const insolvency = (seat: Seat, creditor: Seat | null) => {
    let player = getPlayer(state, seat);
    if (player.bankrupt || player.cash >= 0 || protectedNow(state, seat))
      return;
    // Bailout: a held loan card lends the bank's money before any sale.
    if (player.heldCards.includes("CtpBailout") && !player.loan) {
      emit({ type: "CardUsed", seat, card: "CtpBailout" });
      discardUsed("CtpBailout");
      emit({
        type: "MoneyTransferred",
        from: null,
        to: seat,
        amount: CTP_AMOUNTS.bailoutLoan,
        reason: "CtpBailout",
      });
      emit({ type: "LoanChanged", seat, amount: CTP_AMOUNTS.bailoutLoan });
      player = getPlayer(state, seat);
      if (player.cash >= 0) return;
    }
    const sellable = player.properties.filter(
      (tile) => netSaleRefund(state, seat, tile) > 0,
    );
    const refund = sellable.reduce(
      (sum, tile) => sum + netSaleRefund(state, seat, tile),
      0,
    );
    const loanRescue = bankLoanActions(state, seat).reduce((best, action) => {
      const loan = bankLoanOffer(state, seat, action.tile);
      const extra =
        action.tile === null
          ? loan
          : Math.max(0, loan - netSaleRefund(state, seat, action.tile));
      return Math.max(best, extra);
    }, 0);
    if (
      player.cash + refund + loanRescue < 0 ||
      (sellable.length === 0 && loanRescue === 0)
    )
      bankrupt(seat, creditor);
    else open({ kind: "sell", seat, targets: sellable, creditor });
  };
  const payment = (
    from: Seat,
    to: Seat | null,
    amount: number,
    reason: string,
    tile?: number,
  ) => {
    if (getPlayer(state, from).bankrupt || amount === 0) return;
    // Bankruptcy protection freezes what the protected player owes.
    if (protectedNow(state, from)) return;
    if (to !== null && getPlayer(state, to).bankrupt) to = null;
    const payerCareer = careerOf(state, from);
    // Lawyer active skill: auto-cancels the next fine, tax or bad-card bank charge.
    if (
      to === null &&
      getPlayer(state, from).extras?.lawyerImmunity &&
      reason !== "BankLoan" &&
      reason !== "ConstructionLoan" &&
      reason !== "Foreclosure" &&
      reason !== "CtpBailout" &&
      reason !== "HuiContribution"
    ) {
      setExtras(from, { lawyerImmunity: undefined });
      return;
    }
    // Profession passive & weakness modifiers on bank fines, disasters and scandals.
    if (to === null) {
      const disasterReasons = [
        "CtpQuake",
        "CtpCrisis",
        "CtpRecession",
        "CtpDisasterFund",
      ];
      const repairReasons = [
        "CtpQuake",
        "ChancePropertyRepair",
        "FortuneStreetRepair",
      ];
      const legalFineReasons = [
        "Audit",
        "Parking Fine",
        "ChanceSpeedFine",
        "CtpTaxRaid",
      ];
      const mediaReasons = ["CtpScandal", "Charity", "Birthday", "CtpWedding"];
      if (
        (payerCareer === "philanthropist" || payerCareer === "detective") &&
        reason === "CtpScandal"
      )
        return;
      if (
        (payerCareer === "inspector" || payerCareer === "green_energy") &&
        (reason === "ChancePropertyRepair" || reason === "FortuneStreetRepair")
      )
        return;
      if (payerCareer === "contractor" && repairReasons.includes(reason))
        amount = percentOf(amount, C.contractorPenaltyPercent);
      if (payerCareer === "kol") {
        if (mediaReasons.includes(reason))
          amount = percentOf(amount, C.kolPromoDiscountPercent);
        else if (legalFineReasons.includes(reason))
          amount *= C.kolFineMultiplier;
      }
      if (payerCareer === "insurer" && disasterReasons.includes(reason))
        amount = percentOf(amount, C.insurerDamagePercent);
      if (payerCareer === "appraiser" && legalFineReasons.includes(reason))
        amount += C.appraiserLegalFee;
      if (
        payerCareer === "accountant" &&
        (reason === "CtpPropertyTax" || reason === "CtpTaxRaid")
      )
        amount = percentOf(amount, C.accountantTaxPercent);
      if (
        payerCareer === "ai_founder" &&
        (reason === "CtpCrisis" ||
          reason === "CtpRecession" ||
          reason === "CtpQuake")
      )
        amount += C.aiBlackSwanServerFee;
    }
    if (
      state.config.giftCanBankrupt === false &&
      ["Birthday", "Charity", "Patron"].includes(reason)
    )
      amount = Math.min(amount, Math.max(0, getPlayer(state, from).cash));
    if (amount <= 0) return;
    if (tile !== undefined && to !== null)
      emit({ type: "RentPaid", seat: from, owner: to, tile, amount });
    else emit({ type: "MoneyTransferred", from, to, amount, reason });
    // Taxes, fines and upkeep gather in the community relief fund.
    if (
      to === null &&
      ruleOn(state, "communityFund") &&
      FUND_REASONS.includes(reason)
    ) {
      const economy = economyOf(state);
      emit({
        type: "EconomyChanged",
        economy: { ...economy, fund: economy.fund + amount },
      });
    }
    insolvency(from, to);
  };
  /** Reference flights reach unowned and own properties; see WorldTourRule. */
  const travelTargets = (player: PlayerState): number[] => {
    return worldTourTargets(state, player.seat);
  };
  const startDecision = () => {
    const player = getPlayer(state, state.activeSeat);
    const careerPool = activeCareerPool(state.config);
    if (careerPool.length > 0 && !player.extras?.career) {
      const taken = new Set(
        state.players
          .map((candidate) => candidate.extras?.career)
          .filter((value): value is Career => value !== undefined),
      );
      const options = careerPool.filter((career) => !taken.has(career));
      open({
        kind: "career",
        seat: player.seat,
        options: options.length > 0 ? options : [...careerPool],
      });
      return;
    }
    if (player.onIsland)
      open({
        kind: "island",
        seat: player.seat,
        fee:
          careerOf(state, player.seat) === "lawyer"
            ? 0
            : rules(state).islandReleaseFee,
      });
    else if (player.travelPending)
      open({
        kind: "travel",
        seat: player.seat,
        fee:
          careerOf(state, player.seat) === "logistics"
            ? percentOf(ECONOMY.worldTourFee, C.logisticsTourDiscountPercent)
            : ECONOMY.worldTourFee,
        targets: travelTargets(player),
      });
    else open({ kind: "roll", seat: player.seat });
  };
  const endTurn = () => {
    if (checkWins()) return;
    if (
      state.extraRoll &&
      !state.turnEnded &&
      !getPlayer(state, state.activeSeat).bankrupt
    ) {
      secrets({ extraRoll: false });
      emit({ type: "TurnPhaseChanged", phase: "roll" });
      startDecision();
      return;
    }
    let remaining = state.roundSeatsRemaining.filter(
      (seat) => seat !== state.activeSeat && !getPlayer(state, seat).bankrupt,
    );
    const completedRound = remaining.length === 0;
    if (
      completedRound &&
      state.config.timeLimitMinutes !== null &&
      state.round >= state.config.roundLimit
    ) {
      const standings = rankStandings(state);
      emit({
        type: "GameOver",
        winner: standings[0].seat,
        kind: "round-limit",
        standings,
      });
      return;
    }
    if (completedRound) {
      remaining = [...state.turnOrder];
      roundEvents(state.round + 1);
    }
    const index = state.startingTurnOrder.indexOf(state.activeSeat);
    const clockwise = [
      ...state.startingTurnOrder.slice(index + 1),
      ...state.startingTurnOrder.slice(0, index + 1),
    ];
    const activeSeat = clockwise.find((seat) => remaining.includes(seat));
    if (activeSeat === undefined)
      throw new Error("No next player in an active game");
    emit({
      type: "TurnAdvanced",
      activeSeat,
      round: state.round + Number(completedRound),
      roundSeatsRemaining: remaining,
    });
    secrets({ extraRoll: false, turnEnded: false });
    for (const property of state.properties)
      if (property.fever && property.owner === activeSeat)
        emit({ type: "RentFever", tile: property.tile, active: false });
    startDecision();
  };
  /** The fund pays the poorest player; every tenth round a highway takes a city. */
  const roundEvents = (round: number) => {
    const fund = economyOf(state).fund;
    if (ruleOn(state, "communityFund") && fund > 0) {
      const poorest = [...state.turnOrder].sort(
        (a, b) =>
          getPlayer(state, a).cash - getPlayer(state, b).cash ||
          state.turnOrder.indexOf(a) - state.turnOrder.indexOf(b),
      )[0];
      if (poorest !== undefined) {
        emit({
          type: "MoneyTransferred",
          from: null,
          to: poorest,
          amount: fund,
          reason: "CommunityFund",
        });
        emit({
          type: "EconomyChanged",
          economy: { ...economyOf(state), fund: 0 },
        });
        // Community Sponsor passive: +25,000 fame bonus whenever the fund disburses.
        for (const sponsor of seatsWithCareer(state, "philanthropist"))
          emit({
            type: "MoneyTransferred",
            from: null,
            to: sponsor,
            amount: C.philanthropistFameBonus,
            reason: "PhilanthropistBonus",
          });
      }
    }
    if (
      ruleOn(state, "eminentDomain") &&
      round % X.eminentDomainEveryRounds === 0
    ) {
      const owned = state.properties.filter(
        (property) =>
          property.owner !== null &&
          !property.extras?.heritage &&
          !property.extras?.compound &&
          getTile(property.tile, state.config)?.kind === "city",
      );
      if (owned.length === 0) return;
      let index: number;
      if (context.chanceIndex) index = context.chanceIndex(owned.length);
      else {
        const next = nextRandom(state.rngState);
        secrets({ rngState: next.state });
        index = Math.floor(next.value * owned.length);
      }
      const taken = owned[index];
      if (!taken || taken.owner === null) return;
      const land = landPrice(state, taken.tile);
      let amount =
        percentOf(land, X.eminentLandPercent) +
        Math.max(0, propertyInvestedValue(state, taken.tile) - land);
      const ownerCareer = careerOf(state, taken.owner);
      if (ownerCareer === "inspector") amount = percentOf(amount, 120);
      else if (ownerCareer === "appraiser") amount = percentOf(amount, 115);
      clearHost([taken.tile]);
      emit({
        type: "PropertySold",
        seat: taken.owner,
        tile: taken.tile,
        amount,
      });
    }
  };
  const move = (seat: Seat, steps: number, salaryOverride?: number) => {
    const player = getPlayer(state, seat);
    const size = boardSizeOf(state.config);
    const absolute = player.position + steps;
    const crossings = steps > 0 ? Math.floor(absolute / size) : 0;
    const position = ((absolute % size) + size) % size;
    emit({
      type: "PlayerMoved",
      seat,
      from: player.position,
      position,
      steps,
      laps: player.laps + crossings,
    });
    if (crossings > 0) {
      let amount: number;
      if (salaryOverride !== undefined) {
        amount = salaryOverride * crossings;
      } else {
        // A clockwise landing exactly on Start pays its crossing at the bonus
        // rate; any earlier crossing on the same move stays at the flat salary.
        const landed =
          position === 0 && (state.config.startLandingBonus ?? false);
        amount =
          state.config.startSalary * (crossings - (landed ? 1 : 0)) +
          (landed ? startLandingSalary(state.config.startSalary) : 0) +
          inflationSteps(state) * X.inflationSalary * crossings;
      }
      if (amount > 0) {
        emit({
          type: "SalaryPaid",
          seat,
          amount,
          cash: player.cash + amount,
        });
      }
      if (ruleOn(state, "choiHui") && !protectedNow(state, seat)) {
        contributeHui(seat, crossings);
        if (getPlayer(state, seat).bankrupt) return;
      }
      const loan = getPlayer(state, seat).loan;
      if (loan) {
        emit({ type: "LoanChanged", seat, amount: 0 });
        payment(seat, null, loan, "CtpBailout");
      }
      serviceBuildLoan(seat, crossings);
      taxVacantLand(seat, crossings);
      serviceFinance(seat, crossings);
    }
    // Malls charge everyone walking past them (rule 11).
    if (ruleOn(state, "mall") && steps > 1)
      for (let step = 1; step < steps; step++) {
        const tile = (player.position + step) % size;
        const property = getProperty(state, tile);
        if (
          property?.extras?.mall &&
          property.owner !== null &&
          property.owner !== seat
        )
          payment(seat, property.owner, X.mallPassFee, "MallFee");
      }
    // Transit tolls: 2+ beaches under tolls rule, or 1+ beach for Logistics Tycoon.
    if ((ruleOn(state, "tolls") || ruleOn(state, "careers")) && steps > 1)
      for (let step = 1; step < steps; step++) {
        const tile = (player.position + step) % size;
        const owner = propertyOwner(state, tile);
        if (
          owner !== null &&
          owner !== seat &&
          getTile(tile, state.config)?.kind === "resort" &&
          ((ruleOn(state, "tolls") &&
            resortCount(state, owner) >= X.tollResorts) ||
            careerOf(state, owner) === "logistics")
        )
          payment(seat, owner, X.toll, "Toll");
      }
  };
  const setExtras = (seat: Seat, changes: PlayerExtras) =>
    emit({
      type: "PlayerExtrasChanged",
      seat,
      extras: { ...getPlayer(state, seat).extras, ...changes },
    });
  /** Bonds, deposits, cover premiums and protection run on passes of Start. */
  const serviceFinance = (seat: Seat, crossings: number) => {
    const player = getPlayer(state, seat);
    const extras = player.extras ?? {};
    const bank = (amount: number, reason: string) =>
      emit({ type: "MoneyTransferred", from: null, to: seat, amount, reason });
    if (ruleOn(state, "bonds") && extras.bonds) {
      const bondPay = (extras.bonds / X.bond) * X.bondInterest * crossings;
      bank(
        careerOf(state, seat) === "ai_founder"
          ? percentOf(bondPay, C.aiBondBonusPercent)
          : bondPay,
        "BondInterest",
      );
    }
    if (extras.deposit && player.laps >= extras.deposit.maturesLap) {
      const rate =
        X.depositInterestPercent +
        (careerOf(state, seat) === "accountant"
          ? C.accountantDepositBonusPercent
          : 0);
      bank(percentOf(extras.deposit.amount, 100 + rate), "Deposit");
      setExtras(seat, { deposit: undefined });
    }
    for (const cover of ["disasterCover", "defaultCover"] as const)
      if (getPlayer(state, seat).extras?.[cover]) {
        const premium = X.coverPremium * crossings;
        if (getPlayer(state, seat).cash >= premium)
          payment(seat, null, premium, "Insurance");
        else setExtras(seat, { [cover]: undefined });
      }
    const debt = getPlayer(state, seat).extras?.p2pLoan;
    if (debt && player.laps >= debt.dueLap) {
      setExtras(seat, { p2pLoan: undefined });
      if (getPlayer(state, seat).cash >= debt.owed)
        payment(seat, debt.lender, debt.owed, "P2PLoan");
      else if (
        propertyOwner(state, debt.tile) === seat &&
        !getPlayer(state, debt.lender).bankrupt
      ) {
        // Default: the collateral passes straight to the lender.
        clearHost([debt.tile]);
        emit({ type: "PropertyGiven", seat, to: debt.lender, tile: debt.tile });
        prepend({ kind: "wins" });
      }
    }
    const hotLoan = getPlayer(state, seat).extras?.hotLoan;
    if (hotLoan && player.laps >= hotLoan.dueLap) {
      setExtras(seat, { hotLoan: undefined });
      if (getPlayer(state, seat).cash < hotLoan.owed) {
        const curTier = creditOf(getPlayer(state, seat)).tier;
        const dropped = curTier === "S" ? "A" : curTier === "A" ? "B" : "C";
        emit({ type: "CreditChanged", seat, tier: dropped, onTime: 0 });
      }
      payment(seat, null, hotLoan.owed, "HotLoan");
    }
    const until = getPlayer(state, seat).extras?.protectedUntilLap;
    if (until !== undefined && player.laps >= until) {
      setExtras(seat, { protectedUntilLap: undefined });
      insolvency(seat, null);
    }
  };
  /** Disaster cover (rule 18) or Insurer career/contract refunds lost building value. */
  const coverQuake = (tile: number, from: BuildLevel, to: BuildLevel) => {
    const owner = propertyOwner(state, tile);
    if (owner === null) return;
    const ownerPlayer = getPlayer(state, owner);
    const hasRuleCover =
      ruleOn(state, "insurance") && Boolean(ownerPlayer.extras?.disasterCover);
    const insured = ownerPlayer.extras?.insuredBy;
    const hasCareerContract =
      insured !== undefined && state.round < insured.untilRound;
    const isInsurer = careerOf(state, owner) === "insurer";
    if (!hasRuleCover && !hasCareerContract && !isInsurer) return;
    const rule = economyRule(state.config);
    const lost =
      getTileInvestedValue(tile, from, rule, state.config) -
      getTileInvestedValue(tile, to, rule, state.config);
    const refundPct =
      hasRuleCover || hasCareerContract
        ? X.disasterCoverPercent
        : C.insurerDamagePercent;
    const refund = Math.floor((lost * refundPct) / 100);
    if (refund > 0)
      emit({
        type: "MoneyTransferred",
        from: null,
        to: owner,
        amount: refund,
        reason: "Insurance",
      });
  };
  /** Vacant land tax: empty cities count laps and pay once past the limit. */
  const taxVacantLand = (seat: Seat, crossings: number) => {
    if (!ruleOn(state, "vacantTax")) return;
    const career = careerOf(state, seat);
    for (const property of state.properties) {
      if (
        property.owner !== seat ||
        getTile(property.tile, state.config)?.kind !== "city"
      )
        continue;
      const laps =
        property.level === 0
          ? (property.extras?.vacantLaps ?? 0) + crossings
          : 0;
      if (laps !== (property.extras?.vacantLaps ?? 0))
        emit({
          type: "PropertyExtrasChanged",
          tile: property.tile,
          extras: { ...property.extras, vacantLaps: laps },
        });
      if (laps > X.vacantLapsAllowed) {
        let tax: number = X.vacantTax;
        if (career === "broker") tax *= C.brokerVacantTaxMultiplier;
        else if (career === "accountant")
          tax = percentOf(tax, C.accountantTaxPercent);
        payment(seat, null, tax, "VacantTax");
      }
    }
  };
  /** Economic cycles and maintenance both read each move roll. */
  const afterMoveRoll = (seat: Seat, dice: readonly [number, number]) => {
    if (ruleOn(state, "cycles")) {
      const economy = economyOf(state);
      const doubles = dice[0] === dice[1] ? economy.doubles + 1 : 0;
      if (doubles >= X.doublesToTurnCycle) {
        const phase =
          economy.phase === "stable"
            ? "boom"
            : economy.phase === "boom"
              ? "recession"
              : "stable";
        emit({
          type: "EconomyChanged",
          economy: { ...economy, phase, doubles: 0 },
        });
        if (phase === "recession") {
          if (ruleOn(state, "bubbles")) burstBubbles();
          // AI Founder weakness: black-swan recession incurs 30,000 server upkeep.
          for (const founder of seatsWithCareer(state, "ai_founder"))
            payment(founder, null, C.aiBlackSwanServerFee, "ServerUpkeep");
        }
      } else if (doubles !== economy.doubles)
        emit({ type: "EconomyChanged", economy: { ...economy, doubles } });
    }
    if (ruleOn(state, "maintenance")) {
      const player = getPlayer(state, seat);
      const career = careerOf(state, seat);
      const odd = (dice[0] + dice[1]) % 2 === 1;
      let streak = odd ? (player.extras?.oddStreak ?? 0) + 1 : 0;
      if (streak >= X.oddRollsForMaintenance) {
        streak = 0;
        const perHouse =
          X.maintenancePerHouse +
          (career === "architect" ? C.architectExtraUpkeepPerHouse : 0);
        const perHotel =
          X.maintenancePerHotel +
          (career === "architect" ? C.architectExtraUpkeepPerHouse : 0);
        let cost =
          career === "inspector" || career === "green_energy"
            ? 0
            : buildingCount(state, seat, perHouse, perHotel);
        if (career === "ai_founder" || career === "insurer")
          cost = percentOf(cost, C.aiMaintenancePercent);
        else if (career === "contractor")
          cost = percentOf(cost, C.contractorPenaltyPercent);
        if (cost > 0 && player.cash >= cost)
          payment(seat, null, cost, "Maintenance");
        else if (cost > 0) {
          // Unpaid upkeep: the highest building loses a level.
          const worn = state.properties
            .filter((property) => property.owner === seat && property.level > 0)
            .sort((a, b) => b.level - a.level || a.tile - b.tile)[0];
          if (worn)
            emit({
              type: "PropertyDowngraded",
              tile: worn.tile,
              level: (worn.level - 1) as BuildLevel,
            });
        }
      }
      if (streak !== (player.extras?.oddStreak ?? 0))
        emit({
          type: "PlayerExtrasChanged",
          seat,
          extras: { ...player.extras, oddStreak: streak },
        });
    }
    if (ruleOn(state, "homestay")) {
      const sum = dice[0] + dice[1];
      for (const prop of state.properties) {
        if (prop.owner === null || !prop.extras?.homestay) continue;
        const oc = careerOf(state, prop.owner);
        const triggers =
          sum === 7 || sum === 11 || (sum === 9 && oc === "ai_founder");
        if (!triggers) continue;
        const pay =
          (oc === "kol" ? P.homestayKolPayout : P.homestayPayout) +
          (oc === "fnb_owner" ? P.homestayFnbBonus : 0);
        emit({
          type: "MoneyTransferred",
          from: null,
          to: prop.owner,
          amount: pay,
          reason: "Homestay",
        });
      }
    }
  };
  /** A recession bursts every country with three or more Hotels. */
  const burstBubbles = () => {
    const hotels = new Map<string, number[]>();
    for (const property of state.properties) {
      const tile = getTile(property.tile, state.config);
      if (!tile || !isCityTile(tile)) continue;
      const list = hotels.get(tile.country) ?? [];
      if (property.level >= 4) list.push(property.tile);
      hotels.set(tile.country, list);
    }
    for (const [country, list] of hotels) {
      if (list.length < X.bubbleHotels) continue;
      for (const city of getCountryCityTiles(
        country as CountryId,
        state.config,
      )) {
        const property = getProperty(state, city.index);
        if (!property) continue;
        emit({
          type: "PropertyExtrasChanged",
          tile: city.index,
          extras: {
            ...property.extras,
            burstUntilRound: state.round + X.bubbleRounds,
          },
        });
      }
    }
  };
  /** Each on-time repayment raises the borrower's credit record. */
  const promoteCredit = (seat: Seat) => {
    const onTime = creditOf(getPlayer(state, seat)).onTime + 1;
    emit({
      type: "CreditChanged",
      seat,
      tier:
        onTime >= LOAN_RULES.onTimeForS
          ? "S"
          : onTime >= LOAN_RULES.onTimeForA
            ? "A"
            : "B",
      onTime,
    });
  };
  /** Each pass of Start adds interest; a due loan is repaid or must be decided. */
  const serviceBuildLoan = (seat: Seat, crossings: number) => {
    if (getPlayer(state, seat).bankrupt || protectedNow(state, seat)) return;
    // A foreclosed property is released once its debt can be paid.
    for (const property of state.properties) {
      const debt = property.foreclosedDebt;
      if (property.owner !== seat || !debt) continue;
      if (getPlayer(state, seat).cash < debt) continue;
      payment(seat, null, debt, "Foreclosure");
      emit({ type: "ForeclosureChanged", tile: property.tile, debt: null });
    }
    const loan = getPlayer(state, seat).buildLoan;
    if (!loan) return;
    // Contractor passive: first Start crossing on a construction loan is interest-free.
    const freeFirst = Boolean(getPlayer(state, seat).extras?.loanFirstLapFree);
    if (freeFirst) setExtras(seat, { loanFirstLapFree: undefined });
    const billedCrossings = freeFirst ? Math.max(0, crossings - 1) : crossings;
    const owed =
      loan.owed +
      Math.ceil((loan.principal * loan.rate) / 100) * billedCrossings;
    emit({ type: "BuildLoanChanged", seat, loan: { ...loan, owed } });
    const player = getPlayer(state, seat);
    if (player.laps < loan.dueLap) return;
    if (
      player.cash < owed &&
      player.extras?.defaultCover &&
      ruleOn(state, "insurance")
    ) {
      // Default cover: two more laps without new interest.
      emit({
        type: "BuildLoanChanged",
        seat,
        loan: {
          ...loan,
          owed: loan.owed,
          dueLap: player.laps + X.defaultCoverLaps,
        },
      });
      return;
    }
    if (player.cash >= owed) {
      payment(
        seat,
        null,
        owed,
        loan.tile === null ? "BankLoan" : "ConstructionLoan",
      );
      emit({ type: "BuildLoanChanged", seat, loan: null });
      promoteCredit(seat);
    } else
      open({
        kind: "loan-due",
        seat,
        tile: loan.tile,
        owed,
        interest: owed - loan.principal,
      });
  };
  const setHui = (hui: HuiState) =>
    emit({ type: "EconomyChanged", economy: { ...economyOf(state), hui } });

  // A shortfall triggers compulsory sales at the ordinary bank refund. Only
  // money actually collected reaches the circle, even on bankruptcy.
  const contributeHui = (seat: Seat, crossings: number) => {
    const hui = huiOf(state);
    const due =
      crossings *
      (hui.collected.includes(seat) ? X.huiAfterCollection : X.huiContribution);
    const player = getPlayer(state, seat);
    if (player.bankrupt) return;
    if (player.cash < due) {
      const lots = [...player.properties].sort(
        (a, b) => propertyRefund(state, a) - propertyRefund(state, b) || a - b,
      );
      for (const tile of lots) {
        if (getPlayer(state, seat).cash >= due) break;
        const amount = propertyRefund(state, tile);
        clearHost([tile]);
        emit({ type: "PropertySold", seat, tile, amount });
      }
    }
    const paid = Math.min(due, Math.max(0, getPlayer(state, seat).cash));
    if (paid > 0) {
      emit({
        type: "MoneyTransferred",
        from: seat,
        to: null,
        amount: paid,
        reason: "HuiContribution",
      });
      setHui({
        ...hui,
        pot: hui.pot + paid,
        paid: hui.paid.includes(seat) ? hui.paid : [...hui.paid, seat],
      });
      // Hui Master passive: 5,000 commission from Bank on every Hui contribution.
      for (const master of seatsWithCareer(state, "hui_master"))
        emit({
          type: "MoneyTransferred",
          from: null,
          to: master,
          amount: C.huiCommission,
          reason: "HuiCommission",
        });
    }
    if (paid < due) bankrupt(seat, null);
  };
  const awardHui = (seat: Seat, interest: number, last: boolean) => {
    const hui = huiOf(state);
    emit({
      type: "MoneyTransferred",
      from: null,
      to: seat,
      amount: hui.pot + (last ? hui.interest : 0),
      reason: last ? "HuiFinal" : "HuiPayout",
    });
    if (interest > 0)
      emit({
        type: "MoneyTransferred",
        from: seat,
        to: null,
        amount: interest,
        reason: "HuiInterest",
      });
    setHui({
      pot: 0,
      paid: [],
      interest: last ? 0 : hui.interest + interest,
      collected: last ? [] : [...hui.collected, seat],
    });
  };
  // Wait for outstanding debts before interrupting the queue. The original
  // landing and extra roll stay queued while other seats bid.
  const openHui = () => {
    const hui = huiOf(state);
    if (
      !hui.pot ||
      !state.turnOrder.length ||
      !state.turnOrder.every((seat) => hui.paid.includes(seat))
    )
      return false;
    const bidders = state.turnOrder.filter(
      (seat) => !hui.collected.includes(seat),
    );
    if (bidders.length === 1 || state.turnOrder.length === 1) {
      awardHui(bidders[0] ?? state.turnOrder[0], 0, true);
      return false;
    }
    if (bidders.length === 0) {
      // All unserved members went bankrupt. Roll the reserve into a fresh
      // circle so no previous winner gets a second payout by seat order.
      setHui({
        ...hui,
        pot: hui.pot + hui.interest,
        interest: 0,
        collected: [],
      });
      bidders.push(...state.turnOrder);
    }
    open({ kind: "hui", seat: bidders[0], bidders, leader: null, interest: 0 });
    return true;
  };
  const continueHui = (pending: HuiBid, bid: boolean) => {
    const leader = bid ? pending.seat : pending.leader;
    const interest = bid ? nextHuiBid(pending) : pending.interest;
    const bidders = pending.bidders.slice(1);
    if (bid) bidders.push(pending.seat);
    if (leader !== null && (bidders.length === 1 || interest >= X.huiMaxBid)) {
      awardHui(leader, interest, false);
      if (
        state.status === "active" &&
        state.pending === null &&
        state.phase === "roll" &&
        state.resolutionQueue.length === 0
      )
        startDecision();
    } else if (bidders.length === 0) {
      // All passed. Keep the entire pot for the next collection period.
      setHui({ ...huiOf(state), paid: [] });
      if (
        state.status === "active" &&
        state.pending === null &&
        state.phase === "roll" &&
        state.resolutionQueue.length === 0
      )
        startDecision();
    } else open({ kind: "hui", seat: bidders[0], bidders, leader, interest });
  };
  /** Opens an auction for the first bidder, or reports that nobody can bid. */
  const startAuction = (
    tile: number,
    seller: Seat | null,
    owner: Seat | null,
    discountPercent = 100,
  ) => {
    const price = auctionStart(state, tile, discountPercent);
    const order = state.turnOrder;
    const from =
      owner !== null
        ? order.indexOf(owner)
        : order.indexOf(state.activeSeat) - 1;
    const bidders = [
      ...order.slice(Math.max(0, from + 1)),
      ...order.slice(0, Math.max(0, from + 1)),
    ].filter((seat) => seat !== owner && getPlayer(state, seat).cash >= price);
    if (bidders.length === 0) return false;
    // Foreclosure auction synergy: Broker gets first bid priority.
    if (
      seller === null &&
      owner !== null &&
      ruleOn(state, "foreclosureAuction")
    ) {
      const brokerIdx = bidders.findIndex(
        (s) => careerOf(state, s) === "broker",
      );
      if (brokerIdx > 0) {
        const [bro] = bidders.splice(brokerIdx, 1);
        bidders.unshift(bro);
      }
    }
    open({
      kind: "auction",
      seat: bidders[0],
      tile,
      price,
      leader: null,
      bidders,
      seller,
    });
    return true;
  };
  /** Moves an auction on to its next bidder, or settles it. */
  const continueAuction = (
    pending: Extract<PendingDecision, { kind: "auction" }>,
    current: Seat,
  ) => {
    const others = pending.bidders.filter((seat) => seat !== pending.leader);
    if (others.length === 0) {
      settleAuction(pending);
      return;
    }
    const at = pending.bidders.indexOf(current);
    const rotation = [
      ...pending.bidders.slice(at + 1),
      ...pending.bidders.slice(0, Math.max(0, at + 1)),
    ];
    const next = rotation.find((seat) => seat !== pending.leader) ?? others[0];
    open({ ...pending, seat: next });
  };
  const settleAuction = (
    pending: Extract<PendingDecision, { kind: "auction" }>,
  ) => {
    const owner = propertyOwner(state, pending.tile);
    let salePrice = 0;
    if (pending.leader !== null && owner !== null) {
      clearHost([pending.tile]);
      const finalPrice = getPlayer(state, pending.leader).extras
        ?.badDebtDiscount
        ? percentOf(pending.price, C.bankerBadDebtDiscountPercent)
        : pending.price;
      if (getPlayer(state, pending.leader).extras?.badDebtDiscount)
        setExtras(pending.leader, { badDebtDiscount: undefined });
      salePrice = finalPrice;
      emit({
        type: "PropertyGiven",
        seat: owner,
        to: pending.leader,
        tile: pending.tile,
      });
      emit({
        type: "MoneyTransferred",
        from: pending.leader,
        to: pending.seller,
        amount: finalPrice,
        reason: "Auction",
      });
      prepend({ kind: "wins" });
    } else if (pending.leader !== null && owner === null) {
      // Unowned city auctioned by Broker or Auctioneer active skill.
      salePrice = pending.price;
      emit({
        type: "PropertyBought",
        seat: pending.leader,
        tile: pending.tile,
        level: 0,
        amount: pending.price,
      });
      prepend({ kind: "wins" });
    } else if (pending.seller === null && owner !== null) {
      // An unsold foreclosure returns to the bank.
      clearHost([pending.tile]);
      emit({
        type: "PropertySold",
        seat: owner,
        tile: pending.tile,
        amount: 0,
      });
    }
    if (salePrice > 0) {
      // Auctioneer passive: 10% commission (15% on foreclosure auctions).
      const aucPct =
        pending.seller === null && ruleOn(state, "foreclosureAuction")
          ? P.foreclosureAuctioneerPercent
          : C.auctioneerCommissionPercent;
      for (const auc of seatsWithCareer(state, "auctioneer"))
        emit({
          type: "MoneyTransferred",
          from: null,
          to: auc,
          amount: percentOf(salePrice, aucPct),
          reason: "AuctionCommission",
        });
      // Broker passive: 10% brokerage commission when someone else wins an auction.
      for (const bro of seatsWithCareer(state, "broker"))
        if (bro !== pending.leader)
          emit({
            type: "MoneyTransferred",
            from: null,
            to: bro,
            amount: percentOf(salePrice, C.brokerCommissionPercent),
            reason: "BrokerCommission",
          });
    }
    // A debtor short of cash goes back to selling; pre-roll auctions return to roll.
    if (pending.seller !== null) insolvency(pending.seller, null);
    else if (
      state.status === "active" &&
      state.pending === null &&
      state.phase === "roll" &&
      state.resolutionQueue.length === 0
    )
      startDecision();
  };
  /**
   * Default on a bank loan: seize/freeze the pledged property when still owned;
   * otherwise (tier-S unsecured or lost collateral) charge the debt directly.
   */
  const foreclose = (seat: Seat, tile: number | null, owed: number) => {
    const property = tile === null ? undefined : getProperty(state, tile);
    if (tile !== null && property?.owner === seat) {
      if (ruleOn(state, "foreclosureAuction")) {
        // Rule 5: the seized property goes to a public auction at half its value.
        emit({ type: "BuildLoanChanged", seat, loan: null });
        emit({ type: "CreditChanged", seat, tier: "C", onTime: 0 });
        if (!startAuction(tile, null, seat)) {
          clearHost([tile]);
          emit({ type: "PropertySold", seat, tile, amount: 0 });
        }
        return;
      }
      if (property.level > 0)
        emit({ type: "PropertyDowngraded", tile, level: 0 });
      emit({
        type: "ForeclosureChanged",
        tile,
        debt: Math.ceil(
          (owed * (100 + LOAN_RULES.foreclosurePenaltyPercent)) / 100,
        ),
      });
      emit({ type: "BuildLoanChanged", seat, loan: null });
      emit({ type: "CreditChanged", seat, tier: "C", onTime: 0 });
      if (getPlayer(state, seat).cash < 0) insolvency(seat, null);
      return;
    }
    emit({ type: "BuildLoanChanged", seat, loan: null });
    emit({ type: "CreditChanged", seat, tier: "C", onTime: 0 });
    payment(seat, null, owed, "BankLoan");
  };
  /** A jump that neither walks the board nor counts a lap. */
  const teleport = (seat: Seat, target: number) => {
    const player = getPlayer(state, seat);
    emit({
      type: "PlayerMoved",
      seat,
      from: player.position,
      position: target,
      laps: player.laps,
    });
  };
  const moveTo = (seat: Seat, target: number, salaryOverride?: number) => {
    move(
      seat,
      clockwiseSteps(
        getPlayer(state, seat).position,
        target,
        boardSizeOf(state.config),
      ),
      salaryOverride,
    );
  };
  const roll = (seat: Seat) => {
    const player = getPlayer(state, seat);
    let dice = context.dice;
    if (!dice) {
      const a = nextRandom(state.rngState);
      const b = nextRandom(a.state);
      secrets({ rngState: b.state });
      dice = [Math.floor(a.value * 6) + 1, Math.floor(b.value * 6) + 1];
    }
    const isDouble = dice[0] === dice[1];
    const isEscapeRoll = player.onIsland;
    // Lawyer passive: +1 die margin when rolling to escape the Island.
    const escaped =
      isEscapeRoll &&
      (isDouble ||
        (careerOf(state, seat) === "lawyer" &&
          Math.abs(dice[0] - dice[1]) <= 1));
    emit({
      type: "DiceRolled",
      seat,
      dice,
      isDouble,
      purpose: isEscapeRoll ? "escape" : "move",
    });
    emit({ type: "TurnPhaseChanged", phase: "resolve" });
    if (isEscapeRoll && !escaped) {
      const islandTurns = player.islandTurns + 1;
      emit({ type: "IslandEscapeFailed", seat, islandTurns });
      if (islandTurns >= rules(state).islandMaxFailedEscapes)
        emit({ type: "LeftIsland", seat, method: "released" });
      secrets({ extraRoll: false, turnEnded: true });
      prepend({ kind: "finish" });
    } else if (
      !isEscapeRoll &&
      isDouble &&
      state.config.tripleDoubleToIsland !== false &&
      state.doublesInTurn >= ECONOMY.doublesToIsland
    ) {
      emit({ type: "SentToIsland", seat, reason: "triple-double" });
      secrets({ extraRoll: false, turnEnded: true });
      prepend({ kind: "finish" });
    } else {
      if (isEscapeRoll) emit({ type: "LeftIsland", seat, method: "doubles" });
      secrets({
        extraRoll:
          !isEscapeRoll && isDouble && state.config.extraRollOnDouble !== false,
        turnEnded: false,
      });
      afterMoveRoll(seat, dice);
      // Logistics active skill: signed +/-1..2 adjustment to move total.
      const adjust = getPlayer(state, seat).extras?.diceAdjust;
      if (adjust !== undefined) setExtras(seat, { diceAdjust: undefined });
      const steps = Math.max(1, dice[0] + dice[1] + (adjust ?? 0));
      move(seat, steps);
      prepend({ kind: "landing", seat }, { kind: "finish" });
    }
  };
  /** Own cities below the Landmark: hosts and Contractor targets. */
  const eligibleOwnCities = (seat: Seat) =>
    state.properties.filter(
      (property) =>
        property.owner === seat &&
        getTile(property.tile, state.config)?.kind === "city" &&
        property.level < 5,
    );
  /** Own cities a free level can still raise: Contractor and Patron. */
  const upgradeTargets = (seat: Seat) => {
    const cap =
      getPlayer(state, seat).laps > 0 || state.config.hotelsDirectly === true
        ? 4
        : rules(state).firstLapHouseCap;
    return eligibleOwnCities(seat)
      .filter((property) => property.level < cap)
      .map((property) => property.tile);
  };
  /** A card's own die: live entropy, or the seeded sequence in simulations. */
  const rollDie = () => {
    if (context.chanceIndex) return context.chanceIndex(6) + 1;
    const next = nextRandom(state.rngState);
    secrets({ rngState: next.state });
    return Math.floor(next.value * 6) + 1;
  };
  /** Which pile a card variant draws from and discards to. */
  const fromFortunePile = (variant: ChanceVariant) =>
    usesClassicDualDeck(state.config) &&
    variant === "fortune" &&
    state.fortuneDeck !== undefined;
  /** Takes one card out of a pile, refilling it from its discard when empty. */
  const takeCard = (variant: ChanceVariant): ChanceCard | undefined => {
    const fromFortune = fromFortunePile(variant);
    let currentDeck = fromFortune ? (state.fortuneDeck ?? []) : state.deck;
    let currentDiscard = fromFortune
      ? (state.fortuneDiscard ?? [])
      : state.discard;
    const writePiles = (
      nextDeck: readonly ChanceCard[],
      nextDiscard: readonly ChanceCard[],
    ) => {
      if (fromFortune)
        secrets({ fortuneDeck: nextDeck, fortuneDiscard: nextDiscard });
      else secrets({ deck: nextDeck, discard: nextDiscard });
    };
    if (currentDeck.length === 0) {
      if (context.chanceIndex) {
        currentDeck = currentDiscard;
        currentDiscard = [];
        writePiles(currentDeck, currentDiscard);
      } else {
        const reshuffled = shuffle(currentDiscard, state.rngState);
        currentDeck = reshuffled.items;
        currentDiscard = [];
        secrets({ rngState: reshuffled.state });
        writePiles(currentDeck, currentDiscard);
      }
    }
    if (currentDeck.length === 0) return undefined;
    // Selecting anew makes even a saved seeded deck unpredictable in live play.
    const index = context.chanceIndex?.(currentDeck.length) ?? 0;
    const card = currentDeck[index];
    if (!card) return undefined;
    writePiles(
      [...currentDeck.slice(0, index), ...currentDeck.slice(index + 1)],
      currentDiscard,
    );
    return card;
  };
  const discardCard = (card: ChanceCard, variant: ChanceVariant) => {
    if (fromFortunePile(variant))
      secrets({ fortuneDiscard: [...(state.fortuneDiscard ?? []), card] });
    else secrets({ discard: [...state.discard, card] });
  };
  type CardTools = {
    readonly relocate: (target: number, salaryOverride?: number) => void;
    readonly nextClockwiseResort: () => number;
    readonly repairCost: (perHouse: number, perHotel: number) => number;
    readonly grantCash: (amount: number) => void;
    readonly payBank: (amount: number) => void;
  };
  const others = (seat: Seat) =>
    state.turnOrder.filter((other) => other !== seat);
  const isCityAt = (tile: number) =>
    getTile(tile, state.config)?.kind === "city";
  /** Cờ Tỷ Phú cards drawn from either deck; targets open a decision. */
  const ctpDrawn = (
    seat: Seat,
    card: CtpCard,
    roll: number | undefined,
    tools: CardTools,
  ) => {
    const { relocate, nextClockwiseResort, repairCost, grantCash, payBank } =
      tools;
    const player = getPlayer(state, seat);
    const pay = (from: Seat, to: Seat | null, amount: number) =>
      ({ kind: "payment", from, to, amount, reason: card }) as const;
    const gain = (amount: number) => {
      if (amount > 0) grantCash(amount);
    };
    const opponentCities = (test: (property: PropertyState) => boolean) =>
      state.properties
        .filter(
          (property) =>
            property.owner !== null &&
            property.owner !== seat &&
            isCityAt(property.tile) &&
            test(property),
        )
        .map((property) => property.tile);
    const target = (targets: readonly number[], sourceTile?: number) => {
      if (targets.length)
        open({
          kind: "card-target",
          seat,
          card: card as Extract<
            PendingDecision,
            { kind: "card-target" }
          >["card"],
          targets,
          ...(sourceTile === undefined ? {} : { sourceTile }),
        });
    };
    const free = (other: Seat) => !getPlayer(state, other).onIsland;
    switch (card) {
      case "CtpLandFever":
        target(
          state.properties
            .filter((property) => property.owner === seat)
            .map((property) => property.tile),
        );
        break;
      case "CtpPositionSwap":
      case "CtpAllyRelief": {
        const targets = others(seat).filter(free);
        if (targets.length) open({ kind: "card-player", seat, card, targets });
        break;
      }
      case "CtpQuake":
        target(opponentCities((property) => property.level < 5));
        break;
      case "CtpBlackFriday": {
        const size = boardSizeOf(state.config);
        const ahead = state.properties
          .filter((property) => property.owner === null)
          .map((property) => property.tile)
          .filter((tile) => tile !== player.position)
          .sort(
            (a, b) =>
              clockwiseSteps(player.position, a, size) -
              clockwiseSteps(player.position, b, size),
          )[0];
        if (ahead !== undefined) {
          discount = { seat, tile: ahead };
          relocate(ahead);
        }
        break;
      }
      case "CtpZoning":
        target(opponentCities((property) => !powerCutActive(state, property)));
        break;
      case "CtpFireSale":
        target(
          opponentCities(
            (property) =>
              property.level === 0 &&
              landPrice(state, property.tile) <= player.cash,
          ),
        );
        break;
      case "CtpGamble":
        if ((roll ?? 0) % 2 === 0) gain(CTP_AMOUNTS.gambleWin);
        else payBank(CTP_AMOUNTS.gambleLoss);
        break;
      case "CtpVisitIsland": {
        teleport(seat, getIslandTileIndex(state.config));
        const jailed = others(seat).filter(
          (other) => getPlayer(state, other).onIsland,
        );
        if (jailed.length)
          prepend(
            ...jailed.map((other) =>
              pay(other, seat, CTP_AMOUNTS.islandVisitFromEach),
            ),
          );
        else gain(CTP_AMOUNTS.islandVisitFromBank);
        break;
      }
      case "CtpExpress": {
        const resort = nextClockwiseResort();
        if (getProperty(state, resort)?.owner === null) {
          relocate(resort);
          break;
        }
        secrets({ extraRoll: false });
        moveTo(seat, resort);
        move(seat, CTP_AMOUNTS.expressSteps);
        prepend({ kind: "landing", seat });
        break;
      }
      case "CtpShakeUp": {
        // Everyone passes their cheapest bare city to the next player.
        const order = state.turnOrder;
        if (order.length < 2) break;
        const gifts = order.flatMap((giver, index) => {
          const tile = state.properties
            .filter(
              (property) =>
                property.owner === giver &&
                isCityAt(property.tile) &&
                property.level === 0,
            )
            .map((property) => property.tile)
            .sort(
              (a, b) => landPrice(state, a) - landPrice(state, b) || a - b,
            )[0];
          return tile === undefined
            ? []
            : [{ giver, to: order[(index + 1) % order.length], tile }];
        });
        for (const gift of gifts) {
          clearHost([gift.tile]);
          emit({
            type: "PropertyGiven",
            seat: gift.giver,
            to: gift.to,
            tile: gift.tile,
          });
        }
        if (gifts.length) prepend({ kind: "wins" });
        break;
      }
      case "CtpViral": {
        const amount = repairCost(1, 1) * CTP_AMOUNTS.viralPerBuilding;
        if (amount > 0)
          prepend(...others(seat).map((other) => pay(other, seat, amount)));
        break;
      }
      case "CtpAssetSwap": {
        const own = state.properties
          .filter(
            (property) =>
              property.owner === seat &&
              isCityAt(property.tile) &&
              property.level === 0,
          )
          .map((property) => property.tile)
          .sort(
            (a, b) => landPrice(state, a) - landPrice(state, b) || a - b,
          )[0];
        if (own !== undefined)
          target(
            opponentCities((property) => property.level === 0),
            own,
          );
        break;
      }
      case "CtpRichSteal": {
        const rich = cashRankedOpponent(state, seat, true);
        if (rich === undefined) break;
        teleport(seat, getPlayer(state, rich).position);
        const amount = Math.floor(
          (Math.max(0, getPlayer(state, rich).cash) *
            CTP_AMOUNTS.richStealPercent) /
            100,
        );
        if (amount > 0) prepend(pay(rich, seat, amount));
        break;
      }
      case "CtpWorldTicket":
        target(
          getBoard(state.config)
            .filter((tile) =>
              ["start", "island", "championship", "world-tour"].includes(
                tile.kind,
              ),
            )
            .map((tile) => tile.index),
        );
        break;
      case "CtpMonopolyContract":
        target(
          state.properties
            .filter(
              (property) => property.owner === seat && isCityAt(property.tile),
            )
            .map((property) => property.tile),
        );
        break;
      case "CtpStormRide":
        secrets({ extraRoll: false });
        move(seat, (roll ?? 0) * CTP_AMOUNTS.stormMultiplier, 0);
        prepend({ kind: "landing", seat });
        break;
      case "CtpGetaway": {
        const size = boardSizeOf(state.config);
        secrets({ extraRoll: false });
        teleport(seat, (player.position + size / 2) % size);
        prepend({ kind: "landing", seat });
        break;
      }
      case "CtpGoldenChance": {
        const cards = [takeCard("chance"), takeCard("chance")].filter(
          (drawn): drawn is ChanceCard => drawn !== undefined,
        );
        if (cards.length) open({ kind: "card-choice", seat, cards });
        break;
      }
      case "CtpMaterialStorm":
      case "CtpForcedHouseSale":
        target(
          opponentCities(
            (property) => property.level > 0 && property.level < 5,
          ),
        );
        break;
      case "CtpJackpot": {
        gain(CTP_AMOUNTS.jackpot);
        const poorest = cashRankedOpponent(state, seat, false);
        if (poorest !== undefined)
          prepend(pay(seat, poorest, CTP_AMOUNTS.jackpotCharity));
        break;
      }
      case "CtpStartup":
        if ((roll ?? 0) >= CTP_AMOUNTS.startupWinFrom)
          gain(CTP_AMOUNTS.startupReturn);
        payBank(CTP_AMOUNTS.startupStake);
        break;
      case "CtpPropertyTax":
        payBank(repairCost(CTP_AMOUNTS.taxPerHouse, CTP_AMOUNTS.taxPerHotel));
        break;
      case "CtpDisasterFund": {
        // Ties keep turn order, like the other cash rankings.
        const recipient = [...state.turnOrder].sort(
          (a, b) =>
            netWorth(state, a) - netWorth(state, b) ||
            state.turnOrder.indexOf(a) - state.turnOrder.indexOf(b),
        )[0];
        if (recipient !== undefined)
          prepend(
            ...others(recipient).map((other) =>
              pay(other, recipient, CTP_AMOUNTS.disasterDonation),
            ),
          );
        break;
      }
      case "CtpDividend":
        gain(CTP_AMOUNTS.dividend);
        for (const other of others(seat))
          emit({
            type: "MoneyTransferred",
            from: null,
            to: other,
            amount: CTP_AMOUNTS.dividendOthers,
            reason: card,
          });
        break;
      case "CtpTaxRaid":
        payBank(
          Math.ceil(
            (Math.max(0, player.cash) * CTP_AMOUNTS.taxRaidPercent) / 100,
          ),
        );
        break;
      case "CtpSlushFund":
        gain(CTP_AMOUNTS.slushFound);
        payBank(CTP_AMOUNTS.slushTax);
        break;
      case "CtpScandal":
        prepend(
          ...others(seat).map((other) =>
            pay(seat, other, CTP_AMOUNTS.scandalPerPlayer),
          ),
        );
        break;
      case "CtpFarmRescue":
        payBank(CTP_AMOUNTS.farmRescue);
        if (!player.freeRent)
          emit({ type: "FreeRentChanged", seat, active: true });
        break;
      case "CtpStartupPartner": {
        gain(CTP_AMOUNTS.partnerGrant);
        const order = state.turnOrder;
        const right =
          order[(order.indexOf(seat) - 1 + order.length) % order.length];
        if (right !== undefined && right !== seat)
          emit({
            type: "MoneyTransferred",
            from: null,
            to: right,
            amount: CTP_AMOUNTS.partnerGrant,
            reason: card,
          });
        break;
      }
      case "CtpWedding":
        prepend(
          ...others(seat).map((other) =>
            pay(other, seat, CTP_AMOUNTS.weddingGift),
          ),
        );
        payBank(CTP_AMOUNTS.weddingFee);
        break;
      case "CtpCommunity": {
        const mine = netWorth(state, seat);
        prepend(
          ...others(seat)
            .filter((other) => netWorth(state, other) > mine)
            .map((other) => pay(other, seat, CTP_AMOUNTS.communityFromRicher)),
        );
        break;
      }
      case "CtpCrisis":
        prepend(
          ...state.turnOrder.map((payer) =>
            pay(payer, null, CTP_AMOUNTS.crisisLevy),
          ),
        );
        break;
      case "CtpLottery":
        gain(CTP_AMOUNTS.lottery);
        secrets({ extraRoll: true });
        break;
      case "CtpInheritance":
        gain(CTP_AMOUNTS.inheritance);
        prepend(
          ...others(seat)
            .filter((other) => getPlayer(state, other).onIsland)
            .map((other) => pay(seat, other, CTP_AMOUNTS.inheritanceLegalFee)),
        );
        break;
      case "CtpHealthInsurance":
        gain(
          player.onIsland
            ? CTP_AMOUNTS.healthCareOnIsland
            : CTP_AMOUNTS.healthCare,
        );
        break;
      case "CtpRecession":
        if (player.cash > CTP_AMOUNTS.recessionThreshold)
          payBank(CTP_AMOUNTS.recessionLevy);
        else gain(CTP_AMOUNTS.recessionAid);
        break;
      case "CtpCraftFair":
        gain(player.properties.length * CTP_AMOUNTS.craftFairPerProperty);
        break;
      case "CtpEstate": {
        // Inheritance: an empty city of anyone else, or the bank's, at 30%.
        const cash = getPlayer(state, seat).cash;
        target(
          state.properties
            .filter(
              (property) =>
                property.owner !== seat &&
                property.level === 0 &&
                isCityAt(property.tile) &&
                percentOf(
                  landPrice(state, property.tile),
                  X.estateLandPercent,
                ) <= cash,
            )
            .map((property) => property.tile),
        );
        break;
      }
      // Kept cards act later; a second copy in hand does nothing.
      case "CtpInsurance":
      case "CtpAppeal":
      case "CtpBailout":
        break;
      default: {
        const exhaustive: never = card;
        throw new Error(`Unhandled card: ${String(exhaustive)}`);
      }
    }
  };
  /** A chosen target of a Cờ Tỷ Phú card; shields were checked already. */
  const ctpTarget = (
    seat: Seat,
    card: CtpCard,
    property: PropertyState,
    sourceTile: number | undefined,
  ) => {
    const tile = property.tile;
    const owner = property.owner;
    const pay = (from: Seat, to: Seat | null, amount: number) =>
      ({ kind: "payment", from, to, amount, reason: card }) as const;
    switch (card) {
      case "CtpLandFever":
        emit({ type: "RentFever", tile, active: true });
        secrets({ extraRoll: false });
        moveTo(seat, tile);
        prepend({ kind: "landing", seat });
        break;
      case "CtpQuake":
        if (property.level > 0) {
          emit({
            type: "PropertyDowngraded",
            tile,
            level: (property.level - 1) as BuildLevel,
          });
          coverQuake(tile, property.level, (property.level - 1) as BuildLevel);
        } else if (owner !== null)
          prepend(pay(owner, null, CTP_AMOUNTS.quakeFee));
        break;
      case "CtpZoning":
        if (owner !== null)
          emit({
            type: "PowerCut",
            seat,
            tile,
            untilLap:
              getPlayer(state, owner).laps + CHANCE_AMOUNTS.powerCutLaps,
          });
        break;
      case "CtpFireSale":
        if (owner === null) break;
        clearHost([tile]);
        emit({ type: "PropertyGiven", seat: owner, to: seat, tile });
        prepend(pay(seat, owner, landPrice(state, tile)), { kind: "wins" });
        break;
      case "CtpAssetSwap": {
        if (owner === null || sourceTile === undefined) break;
        clearHost([tile, sourceTile]);
        emit({
          type: "PropertiesSwapped",
          seat,
          otherSeat: owner,
          tile: sourceTile,
          otherTile: tile,
        });
        // Whoever receives the dearer land pays the difference.
        const difference =
          landPrice(state, tile) - landPrice(state, sourceTile);
        if (difference > 0) prepend(pay(seat, owner, difference));
        else if (difference < 0) prepend(pay(owner, seat, -difference));
        prepend({ kind: "wins" });
        break;
      }
      case "CtpWorldTicket": {
        // Through Start, paid at the ticket's own rate, then on to the corner.
        const size = boardSizeOf(state.config);
        const position = getPlayer(state, seat).position;
        const steps = clockwiseSteps(position, 0, size) + tile;
        secrets({ extraRoll: false });
        if (position === 0) {
          emit({
            type: "MoneyTransferred",
            from: null,
            to: seat,
            amount: CTP_AMOUNTS.worldTicketSalary,
            reason: card,
          });
          if (tile !== 0) move(seat, tile, 0);
        } else move(seat, steps, CTP_AMOUNTS.worldTicketSalary);
        prepend({ kind: "landing", seat });
        break;
      }
      case "CtpMonopolyContract": {
        const country = getTile(tile, state.config);
        if (!country || !isCityTile(country)) break;
        prepend(
          ...others(seat)
            .filter((other) => {
              const at = getTile(
                getPlayer(state, other).position,
                state.config,
              );
              return (
                at !== undefined &&
                isCityTile(at) &&
                at.country === country.country
              );
            })
            .map((other) => pay(other, seat, CTP_AMOUNTS.contractFee)),
        );
        break;
      }
      case "CtpEstate": {
        const price = percentOf(landPrice(state, tile), X.estateLandPercent);
        if (owner === null)
          emit({ type: "PropertyBought", seat, tile, level: 0, amount: price });
        else {
          clearHost([tile]);
          emit({ type: "PropertyGiven", seat: owner, to: seat, tile });
          prepend(pay(seat, owner, price));
        }
        prepend({ kind: "wins" });
        break;
      }
      case "CtpMaterialStorm":
      case "CtpForcedHouseSale": {
        if (owner === null || property.level === 0) break;
        const level = (property.level - 1) as BuildLevel;
        const rule = economyRule(state.config);
        const refund = Math.floor(
          ((getTileInvestedValue(tile, property.level, rule, state.config) -
            getTileInvestedValue(tile, level, rule, state.config)) *
            CTP_AMOUNTS.houseSaleRefundPercent) /
            100,
        );
        emit({ type: "PropertyDowngraded", tile, level });
        if (refund > 0)
          emit({
            type: "MoneyTransferred",
            from: null,
            to: owner,
            amount: refund,
            reason: card,
          });
        break;
      }
      default:
        break;
    }
  };
  /** A chosen player of a Cờ Tỷ Phú card. */
  const ctpPlayer = (seat: Seat, card: CtpCard, other: Seat) => {
    if (card === "CtpPositionSwap") {
      const mine = getPlayer(state, seat).position;
      teleport(seat, getPlayer(state, other).position);
      teleport(other, mine);
    } else if (card === "CtpAllyRelief") {
      for (const helped of [seat, other]) {
        teleport(helped, 0);
        emit({
          type: "MoneyTransferred",
          from: null,
          to: helped,
          amount: CTP_AMOUNTS.allyRelief,
          reason: card,
        });
      }
    }
  };
  const chance = (seat: Seat, variant: ChanceVariant = "chance") => {
    const card = takeCard(variant);
    if (card) play(seat, card, variant);
  };
  /** Shows a drawn card and resolves it, or keeps it in hand. */
  const play = (seat: Seat, card: ChanceCard, variant: ChanceVariant) => {
    const classicDual = usesClassicDualDeck(state.config);
    const kept =
      isKeepCard(card) && !getPlayer(state, seat).heldCards.includes(card);
    const reworked = chanceRule(state.config) === "reworked";
    // The card shows its die (or two dice), so the roll happens with the draw.
    const roll =
      card === "ChanceNearestUtility" ||
      card === "CtpGamble" ||
      card === "CtpStormRide"
        ? rollDie() + rollDie()
        : card === "Tailwind" ||
            card === "CtpStartup" ||
            (reworked && card === "Detour")
          ? rollDie()
          : undefined;
    emit({
      type: "CardDrawn",
      seat,
      card,
      kept,
      ...(classicDual ? { deckKind: variant } : {}),
      ...(roll === undefined ? {} : { roll }),
    });
    if (kept) return;
    discardCard(card, variant);
    const relocate = (target: number, salaryOverride?: number) => {
      secrets({ extraRoll: false });
      moveTo(seat, target, salaryOverride);
      prepend({ kind: "landing", seat });
    };
    const nextClockwiseResort = () => {
      const board = getBoard(state.config);
      const size = boardSizeOf(state.config);
      const pos = getPlayer(state, seat).position;
      const resorts = board.filter(isResortTile).map((tile) => tile.index);
      if (resorts.length === 0) return pos;
      return resorts.reduce((best, candidate) =>
        clockwiseSteps(pos, candidate, size) < clockwiseSteps(pos, best, size)
          ? candidate
          : best,
      );
    };
    const repairCost = (perHouse: number, perHotel: number) => {
      const player = getPlayer(state, seat);
      let houses = 0;
      let hotels = 0;
      for (const tileIndex of player.properties) {
        if (getTile(tileIndex, state.config)?.kind !== "city") continue;
        const prop = getProperty(state, tileIndex);
        if (!prop || prop.level <= 0) continue;
        if (prop.level >= 4) hotels += 1;
        else houses += prop.level;
      }
      return houses * perHouse + hotels * perHotel;
    };
    const grantCash = (amount: number) => {
      emit({
        type: "MoneyTransferred",
        from: null,
        to: seat,
        amount,
        reason: card,
      });
    };
    const payBank = (amount: number) => {
      if (amount <= 0) return;
      prepend({
        kind: "payment",
        from: seat,
        to: null,
        amount,
        reason: card,
      });
    };
    if (isCtpCard(card)) {
      ctpDrawn(seat, card, roll, {
        relocate,
        nextClockwiseResort,
        repairCost,
        grantCash,
        payBank,
      });
      return;
    }
    switch (card) {
      case "Grand Tour":
        relocate(0);
        break;
      case "Stranded":
      case "ChanceGoToJail":
      case "FortuneGoToJail":
        emit({ type: "SentToIsland", seat, reason: "card" });
        secrets({ turnEnded: true, extraRoll: false });
        break;
      case "Jet Set":
        relocate(findBoardTileIndex(state.config, "world-tour"));
        break;
      case "Stadium Call":
        relocate(findBoardTileIndex(state.config, "championship"));
        break;
      case "Windfall":
        grantCash(CHANCE_AMOUNTS.windfall);
        break;
      case "Parking Fine":
        payBank(CHANCE_AMOUNTS.fine);
        break;
      case "Birthday":
        prepend(
          ...state.turnOrder
            .filter((other) => other !== seat)
            .map((from) => ({
              kind: "payment" as const,
              from,
              to: seat,
              amount: CHANCE_AMOUNTS.birthday,
              reason: card,
            })),
        );
        break;
      case "Audit":
        if (reworked) {
          const tax = getBoard(state.config).find(
            (tile) => tile.kind === "tax",
          );
          if (tax) relocate(tax.index);
          break;
        }
        payBank(
          Math.ceil(
            (Math.max(0, getPlayer(state, seat).cash) *
              CHANCE_AMOUNTS.auditPercent) /
              100,
          ),
        );
        break;
      case "Earthquake": {
        const targets = state.properties
          .filter(
            (property) =>
              property.owner !== null &&
              property.owner !== seat &&
              !property.extras?.heritage &&
              !property.extras?.compound &&
              property.level > 0 &&
              property.level < 5 &&
              getTile(property.tile, state.config)?.kind === "city",
          )
          .map((property) => property.tile);
        if (targets.length) open({ kind: "card-target", seat, card, targets });
        break;
      }
      case "Land Swap": {
        // Protected cities (Landmarks, reference Hotels, Heritage, Compound) never change hands.
        const swappable = (property: PropertyState) =>
          getTile(property.tile, state.config)?.kind === "city" &&
          !property.extras?.heritage &&
          !property.extras?.compound &&
          property.level < rules(state).protectedLevel;
        const price = (tile: number) => landPrice(state, tile);
        const own = state.properties
          .filter((property) => property.owner === seat && swappable(property))
          .sort((a, b) => price(a.tile) - price(b.tile) || a.tile - b.tile)[0];
        if (!own) break;
        const targets = state.properties
          .filter(
            (property) =>
              property.owner !== null &&
              property.owner !== seat &&
              swappable(property) &&
              price(property.tile) <= price(own.tile),
          )
          .map((property) => property.tile);
        if (targets.length)
          open({
            kind: "card-target",
            seat,
            card,
            targets,
            sourceTile: own.tile,
          });
        break;
      }
      case "Detour":
      case "Tailwind":
        secrets({ extraRoll: false });
        move(
          seat,
          (card === "Detour" ? -1 : 1) * (roll ?? CHANCE_AMOUNTS.detourSteps),
        );
        prepend({ kind: "landing", seat });
        break;
      case "Power Cut": {
        const targets = state.properties
          .filter(
            (property) =>
              property.owner !== null &&
              property.owner !== seat &&
              getTile(property.tile, state.config)?.kind === "city" &&
              !powerCutActive(state, property),
          )
          .map((property) => property.tile);
        if (targets.length) open({ kind: "card-target", seat, card, targets });
        break;
      }
      case "Contractor":
      case "Patron": {
        const targets = upgradeTargets(seat);
        if (targets.length) open({ kind: "card-target", seat, card, targets });
        break;
      }
      case "Forced Sale":
      case "Shield":
      case "Gift": {
        // Forced Sale hits any opponent property; Shield guards one of yours;
        // Gift gives away one of your cities below the Hotel.
        const targets = state.properties
          .filter((property) =>
            card === "Forced Sale"
              ? property.owner !== null && property.owner !== seat
              : property.owner === seat &&
                (card === "Shield"
                  ? !property.shielded
                  : getTile(property.tile, state.config)?.kind === "city" &&
                    property.level < rules(state).protectedLevel),
          )
          .map((property) => property.tile);
        if (targets.length) open({ kind: "card-target", seat, card, targets });
        break;
      }
      case "Fan Trip":
        // Off to whoever hosts the championship, to pay its rent there.
        if (state.championshipHost) relocate(state.championshipHost.tile);
        break;
      case "Roll Again":
        secrets({ extraRoll: true });
        break;
      case "Rescue Boat":
        for (const player of state.players)
          if (player.onIsland)
            emit({ type: "LeftIsland", seat: player.seat, method: "card" });
        break;
      case "Charity": {
        const poorest = cashRankedOpponent(state, seat, false);
        if (poorest !== undefined)
          prepend({
            kind: "payment",
            from: seat,
            to: poorest,
            amount: CHANCE_AMOUNTS.charity,
            reason: card,
          });
        break;
      }
      case "ChanceAdvanceStart":
      case "FortuneAdvanceStart":
        relocate(0, 200_000);
        break;
      case "ChanceTopEstate": {
        const cities = getBoard(state.config).filter(isCityTile);
        const top = cities[cities.length - 1];
        if (top) relocate(top.index, 0);
        break;
      }
      case "ChanceMidAvenue": {
        const target = getBoard(state.config).find(
          (tile) => isCityTile(tile) && tile.country === "F" && tile.city === 1,
        );
        if (target) relocate(target.index, 200_000);
        break;
      }
      case "ChanceEarlyAvenue": {
        const target = getBoard(state.config).find(
          (tile) => isCityTile(tile) && tile.country === "C" && tile.city === 1,
        );
        if (target) relocate(target.index, 200_000);
        break;
      }
      case "ChanceFirstStation": {
        const target = getBoard(state.config).find(
          (tile) => isResortTile(tile) && tile.resort === 1,
        );
        if (target) relocate(target.index, 200_000);
        break;
      }
      case "ChanceNearestStation":
      case "ChanceNextStation": {
        const target = nextClockwiseResort();
        secrets({ extraRoll: false });
        moveTo(seat, target, 200_000);
        const prop = getProperty(state, target);
        if (prop && prop.owner !== null && prop.owner !== seat) {
          prepend({
            kind: "rent",
            from: seat,
            to: prop.owner,
            amount: propertyRent(state, target) * 2,
            tile: target,
          });
        } else {
          prepend({ kind: "landing", seat });
        }
        break;
      }
      case "ChanceNearestUtility": {
        const target = nextClockwiseResort();
        secrets({ extraRoll: false });
        moveTo(seat, target, 200_000);
        const prop = getProperty(state, target);
        if (prop && prop.owner !== null && prop.owner !== seat) {
          prepend({
            kind: "rent",
            from: seat,
            to: prop.owner,
            amount: (roll ?? 7) * 10_000,
            tile: target,
          });
        } else {
          prepend({ kind: "landing", seat });
        }
        break;
      }
      case "ChanceBackThree":
        secrets({ extraRoll: false });
        move(seat, -3);
        prepend({ kind: "landing", seat });
        break;
      case "ChancePropertyRepair":
        payBank(repairCost(25_000, 100_000));
        break;
      case "FortuneStreetRepair":
        payBank(repairCost(40_000, 115_000));
        break;
      case "ChanceSpeedFine":
        payBank(15_000);
        break;
      case "FortuneDoctorFee":
      case "FortuneSchoolFee":
        payBank(50_000);
        break;
      case "FortuneHospitalFee":
        payBank(100_000);
        break;
      case "ChanceBankDividend":
      case "FortuneStockSale":
        grantCash(50_000);
        break;
      case "ChanceLoanMatures":
        grantCash(150_000);
        break;
      case "FortuneBankInterest":
        grantCash(200_000);
        break;
      case "FortuneHolidayFund":
      case "FortuneLifeInsurance":
      case "FortuneInheritance":
        grantCash(100_000);
        break;
      case "FortuneTaxRefund":
        grantCash(20_000);
        break;
      case "FortuneConsultFee":
        grantCash(25_000);
        break;
      case "FortuneBeautyPrize":
        grantCash(10_000);
        break;
      case "ChanceChairman":
        prepend(
          ...state.turnOrder
            .filter((other) => other !== seat)
            .map((to) => ({
              kind: "payment" as const,
              from: seat,
              to,
              amount: 50_000,
              reason: card,
            })),
        );
        break;
      case "FortuneBirthday":
        prepend(
          ...state.turnOrder
            .filter((other) => other !== seat)
            .map((from) => ({
              kind: "payment" as const,
              from,
              to: seat,
              amount: 10_000,
              reason: card,
            })),
        );
        break;
      case "Escape":
      case "ChanceFreeEscape":
      case "FortuneFreeEscape":
      case "Guardian Angel":
      case "Coupon":
        break;
      default: {
        const exhaustive: never = card;
        throw new Error(`Unhandled card: ${String(exhaustive)}`);
      }
    }
  };
  /** Opens a build decision on an own city that can still rise. */
  const offerBuild = (seat: Seat, tileIndex: number) => {
    const property = getProperty(state, tileIndex);
    const builder = getPlayer(state, seat);
    const econ = economyOf(state);
    const tileSide = Math.floor(tileIndex / (boardSizeOf(state.config) / 4));
    if (
      getTile(tileIndex, state.config)?.kind !== "city" ||
      property?.owner !== seat ||
      property.level >= 5 ||
      property.foreclosedDebt ||
      property.extras?.rawLandReadyRound !== undefined ||
      (property.extras?.sealedUntilRound !== undefined &&
        state.round < property.extras.sealedUntilRound) ||
      (builder.extras?.accountFrozenUntilRound !== undefined &&
        state.round < builder.extras.accountFrozenUntilRound) ||
      (builder.extras?.strikeUntilRound !== undefined &&
        state.round < builder.extras.strikeUntilRound) ||
      (econ.lockdownSide &&
        state.round < econ.lockdownSide.untilRound &&
        econ.lockdownSide.side === tileSide) ||
      (econ.stalledSide &&
        state.round < econ.stalledSide.untilRound &&
        econ.stalledSide.side === tileSide)
    )
      return;
    const maxLevel = maxBuildLevel(state, seat, tileIndex, false);
    if (property.level < maxLevel)
      open({ kind: "build", seat, tile: tileIndex, maxLevel });
  };
  const landing = (seat: Seat) => {
    const player = getPlayer(state, seat);
    if (player.bankrupt) return;
    // Farm Rescue covers the next stop only, whatever it is.
    const freeRent = player.freeRent === true;
    if (freeRent) emit({ type: "FreeRentChanged", seat, active: false });
    const off =
      discount?.seat === seat && discount.tile === player.position
        ? CTP_AMOUNTS.blackFridayDiscountPercent
        : 0;
    discount = null;
    const tile = getTile(player.position, state.config);
    if (!tile) throw new Error("Invalid board tile");
    // F&B Chain Owner passive (+10k on/adjacent to built properties) and active pop-up booth (+15k).
    if (ruleOn(state, "careers")) {
      const size = boardSizeOf(state.config);
      const landedProp = getProperty(state, tile.index);
      const booth = landedProp?.extras?.fnbBooth;
      if (
        booth &&
        state.round < booth.untilRound &&
        booth.owner !== seat &&
        !getPlayer(state, booth.owner).bankrupt
      )
        payment(seat, booth.owner, C.fnbBoothBonus, "FnBBooth");
      const nearbyBuiltFnbOwners = new Set<Seat>();
      for (const offset of [-1, 0, 1]) {
        const near = getProperty(state, (tile.index + offset + size) % size);
        if (
          near &&
          near.owner !== null &&
          near.owner !== seat &&
          near.level >= 1 &&
          careerOf(state, near.owner) === "fnb_owner"
        )
          nearbyBuiltFnbOwners.add(near.owner);
      }
      const fnbFee =
        ruleOn(state, "cornerGoldLand") && isCornerAdjacent(state, tile.index)
          ? P.cornerFnbBonus
          : C.fnbPassiveBonus;
      for (const fnbSeat of nearbyBuiltFnbOwners)
        payment(seat, fnbSeat, fnbFee, "FnBDrinks");
      if (getPlayer(state, seat).bankrupt || state.pending !== null) return;
    }
    switch (tile.kind) {
      case "city":
      case "resort": {
        const property = getProperty(state, tile.index);
        if (!property) throw new Error("Missing property state");
        if (property.owner === null) {
          // Without the cash for even the land, everyone sees why nothing opens.
          const price = buyCost(
            state,
            { tile: tile.index, discountPercent: off, seat },
            0,
          );
          if (player.cash < price)
            emit({
              type: "PurchaseUnaffordable",
              seat,
              tile: tile.index,
              purchase: "buy",
              price,
            });
          else
            open({
              kind: "buy",
              seat,
              tile: tile.index,
              maxLevel: maxBuildLevel(state, seat, tile.index, true),
              ...(off ? { discountPercent: off } : {}),
            });
        } else if (
          property.owner === seat ||
          (property.extras?.tenant?.seat === seat &&
            state.round < property.extras.tenant.untilRound)
        ) {
          // A tenant builds on leased land like its owner (rule 15).
          if (property.owner !== seat) {
            const maxLevel = maxBuildLevel(state, seat, tile.index, false);
            if (property.level < maxLevel && !protectedNow(state, seat))
              open({ kind: "build", seat, tile: tile.index, maxLevel });
            break;
          }
          offerBuild(seat, tile.index);
        } else {
          let rentDue = propertyRent(state, tile.index);
          // Green Energy passive: owning a utility/resort adds 15,000 x dice roll bonus.
          if (
            tile.kind === "resort" &&
            careerOf(state, property.owner) === "green_energy" &&
            state.lastRoll?.seat === seat
          )
            rentDue +=
              (state.lastRoll.dice[0] + state.lastRoll.dice[1]) *
              C.greenUtilityDiceBonus;
          const amount = freeRent
            ? 0
            : allianceRent(state, seat, property.owner, rentDue);
          const ownerCareer = careerOf(state, property.owner);
          const extraFees: ResolutionTask[] = [];
          if (!freeRent) {
            if (property.extras?.busStop)
              extraFees.push({
                kind: "payment",
                from: seat,
                to: property.owner,
                amount:
                  P.busStopBonus +
                  (ownerCareer === "logistics" ? 10_000 : 0) +
                  (ownerCareer === "fnb_owner" ? 5_000 : 0),
                reason: "BusStop",
              });
            if (property.extras?.mediaPromo)
              extraFees.push({
                kind: "payment",
                from: seat,
                to: property.owner,
                amount:
                  P.mediaPromoStopFee +
                  (ownerCareer === "ai_founder" ? 20_000 : 0) +
                  (ownerCareer === "fnb_owner" ? 10_000 : 0),
                reason: "MediaPromo",
              });
            if (property.extras?.nationalGrid)
              extraFees.push({
                kind: "payment",
                from: seat,
                to: property.owner,
                amount: ownerCareer === "green_energy" ? 25_000 : 15_000,
                reason: "NationalGrid",
              });
            if (
              economyOf(state).smartCityEra &&
              (property.level >= 4 ||
                property.extras?.mall ||
                property.extras?.commercialComplex)
            )
              extraFees.push({
                kind: "payment",
                from: seat,
                to: property.owner,
                amount: P.smartCityStopBonus,
                reason: "SmartCityFee",
              });
          }
          prepend(...extraFees, { kind: "buyout", seat, tile: tile.index });
          const cards = player.heldCards.filter(isRentCard);
          if (freeRent) break;
          if (cards.length > 0 && amount > 0)
            open({
              kind: "rent-card",
              seat,
              tile: tile.index,
              owner: property.owner,
              amount,
              cards,
            });
          else
            prepend({
              kind: "rent",
              from: seat,
              to: property.owner,
              amount,
              tile: tile.index,
            });
        }
        break;
      }
      case "island":
        emit({ type: "SentToIsland", seat, reason: "tile" });
        secrets({ extraRoll: false, turnEnded: true });
        break;
      case "world-tour":
        emit({ type: "TravelOptionChanged", seat, available: true });
        secrets({ extraRoll: false, turnEnded: true });
        break;
      case "championship": {
        const targets = eligibleOwnCities(seat)
          .map((property) => property.tile)
          .filter((tile) => championshipCost(state, tile) <= player.cash);
        if (targets.length) open({ kind: "host", seat, targets });
        break;
      }
      case "tax": {
        const taxCareer = careerOf(state, seat);
        if (ruleOn(state, "progressiveTax")) {
          const worth = netWorth(state, seat);
          let percent =
            worth < X.taxFreeBelow
              ? 0
              : worth <= X.taxLowUpTo
                ? X.taxLowPercent
                : X.taxHighPercent;
          if (percent > 0 && taxCareer === "banker")
            percent += C.bankerTaxExtraPercent;
          let amount = percentOf(Math.max(0, player.cash), percent);
          if (taxCareer === "accountant")
            amount = percentOf(amount, C.accountantTaxPercent);
          if (amount > 0)
            prepend({
              kind: "payment",
              from: seat,
              to: null,
              amount,
              reason: "Tax",
            });
          break;
        }
        const baseTaxPct =
          ECONOMY.taxPercent +
          (taxCareer === "banker" ? C.bankerTaxExtraPercent : 0);
        let amount = Math.max(
          rules(state).minimumTax,
          Math.ceil(
            (player.properties.reduce(
              (sum, index) => sum + propertyInvestedValue(state, index),
              0,
            ) *
              baseTaxPct) /
              100,
          ),
        );
        if (taxCareer === "accountant")
          amount = percentOf(amount, C.accountantTaxPercent);
        if (amount > 0)
          prepend({
            kind: "payment",
            from: seat,
            to: null,
            amount,
            reason: "Tax",
          });
        break;
      }
      case "chance":
        chance(seat, chanceVariant(tile));
        break;
      case "start":
        break;
    }
  };
  const drain = () => {
    let count = 0;
    while (
      state.status === "active" &&
      state.pending === null &&
      state.resolutionQueue.length > 0
    ) {
      if (++count > 100)
        throw new Error("Resolution task loop exceeded safety bound");
      if (ruleOn(state, "choiHui") && openHui()) return;
      const task = state.resolutionQueue[0];
      secrets({ resolutionQueue: state.resolutionQueue.slice(1) });
      switch (task.kind) {
        case "landing":
          landing(task.seat);
          break;
        case "payment":
          payment(task.from, task.to, task.amount, task.reason);
          break;
        case "rent": {
          // A frozen debtor pays nothing, so there is nothing to share.
          const paid =
            !getPlayer(state, task.from).bankrupt &&
            !protectedNow(state, task.from);
          payment(task.from, task.to, task.amount, "Rent", task.tile);
          // Partners and tenants take their share from the owner.
          const extras = getProperty(state, task.tile)?.extras;
          const share =
            extras?.tenant && state.round < extras.tenant.untilRound
              ? {
                  to: extras.tenant.seat,
                  amount: Math.floor((task.amount * X.tenantRentPercent) / 100),
                }
              : extras?.partner !== undefined
                ? {
                    to: extras.partner,
                    amount: Math.floor(
                      (task.amount * X.venturePartnerPercent) / 100,
                    ),
                  }
                : null;
          if (
            paid &&
            share &&
            share.amount > 0 &&
            share.to !== task.to &&
            !getPlayer(state, share.to).bankrupt
          )
            emit({
              type: "MoneyTransferred",
              from: task.to,
              to: share.to,
              amount: share.amount,
              reason: "RentShare",
            });
          if (
            paid &&
            extras?.angelInvestor !== undefined &&
            extras.angelInvestor !== task.to &&
            !getPlayer(state, extras.angelInvestor).bankrupt
          ) {
            const pct =
              careerOf(state, extras.angelInvestor) === "ai_founder" ? 40 : 30;
            const angelAmt = Math.floor((task.amount * pct) / 100);
            if (angelAmt > 0)
              emit({
                type: "MoneyTransferred",
                from: task.to,
                to: extras.angelInvestor,
                amount: angelAmt,
                reason: "AngelShare",
              });
          }
          break;
        }
        case "buyout": {
          const property = getProperty(state, task.tile);
          if (
            !getPlayer(state, task.seat).bankrupt &&
            property &&
            property.owner !== null &&
            property.owner !== task.seat &&
            property.level < rules(state).protectedLevel &&
            getTile(task.tile, state.config)?.kind === "city"
          ) {
            const price = buyoutPriceAt(
              state,
              task.tile,
              property.level,
              task.seat,
            );
            if (price !== null && getPlayer(state, task.seat).cash >= price)
              open({ kind: "buyout", seat: task.seat, tile: task.tile, price });
            else if (price !== null)
              emit({
                type: "PurchaseUnaffordable",
                seat: task.seat,
                tile: task.tile,
                purchase: "buyout",
                price,
              });
          }
          break;
        }
        case "improve":
          if (!getPlayer(state, task.seat).bankrupt)
            offerBuild(task.seat, task.tile);
          break;
        case "wins":
          checkWins();
          break;
        case "finish":
          endTurn();
          break;
      }
    }
    if (
      state.status === "active" &&
      state.pending === null &&
      state.phase === "roll" &&
      state.resolutionQueue.length === 0
    ) {
      if (checkWins()) return;
      if (getPlayer(state, state.activeSeat).bankrupt) endTurn();
      else startDecision();
    }
  };
  /** Checks foundation collapse (rule 37) when raising 2+ house levels at once. */
  const checkFoundationCollapse = (
    seat: Seat,
    tile: number,
    levelsAdded: number,
  ) => {
    if (!ruleOn(state, "foundationCollapse") || levelsAdded < 2) return;
    const career = careerOf(state, seat);
    const prop = getProperty(state, tile);
    const p = getPlayer(state, seat);
    const protectedProp =
      career === "insurer" ||
      Boolean(p.extras?.disasterCover) ||
      (p.extras?.insuredBy !== undefined &&
        state.round < p.extras.insuredBy.untilRound) ||
      (prop?.extras?.insuredUntilRound !== undefined &&
        state.round < prop.extras.insuredUntilRound);
    if (protectedProp || !prop || prop.level < 1) return;
    let die = rollDie();
    if (die === 1 && career === "contractor") die = rollDie();
    if (die !== 1) return;
    if (p.cash >= P.collapseFine)
      payment(seat, null, P.collapseFine, "FoundationCollapse");
    else
      emit({
        type: "PropertyDowngraded",
        tile,
        level: (prop.level - 1) as BuildLevel,
      });
  };
  const act = (seat: Seat, action: Action) => {
    const pending = state.pending;
    if (!pending) throw new Error("Action requires a decision");
    emit({ type: "DecisionClosed" });
    switch (action.type) {
      case "Roll":
        if (getPlayer(state, seat).travelPending)
          emit({ type: "TravelOptionChanged", seat, available: false });
        roll(seat);
        break;
      case "PayIsland":
        if (pending.kind === "island")
          payment(seat, null, pending.fee, "Island release");
        emit({ type: "LeftIsland", seat, method: "paid" });
        startDecision();
        break;
      case "UseEscapeCard": {
        const escapeCard =
          getPlayer(state, seat).heldCards.find(isEscapeCard) ?? "Escape";
        emit({ type: "CardUsed", seat, card: escapeCard });
        discardUsed(escapeCard);
        emit({ type: "LeftIsland", seat, method: "card" });
        startDecision();
        break;
      }
      case "Travel":
        if (pending.kind === "travel")
          payment(seat, null, pending.fee, "World Tour");
        emit({ type: "TravelOptionChanged", seat, available: false });
        emit({ type: "TurnPhaseChanged", phase: "resolve" });
        secrets({ extraRoll: false, turnEnded: false });
        moveTo(seat, action.tile);
        prepend({ kind: "landing", seat }, { kind: "finish" });
        break;
      case "Buy":
        if (pending.kind === "buy") {
          const amount = buyCost(state, pending, action.level);
          if (getPlayer(state, seat).extras?.brokerDepositReady)
            setExtras(seat, { brokerDepositReady: undefined });
          if (
            action.level > 0 &&
            getPlayer(state, seat).extras?.buildPermitReady
          )
            setExtras(seat, { buildPermitReady: undefined });
          emit({
            type: "PropertyBought",
            seat,
            tile: pending.tile,
            level: action.level,
            amount,
          });
          if (
            ruleOn(state, "residentialZoning") &&
            getTile(pending.tile, state.config)?.kind === "city" &&
            careerOf(state, seat) !== "inspector"
          ) {
            const prop = getProperty(state, pending.tile);
            emit({
              type: "PropertyExtrasChanged",
              tile: pending.tile,
              extras: {
                ...prop?.extras,
                rawLandReadyRound: state.round + P.zoningWaitRounds,
              },
            });
          }
          checkFoundationCollapse(seat, pending.tile, action.level);
          prepend({ kind: "wins" });
        }
        break;
      case "Build":
        if (pending.kind === "build") {
          const prevLevel = getProperty(state, pending.tile)?.level ?? 0;
          const amount = buildCost(state, pending.tile, action.level);
          if (getPlayer(state, seat).extras?.buildPermitReady)
            setExtras(seat, { buildPermitReady: undefined });
          if (action.level === 5) clearHost([pending.tile]);
          if (action.loan) {
            const principal = buildLoanOffer(state, seat, pending.tile, amount);
            const player = getPlayer(state, seat);
            emit({
              type: "MoneyTransferred",
              from: null,
              to: seat,
              amount: principal,
              reason: "ConstructionLoan",
            });
            emit({
              type: "BuildLoanChanged",
              seat,
              loan: {
                tile: pending.tile,
                principal,
                owed: principal,
                rate: loanRatePercent(state, seat),
                dueLap: player.laps + LOAN_RULES.termLaps,
              },
            });
            // Contractor passive: first Start crossing on a construction loan is interest-free.
            if (careerOf(state, seat) === "contractor")
              setExtras(seat, { loanFirstLapFree: true });
          }
          emit({
            type: "PropertyUpgraded",
            seat,
            tile: pending.tile,
            level: action.level,
            amount,
            free: false,
          });
          // Planning Inspector passive: collect 10,000 fee when an opponent builds a Hotel.
          if (action.level >= 4) {
            for (const insp of seatsWithCareer(state, "inspector"))
              if (insp !== seat)
                prepend({
                  kind: "payment",
                  from: seat,
                  to: insp,
                  amount: C.inspectorFee,
                  reason: "InspectorFee",
                });
          }
          checkFoundationCollapse(seat, pending.tile, action.level - prevLevel);
        }
        break;
      case "Buyout":
        if (pending.kind === "buyout") {
          const owner = propertyOwner(state, pending.tile);
          if (owner === null) throw new Error("Buyout requires owner");
          const hadGhostSign = Boolean(
            getProperty(state, pending.tile)?.extras?.ghostSign,
          );
          clearHost([pending.tile]);
          if (getPlayer(state, seat).extras?.badDebtDiscount)
            setExtras(seat, { badDebtDiscount: undefined });
          emit({
            type: "BoughtOut",
            seat,
            previousOwner: owner,
            tile: pending.tile,
            amount: pending.price,
          });
          if (hadGhostSign) {
            const prop = getProperty(state, pending.tile);
            emit({
              type: "PropertyExtrasChanged",
              tile: pending.tile,
              extras: { ...prop?.extras, ghostSign: undefined },
            });
            const buyerCareer = careerOf(state, seat);
            if (
              buyerCareer !== "inspector" &&
              buyerCareer !== "appraiser" &&
              buyerCareer !== "detective"
            )
              prepend({
                kind: "payment",
                from: seat,
                to: null,
                amount: 30_000,
                reason: "GhostSurvey",
              });
          }
          // Broker passive: 10% brokerage commission when another player buys out a city.
          for (const bro of seatsWithCareer(state, "broker"))
            if (bro !== seat)
              emit({
                type: "MoneyTransferred",
                from: null,
                to: bro,
                amount: percentOf(pending.price, C.brokerCommissionPercent),
                reason: "BrokerCommission",
              });
          prepend(
            { kind: "wins" },
            ...(state.config.buildAfterBuyout === true
              ? [{ kind: "improve" as const, seat, tile: pending.tile }]
              : []),
          );
        }
        break;
      case "Sell":
        if (pending.kind === "sell") {
          const amount = propertyRefund(state, action.tile);
          const loan = getPlayer(state, seat).buildLoan;
          clearHost([action.tile]);
          emit({ type: "PropertySold", seat, tile: action.tile, amount });
          if (loan && loan.tile === action.tile) {
            const repay = Math.min(amount, loan.owed);
            if (repay > 0)
              emit({
                type: "MoneyTransferred",
                from: seat,
                to: null,
                amount: repay,
                reason: "BankLoan",
              });
            emit({ type: "BuildLoanChanged", seat, loan: null });
            if (repay < loan.owed)
              emit({ type: "CreditChanged", seat, tier: "C", onTime: 0 });
          }
          insolvency(seat, pending.creditor);
          // A settled seller keeps the phase until they decline it.
          if (state.pending === null) {
            const player = getPlayer(state, seat);
            if (optionalSale(state, seat) && player.properties.length > 0)
              open({
                kind: "sell",
                seat,
                targets: player.properties,
                creditor: pending.creditor,
              });
            else prepend({ kind: "wins" });
          }
        }
        break;
      case "ChooseHost": {
        const host = nextChampionship(state, action.tile);
        const fee = championshipCost(state, action.tile);
        if (fee > 0) payment(seat, null, fee, "Championship");
        emit({ type: "ChampionshipChanged", host });
        break;
      }
      case "ChooseTarget":
        if (pending.kind === "card-target") {
          // World Ticket aims at a corner, which no one owns.
          const property =
            getProperty(state, action.tile) ??
            (pending.card === "CtpWorldTicket"
              ? { tile: action.tile, owner: null, level: 0 as BuildLevel }
              : undefined);
          if (!property) throw new Error("Card target requires property");
          const tile = action.tile;
          if (SHIELDED_CARDS.includes(pending.card) && property.shielded)
            emit({ type: "ShieldBroken", seat, tile });
          else if (isCtpCard(pending.card))
            ctpTarget(seat, pending.card, property, pending.sourceTile);
          else if (pending.card === "Earthquake") {
            emit({
              type: "PropertyDowngraded",
              tile: action.tile,
              level: (property.level - 1) as BuildLevel,
            });
            coverQuake(
              action.tile,
              property.level,
              (property.level - 1) as BuildLevel,
            );
          } else if (pending.card === "Power Cut" && property.owner !== null)
            emit({
              type: "PowerCut",
              seat,
              tile: action.tile,
              untilLap:
                getPlayer(state, property.owner).laps +
                CHANCE_AMOUNTS.powerCutLaps,
            });
          else if (pending.card === "Forced Sale" && property.owner !== null) {
            // A Hotel loses its top level instead of the whole city.
            const owner = property.owner;
            if (property.level >= 4) {
              const level = (property.level - 1) as BuildLevel;
              const refund =
                propertyRefund(state, tile) -
                propertyRefund(
                  {
                    ...state,
                    properties: state.properties.map((entry) =>
                      entry.tile === tile ? { ...entry, level } : entry,
                    ),
                  },
                  tile,
                );
              emit({ type: "PropertyDowngraded", tile, level });
              if (refund > 0)
                emit({
                  type: "MoneyTransferred",
                  from: null,
                  to: owner,
                  amount: refund,
                  reason: pending.card,
                });
            } else {
              clearHost([tile]);
              emit({
                type: "PropertySold",
                seat: owner,
                tile,
                amount: propertyRefund(state, tile),
              });
            }
          } else if (pending.card === "Shield")
            emit({ type: "ShieldRaised", seat, tile });
          else if (pending.card === "Gift") {
            const to = cashRankedOpponent(state, seat, false);
            if (to !== undefined) {
              clearHost([tile]);
              emit({ type: "PropertyGiven", seat, to, tile });
              prepend({ kind: "wins" });
            }
          } else if (pending.card === "Patron") {
            // The richest opponent pays the bank for your next level.
            const payer = cashRankedOpponent(state, seat, true);
            const level = (property.level + 1) as BuildLevel;
            const cost =
              purchaseCost(state, tile, level) -
              propertyInvestedValue(state, tile);
            emit({
              type: "PropertyUpgraded",
              seat,
              tile,
              level,
              amount: 0,
              free: true,
            });
            if (payer !== undefined)
              prepend({
                kind: "payment",
                from: payer,
                to: null,
                amount: cost,
                reason: pending.card,
              });
          } else if (pending.card === "Contractor")
            emit({
              type: "PropertyUpgraded",
              seat,
              tile: action.tile,
              level: (property.level + 1) as BuildLevel,
              amount: 0,
              free: true,
            });
          else if (
            pending.sourceTile !== undefined &&
            property.owner !== null
          ) {
            clearHost([action.tile, pending.sourceTile]);
            emit({
              type: "PropertiesSwapped",
              seat,
              otherSeat: property.owner,
              tile: pending.sourceTile,
              otherTile: action.tile,
            });
            prepend({ kind: "wins" });
          }
        }
        break;
      case "Propose":
        setExtras(seat, { financeRound: state.round });
        open({
          kind: "offer",
          seat: action.to,
          from: seat,
          offer: action.offer,
        });
        break;
      case "AcceptOffer":
        if (pending.kind === "offer") {
          const { from, offer } = pending;
          if (offer.type === "loan") {
            const repay =
              careerOf(state, seat) === "pawnbroker"
                ? percentOf(X.p2pPrincipal, 100 + C.pawnRatePercent)
                : X.p2pRepay;
            emit({
              type: "MoneyTransferred",
              from: seat,
              to: from,
              amount: X.p2pPrincipal,
              reason: "P2PLoan",
            });
            setExtras(from, {
              p2pLoan: {
                lender: seat,
                owed: repay,
                dueLap: getPlayer(state, from).laps + X.p2pLaps,
                tile: offer.tile,
              },
            });
            // Hui Master passive: 5,000 commission on every P2P loan deal.
            for (const master of seatsWithCareer(state, "hui_master"))
              emit({
                type: "MoneyTransferred",
                from: null,
                to: master,
                amount: C.huiCommission,
                reason: "HuiCommission",
              });
            // Accountant weakness: +15,000 fee on hot-money P2P loans.
            if (careerOf(state, from) === "accountant")
              payment(from, null, C.accountantHotMoneyFee, "HotMoneyFee");
          } else if (offer.type === "venture" || offer.type === "lease") {
            const property = getProperty(state, offer.tile);
            if (offer.type === "venture")
              emit({
                type: "MoneyTransferred",
                from: seat,
                to: from,
                amount: ventureShare(state, offer.tile),
                reason: "JointVenture",
              });
            emit({
              type: "PropertyExtrasChanged",
              tile: offer.tile,
              extras:
                offer.type === "venture"
                  ? { ...property?.extras, partner: seat }
                  : {
                      ...property?.extras,
                      tenant: { seat, untilRound: state.round + X.leaseRounds },
                    },
            });
          } else {
            setExtras(from, { ally: seat });
            setExtras(seat, { ally: from });
          }
        }
        if (state.pending === null && state.status === "active")
          startDecision();
        break;
      case "AuctionProperty":
        setExtras(seat, { financeRound: state.round });
        if (!startAuction(action.tile, seat, seat)) insolvency(seat, null);
        break;
      case "Bid":
        if (pending.kind === "hui") continueHui(pending, true);
        if (pending.kind === "auction")
          continueAuction(
            {
              ...pending,
              price: nextBid(pending, careerOf(state, seat)),
              leader: seat,
            },
            seat,
          );
        break;
      case "ChooseCareer":
        if (pending.kind === "career")
          setExtras(seat, { career: action.career });
        startDecision();
        break;
      case "UseCareerSkill": {
        const career = careerOf(state, seat);
        if (!career) {
          startDecision();
          break;
        }
        setExtras(seat, {
          skillReadyRound: state.round + C.skillCooldownRounds,
        });
        let openedSubDecision = false;
        switch (career) {
          case "hui_master": {
            if (
              ruleOn(state, "choiHui") &&
              huiOf(state).pot > 0 &&
              state.turnOrder.length > 1
            ) {
              const hui = huiOf(state);
              const bidders = state.turnOrder.filter(
                (member) => !hui.collected.includes(member),
              );
              if (bidders.length > 1) {
                open({
                  kind: "hui",
                  seat: bidders[0],
                  bidders,
                  leader: null,
                  interest: 0,
                });
                openedSubDecision = true;
              } else if (bidders.length === 1) {
                awardHui(bidders[0], 0, true);
              }
            } else if (action.target !== undefined) {
              const target = getPlayer(state, action.target);
              const fee = Math.min(
                C.huiHotLoanCollect,
                Math.floor((Math.max(0, target.cash) * 30) / 100),
              );
              if (fee > 0) payment(action.target, seat, fee, "HuiHotLoan");
            }
            break;
          }
          case "broker": {
            if (action.tile !== undefined) {
              openedSubDecision = startAuction(action.tile, null, null);
            }
            if (!openedSubDecision)
              setExtras(seat, { brokerDepositReady: true });
            break;
          }
          case "contractor": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (
              tile !== undefined &&
              property &&
              property.owner !== null &&
              property.owner !== seat &&
              property.level < 3
            ) {
              const next = (property.level + 1) as BuildLevel;
              const baseBuild = Math.max(
                0,
                purchaseCost(state, tile, next) -
                  propertyInvestedValue(state, tile),
              );
              const discounted = percentOf(
                baseBuild,
                C.contractorHelpDiscountPercent,
              );
              emit({
                type: "PropertyUpgraded",
                seat: property.owner,
                tile,
                level: next,
                amount: discounted,
                free: false,
              });
              payment(
                property.owner,
                seat,
                C.contractorHelpFee,
                "ContractorFee",
              );
            }
            break;
          }
          case "banker": {
            const dir = action.delta === -1 ? -1 : 1;
            const economy = economyOf(state);
            const phases = ["recession", "stable", "boom"] as const;
            const idx = phases.indexOf(economy.phase);
            const nextPhase = phases[Math.max(0, Math.min(2, idx + dir))];
            if (ruleOn(state, "cycles") && nextPhase !== economy.phase) {
              emit({
                type: "EconomyChanged",
                economy: { ...economy, phase: nextPhase, doubles: 0 },
              });
            } else {
              emit({
                type: "MoneyTransferred",
                from: null,
                to: seat,
                amount: C.bankerDividend,
                reason: "BankerRateSkill",
              });
            }
            setExtras(seat, { badDebtDiscount: true });
            break;
          }
          case "lawyer":
            setExtras(seat, { lawyerImmunity: true });
            break;
          case "inspector": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (tile !== undefined && property && property.owner !== null) {
              emit({
                type: "PropertyExtrasChanged",
                tile,
                extras: {
                  ...property.extras,
                  sealedUntilRound: state.round + C.inspectorSealRounds,
                },
              });
            }
            break;
          }
          case "kol": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (tile !== undefined && property && property.owner === seat) {
              emit({
                type: "PropertyExtrasChanged",
                tile,
                extras: {
                  ...property.extras,
                  trendUntilRound: state.round + C.kolTrendRounds,
                },
              });
            }
            break;
          }
          case "stock_shark": {
            const die = rollDie();
            emit({
              type: "MoneyTransferred",
              from: seat,
              to: null,
              amount: C.sharkShortStake,
              reason: "ShortSell",
            });
            const winThreshold =
              ruleOn(state, "cycles") && economyOf(state).phase === "recession"
                ? 3
                : 4;
            if (die >= winThreshold)
              emit({
                type: "MoneyTransferred",
                from: null,
                to: seat,
                amount: C.sharkShortPayout,
                reason: "ShortSell",
              });
            break;
          }
          case "logistics": {
            const delta = action.delta ?? 1;
            setExtras(seat, { diceAdjust: delta });
            break;
          }
          case "architect": {
            const tile = action.tile;
            const city =
              tile !== undefined ? getTile(tile, state.config) : undefined;
            if (city && isCityTile(city)) {
              const targetCountry = effectiveCountry(state, city);
              for (const prop of state.properties) {
                const candidate = getTile(prop.tile, state.config);
                if (
                  prop.owner === seat &&
                  candidate &&
                  isCityTile(candidate) &&
                  effectiveCountry(state, candidate) === targetCountry
                ) {
                  emit({
                    type: "PropertyExtrasChanged",
                    tile: prop.tile,
                    extras: {
                      ...prop.extras,
                      seasonUntilRound: state.round + C.architectSeasonRounds,
                    },
                  });
                }
              }
            }
            break;
          }
          case "appraiser": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (tile !== undefined && property) {
              const pct =
                action.delta === -1
                  ? 100 - C.appraiserRevalueDeltaPercent
                  : 100 + C.appraiserRevalueDeltaPercent;
              emit({
                type: "PropertyExtrasChanged",
                tile,
                extras: {
                  ...property.extras,
                  revaluedPercent: pct,
                  revaluedUntilRound: state.round + C.appraiserRevalueRounds,
                },
              });
            }
            break;
          }
          case "fnb_owner": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (tile !== undefined && property) {
              emit({
                type: "PropertyExtrasChanged",
                tile,
                extras: {
                  ...property.extras,
                  fnbBooth: {
                    owner: seat,
                    untilRound: state.round + C.fnbBoothRounds,
                  },
                },
              });
            }
            break;
          }
          case "insurer": {
            if (action.target !== undefined) {
              payment(
                action.target,
                seat,
                C.insurerContractFee,
                "InsuranceContract",
              );
              setExtras(action.target, {
                insuredBy: {
                  seat,
                  untilRound: state.round + C.insurerContractRounds,
                },
              });
            }
            break;
          }
          case "pawnbroker": {
            if (action.target !== undefined) {
              const target = getPlayer(state, action.target);
              const collateral = target.properties
                .filter(
                  (tile) =>
                    !getProperty(state, tile)?.foreclosedDebt &&
                    tile !== target.buildLoan?.tile,
                )
                .sort(
                  (a, b) =>
                    propertyInvestedValue(state, b) -
                      propertyInvestedValue(state, a) || a - b,
                )[0];
              if (collateral !== undefined) {
                const principal =
                  getPlayer(state, seat).cash >= C.pawnMaxPrincipal &&
                  target.cash < 300_000
                    ? C.pawnMaxPrincipal
                    : C.pawnPrincipal;
                const owed = percentOf(principal, 100 + C.pawnRatePercent);
                emit({
                  type: "MoneyTransferred",
                  from: seat,
                  to: action.target,
                  amount: principal,
                  reason: "PawnLoan",
                });
                setExtras(action.target, {
                  p2pLoan: {
                    lender: seat,
                    owed,
                    dueLap: target.laps + C.pawnLaps,
                    tile: collateral,
                  },
                });
              }
            }
            break;
          }
          case "ai_founder": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (tile !== undefined && property && property.owner === seat) {
              emit({
                type: "PropertyExtrasChanged",
                tile,
                extras: {
                  ...property.extras,
                  smartAiUntilRound: state.round + C.aiSmartRounds,
                },
              });
            }
            break;
          }
          case "detective": {
            if (action.target !== undefined) {
              const target = getPlayer(state, action.target);
              setExtras(action.target, {
                skillLockedUntilRound: state.round + C.detectiveLockRounds,
              });
              const hasEvidence =
                target.heldCards.length > 0 ||
                Boolean(target.buildLoan) ||
                Boolean(target.loan) ||
                Boolean(target.extras?.p2pLoan);
              if (hasEvidence)
                emit({
                  type: "MoneyTransferred",
                  from: null,
                  to: seat,
                  amount: C.detectiveBounty,
                  reason: "DetectiveBounty",
                });
            }
            break;
          }
          case "auctioneer": {
            if (action.tile !== undefined) {
              const owner = propertyOwner(state, action.tile);
              openedSubDecision = startAuction(
                action.tile,
                null,
                owner,
                C.auctioneerSkillDiscountPercent,
              );
            }
            break;
          }
          case "accountant": {
            if (action.target !== undefined) {
              const target = getPlayer(state, action.target);
              const hasAuditFindings =
                Boolean(target.buildLoan) ||
                Boolean(target.loan) ||
                Boolean(target.extras?.p2pLoan) ||
                target.properties.some((tile) => {
                  const prop = getProperty(state, tile);
                  return (
                    Boolean(prop?.foreclosedDebt) ||
                    (prop?.extras?.vacantLaps ?? 0) > 0
                  );
                });
              if (hasAuditFindings)
                payment(action.target, seat, C.accountantAuditFee, "AuditFee");
            }
            break;
          }
          case "philanthropist": {
            const poorest = cashRankedOpponent(state, seat, false);
            if (poorest !== undefined) {
              emit({
                type: "MoneyTransferred",
                from: seat,
                to: poorest,
                amount: C.philanthropistReliefGift,
                reason: "StrategicRelief",
              });
              emit({ type: "FreeRentChanged", seat, active: true });
            }
            break;
          }
          case "green_energy": {
            const tile = action.tile;
            const property =
              tile !== undefined ? getProperty(state, tile) : undefined;
            if (tile !== undefined && property && property.owner === seat) {
              emit({
                type: "PropertyExtrasChanged",
                tile,
                extras: { ...property.extras, greenGrid: true },
              });
              const sideLen = boardSizeOf(state.config) / 4;
              const side = Math.floor(tile / sideLen);
              const hotelsOnSide = state.properties.filter(
                (prop) =>
                  prop.level >= 1 && Math.floor(prop.tile / sideLen) === side,
              ).length;
              if (hotelsOnSide > 0)
                emit({
                  type: "MoneyTransferred",
                  from: null,
                  to: seat,
                  amount: hotelsOnSide * C.greenGridPerHotel,
                  reason: "GreenGrid",
                });
            }
            break;
          }
        }
        if (
          !openedSubDecision &&
          state.pending === null &&
          state.status === "active"
        )
          startDecision();
        break;
      }
      case "BuyBond":
        emit({
          type: "MoneyTransferred",
          from: seat,
          to: null,
          amount: X.bond,
          reason: "Bond",
        });
        setExtras(seat, {
          bonds: (getPlayer(state, seat).extras?.bonds ?? 0) + X.bond,
          financeRound: state.round,
        });
        startDecision();
        break;
      case "SellBond":
        emit({
          type: "MoneyTransferred",
          from: null,
          to: seat,
          amount: X.bond,
          reason: "Bond",
        });
        setExtras(seat, {
          bonds: Math.max(
            0,
            (getPlayer(state, seat).extras?.bonds ?? 0) - X.bond,
          ),
          financeRound: state.round,
        });
        startDecision();
        break;
      case "Deposit":
        emit({
          type: "MoneyTransferred",
          from: seat,
          to: null,
          amount: X.deposit,
          reason: "Deposit",
        });
        setExtras(seat, {
          deposit: {
            amount: X.deposit,
            maturesLap: getPlayer(state, seat).laps + X.depositLaps,
          },
          financeRound: state.round,
        });
        startDecision();
        break;
      case "Withdraw": {
        const deposit = getPlayer(state, seat).extras?.deposit;
        if (deposit) {
          emit({
            type: "MoneyTransferred",
            from: null,
            to: seat,
            amount: Math.floor(
              (deposit.amount * (100 - X.earlyWithdrawalPenaltyPercent)) / 100,
            ),
            reason: "Deposit",
          });
          setExtras(seat, { deposit: undefined, financeRound: state.round });
        }
        startDecision();
        break;
      }
      case "Venture": {
        // The die comes from live entropy, like a card's own die.
        const career = careerOf(state, seat);
        let die = rollDie();
        // Stock Shark passive: 1 free reroll on risky venture when rolling 1.
        if (career === "stock_shark" && die === 1) die = rollDie();
        const stake =
          career === "stock_shark"
            ? percentOf(X.ventureStake, C.sharkVentureStakePercent)
            : X.ventureStake +
              (career === "accountant" ? C.accountantHotMoneyFee : 0);
        emit({
          type: "MoneyTransferred",
          from: seat,
          to: null,
          amount: stake,
          reason: "Venture",
        });
        const payout = X.venturePayout[die - 1] ?? 0;
        if (payout > 0)
          emit({
            type: "MoneyTransferred",
            from: null,
            to: seat,
            amount: payout,
            reason: "Venture",
          });
        setExtras(seat, { financeRound: state.round });
        startDecision();
        break;
      }
      case "BuyCover":
        emit({
          type: "MoneyTransferred",
          from: seat,
          to: null,
          amount: X.coverPremium,
          reason: "Insurance",
        });
        // Insurance Mogul passive: 10,000 commission whenever an opponent buys insurance.
        for (const ins of seatsWithCareer(state, "insurer"))
          if (ins !== seat)
            emit({
              type: "MoneyTransferred",
              from: null,
              to: ins,
              amount: C.insurerCommission,
              reason: "InsuranceCommission",
            });
        setExtras(seat, {
          ...(action.cover === "disaster"
            ? { disasterCover: true }
            : { defaultCover: true }),
          financeRound: state.round,
        });
        startDecision();
        break;
      case "CommunityService": {
        const poorest = cashRankedOpponent(state, seat, false);
        if (poorest !== undefined)
          payment(seat, poorest, X.communityService, "CommunityService");
        emit({ type: "LeftIsland", seat, method: "paid" });
        startDecision();
        break;
      }
      case "Chapter11":
        setExtras(seat, {
          protectedUntilLap: getPlayer(state, seat).laps + X.protectionLaps,
          usedProtection: true,
        });
        prepend({ kind: "wins" });
        break;
      case "BuildMall":
        if (pending.kind === "build") {
          const property = getProperty(state, pending.tile);
          const baseMall = percentOf(
            landPrice(state, pending.tile),
            X.mallLandPercent,
          );
          const mallCost =
            careerOf(state, seat) === "architect"
              ? percentOf(baseMall, C.architectDiscountPercent)
              : baseMall;
          emit({
            type: "MoneyTransferred",
            from: seat,
            to: null,
            amount: mallCost,
            reason: "Mall",
          });
          emit({
            type: "PropertyExtrasChanged",
            tile: pending.tile,
            extras: { ...property?.extras, mall: true },
          });
        }
        break;
      case "Reclassify":
        if (pending.kind === "build") {
          const property = getProperty(state, pending.tile);
          const rezoneCost =
            careerOf(state, seat) === "lawyer"
              ? 0
              : percentOf(landPrice(state, pending.tile), X.rezoneLandPercent);
          if (rezoneCost > 0)
            emit({
              type: "MoneyTransferred",
              from: seat,
              to: null,
              amount: rezoneCost,
              reason: "Zoning",
            });
          emit({
            type: "PropertyExtrasChanged",
            tile: pending.tile,
            extras: { ...property?.extras, country: action.country },
          });
          // Planning Inspector passive: 10,000 fee whenever an opponent rezones land.
          for (const insp of seatsWithCareer(state, "inspector"))
            if (insp !== seat)
              prepend({
                kind: "payment",
                from: seat,
                to: insp,
                amount: C.inspectorFee,
                reason: "InspectorFee",
              });
          prepend({ kind: "wins" });
        }
        break;
      case "Refinance":
        if (pending.kind === "loan-due") {
          const loan = getPlayer(state, seat).buildLoan;
          if (!loan) break;
          payment(
            seat,
            null,
            pending.interest,
            loan.tile === null ? "BankLoan" : "ConstructionLoan",
          );
          emit({
            type: "BuildLoanChanged",
            seat,
            loan: {
              ...loan,
              owed: loan.principal,
              rate: loan.rate + LOAN_RULES.refinanceRatePercent,
              dueLap: getPlayer(state, seat).laps + LOAN_RULES.refinanceLaps,
            },
          });
        }
        break;
      case "TakeBankLoan": {
        const principal = bankLoanOffer(state, seat, action.tile);
        const player = getPlayer(state, seat);
        emit({
          type: "MoneyTransferred",
          from: null,
          to: seat,
          amount: principal,
          reason: "BankLoan",
        });
        emit({
          type: "BuildLoanChanged",
          seat,
          loan: {
            tile: action.tile,
            principal,
            owed: principal,
            rate: loanRatePercent(state, seat),
            dueLap: player.laps + LOAN_RULES.termLaps,
          },
        });
        // Accountant weakness: +15,000 fee on hot-money bank cash loans.
        if (careerOf(state, seat) === "accountant")
          payment(seat, null, C.accountantHotMoneyFee, "HotMoneyFee");
        if (pending.kind === "sell") {
          if (state.pending === null) {
            if (getPlayer(state, seat).cash < 0)
              insolvency(seat, pending.creditor);
            else prepend({ kind: "wins" });
          }
        } else if (state.pending === null && state.status === "active") {
          setExtras(seat, { financeRound: state.round });
          startDecision();
        }
        break;
      }
      case "RepayLoan": {
        const loan = getPlayer(state, seat).buildLoan;
        if (loan) {
          payment(seat, null, earlyRepayCost(loan), "BankLoan");
          emit({ type: "BuildLoanChanged", seat, loan: null });
          promoteCredit(seat);
          setExtras(seat, { financeRound: state.round });
        }
        startDecision();
        break;
      }
      case "PlaygroundEstate": {
        const cost = playgroundEstateCost(state, seat, action.kind);
        if (cost > 0)
          emit({
            type: "MoneyTransferred",
            from: seat,
            to: null,
            amount: cost,
            reason: `Playground:${action.kind}`,
          });
        const prop = getProperty(state, action.tile);
        if (prop) {
          if (action.kind === "homestay") {
            emit({
              type: "PropertyExtrasChanged",
              tile: action.tile,
              extras: { ...prop.extras, homestay: true },
            });
          } else if (action.kind === "heritage") {
            emit({
              type: "PropertyExtrasChanged",
              tile: action.tile,
              extras: { ...prop.extras, heritage: true },
            });
          } else if (action.kind === "zone") {
            emit({
              type: "PropertyExtrasChanged",
              tile: action.tile,
              extras: { ...prop.extras, rawLandReadyRound: undefined },
            });
          } else if (action.kind === "compound") {
            const tile = getTile(action.tile, state.config);
            if (tile && isCityTile(tile)) {
              const country = effectiveCountry(state, tile);
              for (const candidate of state.properties) {
                const cTile = getTile(candidate.tile, state.config);
                if (
                  candidate.owner === seat &&
                  cTile &&
                  isCityTile(cTile) &&
                  effectiveCountry(state, cTile) === country
                )
                  emit({
                    type: "PropertyExtrasChanged",
                    tile: candidate.tile,
                    extras: { ...candidate.extras, compound: true },
                  });
              }
            }
          }
        }
        if (state.pending === null && state.status === "active")
          startDecision();
        break;
      }
      case "TakeHotLoan": {
        const career = careerOf(state, seat);
        const principal =
          career === "banker" ? P.hotLoanBankerPrincipal : P.hotLoanPrincipal;
        const rate =
          career === "pawnbroker"
            ? P.hotLoanPawnRatePercent
            : P.hotLoanRatePercent;
        const laps =
          career === "accountant" ? P.hotLoanAccountantLaps : P.hotLoanLaps;
        const owed = percentOf(principal, 100 + rate * laps);
        emit({
          type: "MoneyTransferred",
          from: null,
          to: seat,
          amount: principal,
          reason: "HotLoan",
        });
        setExtras(seat, {
          hotLoan: { owed, dueLap: getPlayer(state, seat).laps + laps },
        });
        startDecision();
        break;
      }
      case "DrawPlaygroundCard": {
        const deck = activePlaygroundDeck(state.config);
        if (deck.length === 0) {
          startDecision();
          break;
        }
        let index: number;
        if (context.chanceIndex) index = context.chanceIndex(deck.length);
        else {
          const next = nextRandom(state.rngState);
          secrets({ rngState: next.state });
          index = Math.floor(next.value * deck.length);
        }
        const card = deck[index] ?? deck[0];
        setExtras(seat, { playgroundCardRound: state.round });
        emit({
          type: "EconomyChanged",
          economy: {
            ...economyOf(state),
            lastPlaygroundCard: { seat, card, round: state.round },
          },
        });
        resolvePlaygroundCard(card, {
          getState: () => state,
          seat,
          careerOf: (s) => careerOf(state, s),
          getPlayer: (s) => getPlayer(state, s),
          getProperty: (t) => getProperty(state, t),
          emit,
          payment,
          queuePayment: (from, to, amount, reason) =>
            prepend({ kind: "payment", from, to, amount, reason }),
          queueWins: () => prepend({ kind: "wins" }),
          setExtras,
          setPropExtras: (tile: number, changes: PropertyExtras) =>
            emit({
              type: "PropertyExtrasChanged",
              tile,
              extras: { ...getProperty(state, tile)?.extras, ...changes },
            }),
          setEconomy: (changes) =>
            emit({
              type: "EconomyChanged",
              economy: { ...economyOf(state), ...changes },
            }),
          rollDie,
          landPrice: (t) => landPrice(state, t),
          propertyInvestedValue: (t) => propertyInvestedValue(state, t),
          effectiveCountry: (t) => {
            const tile = getTile(t, state.config);
            return tile && isCityTile(tile)
              ? effectiveCountry(state, tile)
              : undefined;
          },
          netWorth: (s) => netWorth(state, s),
          resortCount: (s) => resortCount(state, s),
          cashRankedOpponent: (s, most) => cashRankedOpponent(state, s, most),
          clearHost,
        });
        break;
      }
      case "ChoosePlayer":
        if (pending.kind === "card-player")
          ctpPlayer(seat, pending.card, action.seat);
        break;
      case "ChooseCard":
        if (pending.kind === "card-choice") {
          pending.cards.forEach((card, index) => {
            if (index !== action.index) discardCard(card, "chance");
          });
          const chosen = pending.cards[action.index];
          if (chosen) play(seat, chosen, "chance");
        }
        break;
      case "UseRentCard":
        if (pending.kind === "rent-card") {
          emit({ type: "CardUsed", seat, card: action.card });
          discardUsed(action.card);
          prepend({
            kind: "rent",
            from: seat,
            to: pending.owner,
            amount: rentCardPayment(pending.amount, action.card),
            tile: pending.tile,
          });
        }
        break;
      case "Decline":
        if (pending.kind === "loan-due")
          foreclose(seat, pending.tile, pending.owed);
        if (pending.kind === "offer") startDecision();
        if (pending.kind === "hui") continueHui(pending, false);
        if (pending.kind === "auction")
          continueAuction(
            {
              ...pending,
              bidders: pending.bidders.filter((bidder) => bidder !== seat),
            },
            seat,
          );
        // Only a settled seller may decline a sale; the phase ends here.
        if (pending.kind === "sell") prepend({ kind: "wins" });
        if (pending.kind === "rent-card")
          prepend({
            kind: "rent",
            from: seat,
            to: pending.owner,
            amount: rentCardPayment(pending.amount, null),
            tile: pending.tile,
          });
        break;
    }
    drain();
  };
  return { act, startDecision, result: () => ({ state, events }) };
}
function landPrice(state: PublicState, tileIndex: number): number {
  const tile = getTile(tileIndex, state.config);
  return tile && isCityTile(tile)
    ? getTileLandPrice(tileIndex, economyRule(state.config), state.config)
    : ECONOMY.resortPrice;
}

function pauseChanged(
  state: GameState,
  pause: PublicState["pause"],
  pauseCooldownUntil = state.pauseCooldownUntil,
): CreateGameResult {
  const event: GameEvent = { type: "PauseChanged", pause, pauseCooldownUntil };
  return {
    state: { ...state, ...applyEvent(toPublic(state), event) },
    events: [event],
  };
}
/** Expire just the vote, without rolling dice or applying a player's decision. */
export function expirePauseVote(
  state: GameState,
  now: number,
): CreateGameResult {
  return state.status === "active" &&
    state.pause?.kind === "vote" &&
    now >= state.pause.deadline
    ? pauseChanged(state, null)
    : { state, events: [] };
}
function applyPauseAction(
  state: GameState,
  seat: Seat,
  action: Extract<
    Action,
    { type: "RequestPause" | "VotePause" | "ResumeGame" }
  >,
  context: ResolutionContext,
): ApplyActionResult {
  const humanSeats = state.players
    .filter(
      (player) =>
        !player.bankrupt &&
        (context.pauseSeats === undefined
          ? player.control === "human"
          : context.pauseSeats.includes(player.seat)),
    )
    .map((player) => player.seat);
  const reject = (message: string): ApplyActionResult => ({
    ok: false,
    error: { code: "illegal-action", message },
  });
  if (!humanSeats.includes(seat))
    return reject("Only a human player still in the game can pause or resume");
  if (action.type === "ResumeGame") {
    if (state.pause?.kind !== "paused") return reject("The game is not paused");
    const duration = context.now - state.pause.startedAt;
    if (duration < 0) return reject("Invalid resume time");
    const event: GameEvent = {
      type: "GameResumed",
      seat,
      pending: state.pending
        ? { ...state.pending, deadline: state.pending.deadline + duration }
        : null,
      matchDeadline:
        state.matchDeadline === null ? null : state.matchDeadline + duration,
    };
    return {
      ok: true,
      state: { ...state, ...applyEvent(toPublic(state), event) },
      events: [event],
    };
  }
  if (state.pause?.kind === "paused")
    return {
      ok: false,
      error: { code: "game-paused", message: "The game is paused" },
    };
  if (state.matchDeadline !== null && context.now >= state.matchDeadline)
    return { ok: true, ...finishOnTime(state, context) };
  if (state.pending && context.now >= state.pending.deadline)
    return reject("The current decision has expired");
  if (action.type === "RequestPause") {
    if (state.pause !== null)
      return reject("A pause vote is already in progress");
    if (humanSeats.length === 1)
      return {
        ok: true,
        ...pauseChanged(state, {
          kind: "paused",
          requestedBy: seat,
          startedAt: context.now,
        }),
      };
    if (context.now < state.pauseCooldownUntil)
      return {
        ok: false,
        error: {
          code: "pause-cooldown",
          message: "Wait before requesting another pause",
        },
      };
    return {
      ok: true,
      ...pauseChanged(
        state,
        {
          kind: "vote",
          requestedBy: seat,
          requiredSeats: humanSeats,
          acceptedSeats: [seat],
          deadline: context.now + PAUSE_TIMING.vote,
        },
        context.now + PAUSE_TIMING.cooldown,
      ),
    };
  }
  const vote = state.pause;
  if (vote?.kind !== "vote" || context.now >= vote.deadline)
    return reject("There is no open pause vote");
  if (!vote.requiredSeats.includes(seat))
    return reject("This player is not part of the pause vote");
  if (vote.acceptedSeats.includes(seat))
    return reject("This player has already voted");
  if (!action.accept) return { ok: true, ...pauseChanged(state, null) };
  const acceptedSeats = [...vote.acceptedSeats, seat];
  return {
    ok: true,
    ...pauseChanged(
      state,
      vote.requiredSeats.every((required) => acceptedSeats.includes(required))
        ? {
            kind: "paused",
            requestedBy: vote.requestedBy,
            startedAt: context.now,
          }
        : { ...vote, acceptedSeats },
    ),
  };
}
export function applyAction(
  state: GameState,
  seat: Seat,
  action: Action,
  context: EngineContext,
): ApplyActionResult {
  return applyActionWithContext(
    state,
    seat,
    action,
    resolutionContext(context),
  );
}
function applyActionWithContext(
  state: GameState,
  seat: Seat,
  action: Action,
  context: ResolutionContext,
): ApplyActionResult {
  if (state.status !== "active")
    return {
      ok: false,
      error: { code: "game-over", message: "The game is over" },
    };
  if (!Number.isFinite(context.now))
    return {
      ok: false,
      error: { code: "illegal-action", message: "Invalid action time" },
    };
  if (
    action.type === "RequestPause" ||
    action.type === "VotePause" ||
    action.type === "ResumeGame"
  )
    return applyPauseAction(state, seat, action, context);
  if (state.pause?.kind === "paused")
    return {
      ok: false,
      error: { code: "game-paused", message: "The game is paused" },
    };
  if (state.pending?.seat !== seat)
    return {
      ok: false,
      error: {
        code: "not-active-seat",
        message: "It is not this seat's decision",
      },
    };
  if (state.matchDeadline !== null && context.now >= state.matchDeadline)
    return { ok: true, ...finishOnTime(state, context) };
  if (
    action.type === "Roll" &&
    context.dice !== undefined &&
    (context.dice.length !== 2 ||
      context.dice.some((die) => !Number.isInteger(die) || die < 1 || die > 6))
  )
    return {
      ok: false,
      error: {
        code: "invalid-dice",
        message: "Dice must be two integers from 1 to 6",
      },
    };
  if (
    !legalActions(state, seat).some((candidate) =>
      sameAction(candidate, action),
    )
  )
    return {
      ok: false,
      error: {
        code: "illegal-action",
        message: "This action is not legal for the current decision",
      },
    };
  const resolved = resolver(state, context);
  resolved.act(seat, action);
  const result = resolved.result();
  if (
    result.state.pause?.kind === "vote" &&
    result.state.pause.requiredSeats.some(
      (required) => getPlayer(result.state, required).bankrupt,
    )
  ) {
    const cancelled = pauseChanged(result.state, null);
    return {
      ok: true,
      state: cancelled.state,
      events: [...result.events, ...cancelled.events],
    };
  }
  return { ok: true, ...result };
}
function bestRentTarget(
  state: PublicState,
  targets: readonly number[],
): number {
  return [...targets].sort(
    (a, b) => propertyRent(state, b) - propertyRent(state, a) || a - b,
  )[0];
}
function nextRentIncrease(state: PublicState, tileIndex: number): number {
  const property = getProperty(state, tileIndex);
  const rule = economyRule(state.config);
  return getTile(tileIndex, state.config)?.kind === "city" &&
    property &&
    property.level < 4
    ? getTileBaseRent(
        tileIndex,
        (property.level + 1) as BuildLevel,
        rule,
        state.config,
      ) - getTileBaseRent(tileIndex, property.level, rule, state.config)
    : 0;
}
function timeoutAction(state: PublicState): Action {
  const pending = state.pending;
  if (!pending) return { type: "Roll" };
  switch (pending.kind) {
    case "roll":
    case "island":
    case "travel":
      return { type: "Roll" };
    case "buy":
    case "build":
    case "buyout":
    case "rent-card":
      return { type: "Decline" };
    case "host": {
      // A paid championship is optional: renew your own host for free, never
      // spend on a move by default.
      if (rules(state).championshipFee === 0)
        return {
          type: "ChooseHost",
          tile: bestRentTarget(state, pending.targets),
        };
      const current = state.championshipHost?.tile;
      return current !== undefined && pending.targets.includes(current)
        ? { type: "ChooseHost", tile: current }
        : { type: "Decline" };
    }
    case "loan-due":
      // Refinancing keeps the buildings; foreclosure is the last resort.
      return getPlayer(state, pending.seat).cash >= pending.interest
        ? { type: "Refinance" }
        : { type: "Decline" };
    case "offer":
    case "hui":
    case "auction":
      return { type: "Decline" };
    case "career":
      return {
        type: "ChooseCareer",
        career: pending.options[pending.seat % pending.options.length],
      };
    case "card-player":
      return { type: "ChoosePlayer", seat: pending.targets[0] };
    case "card-choice":
      return { type: "ChooseCard", index: 0 };
    case "card-target": {
      if (OPTIONAL_TARGET_CARDS.includes(pending.card))
        return { type: "Decline" };
      const targets = pending.targets;
      // Attacks prefer an unshielded property; a Gift gives the cheapest city.
      const exposed = targets.filter(
        (tile) => !getProperty(state, tile)?.shielded,
      );
      return {
        type: "ChooseTarget",
        tile:
          pending.card === "Gift"
            ? [...targets].sort(
                (a, b) =>
                  propertyInvestedValue(state, a) -
                    propertyInvestedValue(state, b) || a - b,
              )[0]
            : pending.card === "Contractor" || pending.card === "Patron"
              ? [...targets].sort(
                  (a, b) =>
                    nextRentIncrease(state, b) - nextRentIncrease(state, a) ||
                    a - b,
                )[0]
              : bestRentTarget(
                  state,
                  SHIELDED_CARDS.includes(pending.card) && exposed.length
                    ? exposed
                    : targets,
                ),
      };
    }
    case "sell": {
      // An expired optional sale ends the phase instead of liquidating more.
      if (optionalSale(state, pending.seat)) return { type: "Decline" };
      const totalRefund = pending.targets.reduce(
        (sum, tile) => sum + netSaleRefund(state, pending.seat, tile),
        0,
      );
      if (
        pending.targets.length === 0 ||
        getPlayer(state, pending.seat).cash + totalRefund < 0
      ) {
        const bestLoan = bankLoanActions(state, pending.seat).sort(
          (a, b) =>
            bankLoanOffer(state, pending.seat, b.tile) -
              bankLoanOffer(state, pending.seat, a.tile) ||
            (a.tile ?? -1) - (b.tile ?? -1),
        )[0];
        if (bestLoan) return bestLoan;
      }
      return {
        type: "Sell",
        tile: [...pending.targets].sort(
          (a, b) =>
            netSaleRefund(state, pending.seat, a) -
              netSaleRefund(state, pending.seat, b) || a - b,
        )[0],
      };
    }
  }
}
function finishOnTime(
  state: GameState,
  context: ResolutionContext,
): CreateGameResult {
  // Complete the already-earned landing before ranking; never start a fresh roll.
  let settled = state;
  const events: GameEvent[] = [];
  for (
    let count = 0;
    settled.status === "active" &&
    settled.pending &&
    !["roll", "island", "travel"].includes(settled.pending.kind);
    count++
  ) {
    if (count > 100)
      throw new Error("Deadline settlement exceeded safety bound");
    const result = applyActionWithContext(
      settled,
      settled.pending.seat,
      timeoutAction(settled),
      { ...context, now: (state.matchDeadline ?? state.startedAt) - 1 },
    );
    if (!result.ok)
      throw new Error(`Deadline settlement failed: ${result.error.message}`);
    settled = result.state;
    events.push(...result.events);
  }
  if (settled.status === "finished") return { state: settled, events };
  const standings = rankStandings(settled);
  const event: GameEvent = {
    type: "GameOver",
    winner: standings[0].seat,
    kind: "time-limit",
    standings,
  };
  return {
    state: {
      ...settled,
      ...applyEvent(toPublic(settled), event),
      resolutionQueue: [],
      extraRoll: false,
    },
    events: [...events, event],
  };
}
export function applyTimeout(
  state: GameState,
  input: EngineContext,
): CreateGameResult {
  const context = resolutionContext(input);
  if (state.status !== "active" || state.pause?.kind === "paused")
    return { state, events: [] };
  const expiredVote = expirePauseVote(state, context.now);
  state = expiredVote.state;
  if (state.matchDeadline !== null && context.now >= state.matchDeadline) {
    const finished = finishOnTime(state, context);
    return {
      state: finished.state,
      events: [...expiredVote.events, ...finished.events],
    };
  }
  if (!state.pending || context.now < state.pending.deadline)
    return expiredVote;
  const events: GameEvent[] = [...expiredVote.events];
  let next = state;
  const forcedSell = state.pending.kind === "sell";
  do {
    const pending = next.pending;
    if (!pending) break;
    const applied = applyActionWithContext(
      next,
      pending.seat,
      timeoutAction(next),
      context,
    );
    if (!applied.ok)
      throw new Error(`Invalid timeout action: ${applied.error.message}`);
    next = applied.state;
    events.push(...applied.events);
  } while (
    forcedSell &&
    next.pending?.kind === "sell" &&
    next.pending.seat === state.pending.seat
  );
  return { state: next, events };
}
/**
 * Hands a seat to another controller during a match, as when someone who
 * joined late takes a server bot's place. The seat keeps its cash, cities,
 * position, cards and turn; only its name and control change.
 */
export function changeControl(
  state: GameState,
  seat: Seat,
  control: "human" | "bot",
  name?: string,
): ApplyActionResult {
  if (state.status !== "active")
    return {
      ok: false,
      error: { code: "game-over", message: "The game has ended" },
    };
  const player = state.players.find((candidate) => candidate.seat === seat);
  if (!player || player.bankrupt)
    return {
      ok: false,
      error: {
        code: "illegal-action",
        message: "Only a player still in the game can change control",
      },
    };
  if (name !== undefined && name.trim().length === 0)
    return {
      ok: false,
      error: { code: "illegal-action", message: "A player needs a name" },
    };
  const event: GameEvent = {
    type: "PlayerControlChanged",
    seat,
    control,
    ...(name === undefined ? {} : { name }),
  };
  return {
    ok: true,
    state: { ...state, ...applyEvent(toPublic(state), event) },
    events: [event],
  };
}
function acquiredState(
  state: PublicState,
  tile: number,
  seat: Seat | null,
): PublicState {
  const owner = propertyOwner(state, tile);
  if (owner === seat) return state;
  // Follow real ownership cleanup: transfer restores power and drops a shield.
  let acquired: PublicState;
  if (seat === null) {
    if (owner === null) return state;
    acquired = applyEvent(state, {
      type: "PropertySold",
      seat: owner,
      tile,
      amount: 0,
    });
  } else {
    acquired = applyEvent(state, {
      type: "PropertyGiven",
      seat: owner ?? seat,
      to: seat,
      tile,
    });
  }
  return {
    ...acquired,
    championshipHost:
      !rules(state).championshipPersists &&
      state.championshipHost?.tile === tile
        ? null
        : state.championshipHost,
  };
}

/** A short public-state heuristic, not a search of future dice or Chance cards. */
function botHoldingsValue(state: PublicState, seat: Seat): number {
  if (instantWin(state, seat)) return BOT_POLICY.winningValue;
  const player = getPlayer(state, seat);
  const collections = getBoardCountryIds(state.config).reduce(
    (value, country) => {
      const cities = getCountryCityTiles(country, state.config);
      const owned = cities.filter(
        (city) => propertyOwner(state, city.index) === seat,
      ).length;
      return (
        value +
        (owned === cities.length ? BOT_POLICY.collectionValue : 0) +
        Math.max(0, owned - 1) * BOT_POLICY.collectionProgressValue
      );
    },
    0,
  );
  return (
    collections +
    player.properties.reduce(
      (value, tile) =>
        value +
        propertyInvestedValue(state, tile) +
        propertyRent(state, tile) * BOT_POLICY.rentHorizon,
      0,
    )
  );
}

function acquisitionValue(
  state: PublicState,
  tile: number,
  seat: Seat,
): number {
  const acquired = acquiredState(state, tile, seat);
  if (instantWin(acquired, seat)) return BOT_POLICY.winningValue;
  const without = acquiredState(state, tile, null);
  const blocks = state.players.some(
    (player) =>
      player.seat !== seat &&
      !player.bankrupt &&
      instantWin(acquiredState(state, tile, player.seat), player.seat),
  );
  return (
    botHoldingsValue(acquired, seat) -
    botHoldingsValue(without, seat) +
    (blocks ? BOT_POLICY.winningValue / 2 : 0)
  );
}

function hardSwapTarget(
  state: PublicState,
  seat: Seat,
  actions: readonly Action[],
): Action {
  const pending = state.pending;
  if (pending?.kind !== "card-target" || pending.sourceTile === undefined)
    return { type: "Decline" };
  let best: Action = { type: "Decline" };
  let bestValue = 0;
  for (const action of actions) {
    if (action.type !== "ChooseTarget") continue;
    const target = getProperty(state, action.tile);
    if (!target || target.owner === null || target.shielded) continue;
    const beforeSwap =
      !rules(state).championshipPersists &&
      state.championshipHost !== null &&
      [pending.sourceTile, action.tile].includes(state.championshipHost.tile)
        ? { ...state, championshipHost: null }
        : state;
    const swapped = applyEvent(beforeSwap, {
      type: "PropertiesSwapped",
      seat,
      otherSeat: target.owner,
      tile: pending.sourceTile,
      otherTile: action.tile,
    });
    // The active seat wins first if the swap completes two instant conditions.
    if (instantWin(swapped, seat)) return action;
    if (instantWin(swapped, target.owner)) continue;
    const value =
      botHoldingsValue(swapped, seat) -
      botHoldingsValue(state, seat) -
      (botHoldingsValue(swapped, target.owner) -
        botHoldingsValue(state, target.owner));
    if (value > bestValue) {
      bestValue = value;
      best = action;
    }
  }
  return best;
}

function botReserve(state: PublicState, seat: Seat): number {
  const position = getPlayer(state, seat).position;
  const size = boardSizeOf(state.config);
  let exposure = 0;
  for (let first = 1; first <= 6; first++) {
    for (let second = 1; second <= 6; second++) {
      const tile = (position + first + second) % size;
      const owner = propertyOwner(state, tile);
      if (owner !== null && owner !== seat)
        exposure += propertyRent(state, tile);
    }
  }
  return Math.max(
    rules(state).islandReleaseFee,
    Math.ceil((exposure * BOT_POLICY.threatHorizon) / 36),
  );
}

export function botAction(
  state: PublicState,
  seat: Seat,
  difficulty: BotDifficulty = getPlayer(state, seat).botDifficulty ??
    state.config.botDifficulty ??
    "medium",
): Action {
  const actions = legalActions(state, seat);
  if (actions.length === 0) throw new RangeError("Bot has no legal decision");
  const pending = state.pending;
  if (!pending) return actions[0];
  const cash = getPlayer(state, seat).cash;
  // Public, reproducible lapses leave Easy close to the ordinary Medium policy.
  const easyLapse =
    difficulty === "easy" &&
    "tile" in pending &&
    pending.tile !== null &&
    (state.round + seat + pending.tile) % BOT_POLICY.easyLapsePeriod === 0;
  switch (pending.kind) {
    case "island":
      return (
        actions.find((action) => action.type === "UseEscapeCard") ??
        actions.find(
          (action) => action.type === "PayIsland" && cash > pending.fee * 3,
        ) ??
        actions[0]
      );
    case "travel": {
      const travel = actions
        .filter(
          (action): action is Extract<Action, { type: "Travel" }> =>
            action.type === "Travel",
        )
        .filter(
          (action) =>
            difficulty !== "hard" ||
            (propertyOwner(state, action.tile) === seat
              ? nextRentIncrease(state, action.tile) > 0
              : cash +
                  travelSalary(state, seat, action.tile) -
                  ECONOMY.worldTourFee >=
                landPrice(state, action.tile)),
        )
        .sort((a, b) => {
          const score = (tile: number) =>
            difficulty === "hard"
              ? propertyOwner(state, tile) === null
                ? acquisitionValue(state, tile, seat)
                : nextRentIncrease(state, tile)
              : propertyOwner(state, tile) === null && getProperty(state, tile)
                ? landPrice(state, tile) +
                  (getTile(tile, state.config)?.kind === "resort"
                    ? ECONOMY.resortPrice
                    : 0)
                : propertyOwner(state, tile) === seat
                  ? nextRentIncrease(state, tile)
                  : -propertyRent(state, tile);
          return score(b.tile) - score(a.tile) || a.tile - b.tile;
        });
      return (difficulty === "hard" || cash > ECONOMY.worldTourFee * 4) &&
        travel.length
        ? travel[0]
        : actions[0];
    }
    case "buy":
    case "build": {
      if (state.config.botCanBuild === false)
        return pending.kind === "buy"
          ? (actions.find(
              (action) => action.type === "Buy" && action.level === 0,
            ) ?? { type: "Decline" })
          : { type: "Decline" };
      const builds = actions.filter(
        (action) => action.type === "Buy" || action.type === "Build",
      );
      const economy = rules(state);
      const reserve =
        difficulty === "hard"
          ? botReserve(state, seat)
          : economy.islandReleaseFee;
      const winningPurchase =
        difficulty === "hard" &&
        pending.kind === "buy" &&
        instantWin(acquiredState(state, pending.tile, seat), seat) !== null;
      const affordable = builds.filter(
        (action) =>
          cash - actionCost(state, action) >= (winningPurchase ? 0 : reserve),
      );
      const selected = [...affordable]
        .reverse()
        .find(
          (action) =>
            action.type !== "Build" ||
            action.level < 5 ||
            cash >= actionCost(state, action) * 3,
        );
      if (easyLapse && selected && selected.level > 0)
        return (
          affordable.find(
            (action) =>
              action.type === selected.type &&
              action.level === selected.level - 1,
          ) ?? { type: "Decline" }
        );
      return selected ?? { type: "Decline" };
    }
    case "buyout":
      if (difficulty === "hard")
        return actions.some((action) => action.type === "Buyout") &&
          (instantWin(acquiredState(state, pending.tile, seat), seat) !==
            null ||
            (cash - pending.price >= botReserve(state, seat) &&
              acquisitionValue(state, pending.tile, seat) >= pending.price))
          ? { type: "Buyout" }
          : { type: "Decline" };
      return !easyLapse &&
        cash - pending.price >= rules(state).islandReleaseFee &&
        pending.price <= cash / 2
        ? { type: "Buyout" }
        : { type: "Decline" };
    case "rent-card":
      return {
        type: "UseRentCard",
        // A full waiver first, then the half-price Coupon.
        card:
          pending.cards.find((card) => rentCardPayment(1, card) === 0) ??
          pending.cards[0],
      };
    case "host": {
      const best = bestRentTarget(state, pending.targets);
      const fee = championshipCost(state, best);
      // Free renewals always; a paid move only with a comfortable reserve.
      return fee === 0 || cash - fee >= rules(state).islandReleaseFee * 2
        ? { type: "ChooseHost", tile: best }
        : timeoutAction(state);
    }
    case "sell": {
      if (optionalSale(state, seat)) return { type: "Decline" };
      const sales = actions.filter(
        (action): action is Extract<Action, { type: "Sell" }> =>
          action.type === "Sell",
      );
      if (
        sales.length === 0 ||
        cash +
          sales.reduce(
            (sum, action) => sum + netSaleRefund(state, seat, action.tile),
            0,
          ) <
          0
      )
        return timeoutAction(state);
      if (difficulty === "hard")
        return [...sales].sort((a, b) => {
          const loss = (tile: number) =>
            acquisitionValue(state, tile, seat) /
            Math.max(1, netSaleRefund(state, seat, tile));
          return loss(a.tile) - loss(b.tile) || a.tile - b.tile;
        })[0];
      return timeoutAction(state);
    }
    case "card-target":
      if (difficulty === "hard" && pending.card === "Land Swap")
        return hardSwapTarget(state, seat, actions);
      if (difficulty === "hard" && pending.card === "Gift") {
        const recipient = cashRankedOpponent(state, seat, false);
        if (recipient !== undefined)
          return {
            type: "ChooseTarget",
            tile: [...pending.targets].sort((a, b) => {
              const loss = (tile: number) =>
                acquisitionValue(state, tile, seat) +
                acquisitionValue(state, tile, recipient);
              return loss(a) - loss(b) || a - b;
            })[0],
          };
      }
      if (pending.card === "CtpFireSale")
        return {
          type: "ChooseTarget",
          tile: bestRentTarget(state, pending.targets),
        };
      return pending.card === "Land Swap" || pending.card === "CtpAssetSwap"
        ? (actions.find(
            (action) =>
              action.type === "ChooseTarget" &&
              !getProperty(state, action.tile)?.shielded,
          ) ??
            actions.find((action) => action.type === "ChooseTarget") ??
            actions[0])
        : timeoutAction(state);
    case "card-player":
    case "card-choice":
    case "loan-due":
    case "career":
      return timeoutAction(state);
    case "offer":
      // Bots keep a reserve; alliances and leases cost them nothing up front.
      return actions.some((action) => action.type === "AcceptOffer") &&
        (pending.offer.type === "alliance" ||
          pending.offer.type === "lease" ||
          cash - actionCost(state, { type: "AcceptOffer" }) >=
            rules(state).islandReleaseFee * 2)
        ? { type: "AcceptOffer" }
        : { type: "Decline" };
    case "hui":
      // Bid for free and compete for liquidity only when low on cash.
      return pending.leader === null || cash < huiOf(state).pot
        ? { type: "Bid" }
        : { type: "Decline" };
    case "auction":
      return actions.some((action) => action.type === "Bid") &&
        nextBid(pending) <= propertyInvestedValue(state, pending.tile) * 0.9 &&
        cash - nextBid(pending) >= rules(state).islandReleaseFee * 2
        ? { type: "Bid" }
        : { type: "Decline" };
    case "roll":
      return actions[0];
  }
}
export function createGame(
  config: GameConfig,
  seats: readonly SeatInfo[],
  seed: number,
  context: EngineContext,
): CreateGameResult {
  if (config.gameId.length === 0) throw new RangeError("A game ID is required");
  if (
    config.countryMap !== undefined &&
    !COUNTRY_MAP_IDS.includes(config.countryMap)
  )
    throw new RangeError("Unsupported country map");
  if (
    config.maxPlayers !== undefined &&
    (!Number.isInteger(config.maxPlayers) ||
      config.maxPlayers < ECONOMY.minimumPlayers ||
      config.maxPlayers > ECONOMY.maximumPlayers)
  )
    throw new RangeError(
      `Max players must be from ${ECONOMY.minimumPlayers} to ${ECONOMY.maximumPlayers}`,
    );
  if (!Number.isSafeInteger(config.startingCash) || config.startingCash < 0)
    throw new RangeError("Starting cash must be a non-negative integer");
  if (!Number.isSafeInteger(config.startSalary) || config.startSalary < 0)
    throw new RangeError("Start salary must be a non-negative integer");
  if (!Number.isInteger(config.roundLimit) || config.roundLimit < 1)
    throw new RangeError("Round limit must be a positive integer");
  if (
    config.botDifficulty !== undefined &&
    !["easy", "medium", "hard"].includes(config.botDifficulty)
  )
    throw new RangeError("Unsupported bot difficulty");
  if (
    config.decisionSeconds !== undefined &&
    (!Number.isInteger(config.decisionSeconds) || config.decisionSeconds < 1)
  )
    throw new RangeError("Decision time must be a positive integer");
  if (
    config.timeLimitMinutes !== undefined &&
    config.timeLimitMinutes !== null &&
    (!Number.isFinite(config.timeLimitMinutes) || config.timeLimitMinutes <= 0)
  )
    throw new RangeError("Time limit must be positive");
  if (
    config.festivalCount !== undefined &&
    (!Number.isInteger(config.festivalCount) ||
      config.festivalCount < 0 ||
      config.festivalCount > 20)
  )
    throw new RangeError("Festival count must be from 0 to 20");
  if (
    config.resortFestivals !== undefined &&
    typeof config.resortFestivals !== "boolean"
  )
    throw new RangeError("Resort festival rule must be a boolean");
  if (
    config.hotelPurchaseRule !== undefined &&
    !["staged-hotels", "legacy-lap"].includes(config.hotelPurchaseRule)
  )
    throw new RangeError("Unsupported hotel purchase rule");
  if (
    config.economyRule !== undefined &&
    !["reference", "prototype"].includes(config.economyRule)
  )
    throw new RangeError("Unsupported economy rule");
  if (
    config.boardRule !== undefined &&
    !["country", "legacy"].includes(config.boardRule)
  )
    throw new RangeError("Unsupported board rule");
  if (config.boardSize !== undefined && !isBoardSize(config.boardSize))
    throw new RangeError("Unsupported board size");
  const resolvedBoardRule = config.boardRule ?? "country";
  const resolvedBoardSize =
    resolvedBoardRule === "legacy"
      ? DEFAULT_BOARD_SIZE
      : (config.boardSize ?? DEFAULT_BOARD_SIZE);
  if (
    resolvedBoardRule === "legacy" &&
    config.boardSize &&
    config.boardSize !== 32
  )
    throw new RangeError("Legacy boards only support 32 spaces");
  if (
    config.worldTourRule !== undefined &&
    !["free-and-own", "free-first"].includes(config.worldTourRule)
  )
    throw new RangeError("Unsupported World Tour rule");
  for (const marker of [config.fourResortRent, config.buildAfterBuyout])
    if (marker !== undefined && typeof marker !== "boolean")
      throw new RangeError("Unsupported rules version 8 marker");
  if (config.escapeCard !== undefined && typeof config.escapeCard !== "boolean")
    throw new RangeError("Escape card rule must be a boolean");
  if (
    config.sellBeyondDebt !== undefined &&
    typeof config.sellBeyondDebt !== "boolean"
  )
    throw new RangeError("Extra sale rule must be a boolean");
  if (
    config.startLandingBonus !== undefined &&
    typeof config.startLandingBonus !== "boolean"
  )
    throw new RangeError("Start landing bonus rule must be a boolean");
  if (
    config.chanceRule !== undefined &&
    !["reworked", "original"].includes(config.chanceRule)
  )
    throw new RangeError("Unsupported Chance rule");
  if (
    config.cardDeck !== undefined &&
    !["classic", "reworked", "cotyphu"].includes(config.cardDeck)
  )
    throw new RangeError("Unsupported card deck");
  if (config.playgroundCards?.some((card) => !PLAYGROUND_CARDS.includes(card)))
    throw new RangeError("Unsupported playground event card");
  if (config.enabledCareers?.some((career) => !CAREERS.includes(career)))
    throw new RangeError("Unsupported career");
  if (
    config.turnOrderRule !== undefined &&
    !["clockwise", "shuffled"].includes(config.turnOrderRule)
  )
    throw new RangeError("Unsupported turn order rule");
  const turnOrderRule = config.turnOrderRule ?? "clockwise";
  if (
    config.festivalDistribution !== undefined &&
    !["spread", "random"].includes(config.festivalDistribution)
  )
    throw new RangeError("Unsupported festival distribution rule");
  const festivalDistribution = config.festivalDistribution ?? "spread";
  const chances = config.chanceRule ?? "reworked";
  const dual = dualDecks({ cardDeck: config.cardDeck, chanceRule: chances });
  if (
    config.sellBackPercent !== undefined &&
    config.sellBackPercent !== 50 &&
    config.sellBackPercent !== 100
  )
    throw new RangeError("Sell-back percentage must be 50 or 100");
  const economy = ruleEconomy(config.economyRule ?? "reference");
  const board = getBoard({
    boardRule: resolvedBoardRule,
    boardSize: resolvedBoardSize,
  });
  if (!Number.isFinite(context.now))
    throw new RangeError("Game time must be finite");
  if (
    seats.length < ECONOMY.minimumPlayers ||
    seats.length > ECONOMY.maximumPlayers
  )
    throw new RangeError(
      `A game requires ${ECONOMY.minimumPlayers} to ${ECONOMY.maximumPlayers} seats`,
    );
  if (new Set(seats.map((seat) => seat.playerId)).size !== seats.length)
    throw new RangeError("Every seat must have a unique player ID");
  if (
    seats.some((seat) => seat.playerId.length === 0 || seat.name.length === 0)
  )
    throw new RangeError("Every seat must have a player ID and name");
  if (
    seats.some(
      (seat) =>
        seat.botDifficulty !== undefined &&
        !["easy", "medium", "hard"].includes(seat.botDifficulty),
    )
  )
    throw new RangeError("Unsupported seat bot difficulty");
  const tableSeats = seats.map((seat, index) => seat.seat ?? index);
  if (
    tableSeats.some(
      (seat) =>
        !Number.isInteger(seat) || seat < 0 || seat >= ECONOMY.maximumPlayers,
    ) ||
    new Set(tableSeats).size !== tableSeats.length
  )
    throw new RangeError(
      `Every player needs a unique table seat from 0 to ${ECONOMY.maximumPlayers - 1}`,
    );
  const players: PlayerState[] = seats
    .map((seat, index) => ({
      playerId: seat.playerId,
      name: seat.name,
      control: seat.control,
      ...(seat.control === "bot"
        ? {
            botDifficulty:
              seat.botDifficulty ?? config.botDifficulty ?? "medium",
          }
        : {}),
      seat: tableSeats[index] as Seat,
      cash: config.startingCash,
      position: 0,
      laps: 0,
      onIsland: false,
      islandTurns: 0,
      bankrupt: false,
      properties: [],
      heldCards: [],
      travelPending: false,
    }))
    .sort((a, b) => a.seat - b.seat);
  const occupiedSeats = players.map((player) => player.seat);
  const order = shuffle(occupiedSeats, seed);
  const startingIndex = occupiedSeats.indexOf(order.items[0]);
  const turnOrder =
    turnOrderRule === "shuffled"
      ? order.items
      : [
          ...occupiedSeats.slice(startingIndex),
          ...occupiedSeats.slice(0, startingIndex),
        ];
  const deck = shuffle(
    dual
      ? [
          ...dual[0],
          ...(config.extraRules?.includes("inheritance")
            ? (["CtpEstate"] as const)
            : []),
        ]
      : chanceDeck({
          chanceRule: chances,
          escapeCard: config.escapeCard ?? true,
          extraRules: config.extraRules,
        }),
    order.state,
  );
  const fortune = dual ? shuffle([...dual[1]], deck.state) : null;
  const festivals = selectInitialFestivals(
    board.filter(
      (tile): tile is CityTile | ResortTile =>
        isCityTile(tile) ||
        (config.resortFestivals === true && isResortTile(tile)),
    ),
    config.festivalCount ?? 0,
    fortune ? fortune.state : deck.state,
    festivalDistribution,
  );
  const publicState: PublicState = {
    gameId: config.gameId,
    config: {
      ...config,
      countryMap: config.countryMap ?? DEFAULT_COUNTRY_MAP,
      maxPlayers: config.maxPlayers ?? Math.max(4, seats.length),
      boardSize: resolvedBoardSize,
      resortFestivals: config.resortFestivals ?? false,
      festivalDistribution,
      hotelPurchaseRule: config.hotelPurchaseRule ?? "staged-hotels",
      economyRule: config.economyRule ?? "reference",
      boardRule: resolvedBoardRule,
      worldTourRule: config.worldTourRule ?? "free-and-own",
      fourResortRent: config.fourResortRent ?? true,
      buildAfterBuyout: config.buildAfterBuyout ?? true,
      escapeCard: config.escapeCard ?? true,
      startLandingBonus: config.startLandingBonus ?? true,
      chanceRule: chances,
      ...(config.cardDeck ? { cardDeck: config.cardDeck } : {}),
      turnOrderRule,
      sellBackPercent: config.sellBackPercent ?? economy.sellBackPercent,
      sellBeyondDebt: config.sellBeyondDebt ?? true,
    },
    players,
    properties: board
      .filter((tile) => isCityTile(tile) || isResortTile(tile))
      .map((tile) => ({ tile: tile.index, owner: null, level: 0 })),
    turnOrder,
    startingTurnOrder: turnOrder,
    roundSeatsRemaining: turnOrder,
    eliminated: [],
    activeSeat: turnOrder[0],
    round: 1,
    phase: "roll",
    doublesInTurn: 0,
    pending: null,
    pause: null,
    pauseCooldownUntil: 0,
    lastRoll: null,
    lastCard: null,
    bankLedger: 0,
    bankReceived: 0,
    bankPaidOut: 0,
    championshipHost: null,
    status: "active",
    result: null,
    startedAt: context.now,
    matchDeadline:
      config.timeLimitMinutes !== undefined && config.timeLimitMinutes !== null
        ? context.now + config.timeLimitMinutes * 60_000
        : null,
    festivalTiles: festivals.items,
  };
  const state: GameState = {
    ...publicState,
    rngState: festivals.state,
    deck: deck.items,
    discard: [],
    ...(fortune ? { fortuneDeck: fortune.items, fortuneDiscard: [] } : {}),
    resolutionQueue: [],
    extraRoll: false,
    turnEnded: false,
  };
  const resolved = resolver(state, resolutionContext(context), [
    { type: "GameCreated", state: toPublic(state) },
  ]);
  resolved.startDecision();
  const result = resolved.result();
  return {
    state: result.state,
    events: [{ type: "GameCreated", state: toPublic(result.state) }],
  };
}
