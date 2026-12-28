import {
  boardSizeOf,
  getTile,
  PLAYGROUND_EXPANSION as P,
} from "../board/index.js";
import type { BuildLevel } from "../board/types.js";
import type {
  Career,
  EconomyState,
  GameEvent,
  PlayerExtras,
  PlayerState,
  PlaygroundCardId,
  PropertyExtras,
  PropertyState,
  PublicState,
  Seat,
} from "./types.js";

export type PlaygroundCardContext = {
  readonly getState: () => PublicState;
  readonly seat: Seat;
  readonly careerOf: (seat: Seat) => Career | undefined;
  readonly getPlayer: (seat: Seat) => PlayerState;
  readonly getProperty: (tile: number) => PropertyState | undefined;
  readonly emit: (event: GameEvent) => void;
  readonly payment: (
    from: Seat,
    to: Seat | null,
    amount: number,
    reason: string,
  ) => void;
  readonly queuePayment: (
    from: Seat,
    to: Seat | null,
    amount: number,
    reason: string,
  ) => void;
  readonly queueWins: () => void;
  readonly setExtras: (seat: Seat, changes: PlayerExtras) => void;
  readonly setPropExtras: (tile: number, changes: PropertyExtras) => void;
  readonly setEconomy: (changes: Partial<EconomyState>) => void;
  readonly rollDie: () => number;
  readonly landPrice: (tile: number) => number;
  readonly propertyInvestedValue: (tile: number) => number;
  readonly effectiveCountry: (tile: number) => string | undefined;
  readonly netWorth: (seat: Seat) => number;
  readonly resortCount: (seat: Seat) => number;
  readonly cashRankedOpponent: (seat: Seat, most: boolean) => Seat | undefined;
  readonly clearHost: (tiles: readonly number[]) => void;
};

function pct(amount: number, percent: number): number {
  return Math.ceil((amount * percent) / 100);
}

/**
 * Exhaustively resolves all 50 San Choi Policy & Event cards (rule 40),
 * including every Profession synergy printed on the cards. Pure, deterministic,
 * and strictly money-conserving through emit/payment.
 */
export function resolvePlaygroundCard(
  card: PlaygroundCardId,
  ctx: PlaygroundCardContext,
): void {
  const {
    getState,
    seat,
    careerOf,
    getPlayer,
    getProperty,
    emit,
    payment,
    queuePayment,
    queueWins,
    setExtras,
    setPropExtras,
    setEconomy,
    rollDie,
    landPrice,
    effectiveCountry,
    netWorth,
    resortCount,
    cashRankedOpponent,
    clearHost,
  } = ctx;

  const state = getState();
  const career = careerOf(seat);
  const player = getPlayer(seat);
  const size = boardSizeOf(state.config);
  const sideLen = size / 4;
  const others = state.turnOrder.filter((other) => other !== seat);
  const ownProps = state.properties.filter((p) => p.owner === seat);
  const ownCities = ownProps.filter(
    (p) => getTile(p.tile, state.config)?.kind === "city",
  );
  const ownBuilt = ownCities.filter((p) => p.level >= 1);
  const ownResorts = ownProps.filter(
    (p) => getTile(p.tile, state.config)?.kind === "resort",
  );
  const rivalProps = state.properties.filter(
    (p) => p.owner !== null && p.owner !== seat,
  );
  const rivalCities = rivalProps.filter(
    (p) => getTile(p.tile, state.config)?.kind === "city",
  );
  const bankGrant = (to: Seat, amount: number, reason: string) => {
    if (amount > 0 && !getPlayer(to).bankrupt)
      emit({
        type: "MoneyTransferred",
        from: null,
        to,
        amount,
        reason,
      });
  };
  const isProtected = (prop: PropertyState) =>
    Boolean(prop.extras?.heritage) ||
    Boolean(prop.extras?.compound) ||
    (prop.extras?.insuredUntilRound !== undefined &&
      state.round < prop.extras.insuredUntilRound);

  switch (card) {
    case "depositFlip": {
      // Reserve an unowned lot via 15% flip bonus / Broker deposit ready.
      setExtras(seat, { brokerDepositReady: true });
      if (career === "appraiser") bankGrant(seat, 20_000, "DepositFlip");
      else if (career === "auctioneer") bankGrant(seat, 15_000, "DepositFlip");
      break;
    }
    case "subdivideLot": {
      const empty = ownCities.find((p) => p.level === 0 && !p.extras?.partner);
      if (empty) {
        const half = Math.floor(landPrice(empty.tile) / 2);
        const bonus =
          career === "appraiser"
            ? pct(half, 115)
            : career === "broker"
              ? pct(half, 110)
              : half;
        bankGrant(seat, bonus, "SubdivideLot");
        for (const insp of state.turnOrder)
          if (insp !== seat && careerOf(insp) === "inspector")
            queuePayment(seat, insp, 10_000, "InspectorFee");
      }
      break;
    }
    case "ghostProject": {
      const empty = ownCities.find(
        (p) => p.level === 0 && !p.extras?.ghostSign,
      );
      const fee = career === "broker" || career === "kol" ? 10_000 : 20_000;
      if (empty && player.cash >= fee) {
        payment(seat, null, fee, "GhostProject");
        setPropExtras(empty.tile, { ghostSign: true });
      }
      break;
    }
    case "cheapContractor": {
      const target = ownCities.find((p) => p.level < 3);
      if (target) {
        emit({
          type: "PropertyUpgraded",
          seat,
          tile: target.tile,
          level: (target.level + 1) as BuildLevel,
          amount: 0,
          free: true,
        });
        if (career !== "contractor")
          setPropExtras(target.tile, { shoddyBuild: true });
        for (const other of others)
          if (careerOf(other) === "detective" || careerOf(other) === "lawyer")
            bankGrant(other, 30_000, "CheapBuildBounty");
      }
      break;
    }
    case "shortSellMarket": {
      const die = rollDie();
      const win = die >= 4;
      if (win) {
        const payout = career === "stock_shark" ? 80_000 : 40_000;
        bankGrant(seat, payout, "ShortSellMarket");
      } else if (career !== "lawyer") {
        queuePayment(seat, null, 20_000, "ShortSellMarket");
      }
      break;
    }
    case "cryptoCrash": {
      for (const s of state.turnOrder) {
        const c = careerOf(s);
        if (c === "detective") continue;
        if (c === "stock_shark") {
          bankGrant(s, P.cryptoSharkBottomBonus, "CryptoBottom");
          continue;
        }
        const fine =
          c === "ai_founder"
            ? Math.ceil(P.cryptoCrashFee / 2)
            : P.cryptoCrashFee;
        queuePayment(s, null, fine, "CryptoCrash");
      }
      break;
    }
    case "creditLine": {
      setExtras(seat, { vipCredit: true });
      if (career === "accountant") setExtras(seat, { loanFirstLapFree: true });
      if (career === "banker" || career === "pawnbroker")
        bankGrant(seat, 20_000, "CreditLineBonus");
      break;
    }
    case "forcedBuyout": {
      const target = rivalCities.find(
        (p) =>
          p.level === 0 &&
          !isProtected(p) &&
          (getPlayer(p.owner as Seat).buildLoan !== undefined ||
            getPlayer(p.owner as Seat).extras?.hotLoan !== undefined),
      );
      if (target && target.owner !== null) {
        const rate =
          career === "stock_shark"
            ? 130
            : careerOf(target.owner) === "appraiser"
              ? 160
              : 150;
        const price = pct(landPrice(target.tile), rate);
        if (player.cash >= price) {
          clearHost([target.tile]);
          emit({
            type: "BoughtOut",
            seat,
            previousOwner: target.owner,
            tile: target.tile,
            amount: price,
          });
          for (const bro of state.turnOrder)
            if (careerOf(bro) === "broker")
              bankGrant(bro, 15_000, "BrokerCommission");
          queueWins();
        }
      }
      break;
    }
    case "angelFund": {
      const target = rivalProps.find(
        (p) => p.extras?.angelInvestor === undefined,
      );
      const cost = career === "philanthropist" ? 35_000 : 50_000;
      if (target && target.owner !== null && player.cash >= cost) {
        payment(seat, target.owner, cost, "AngelFund");
        setPropExtras(target.tile, { angelInvestor: seat });
      }
      break;
    }
    case "freezeAccount": {
      const target = cashRankedOpponent(seat, true);
      if (target !== undefined) {
        if (careerOf(target) === "lawyer") break;
        setExtras(target, {
          accountFrozenUntilRound: state.round + P.freezeAccountRounds,
        });
        for (const b of state.turnOrder)
          if (careerOf(b) === "banker") bankGrant(b, 10_000, "FreezeFee");
      }
      break;
    }
    case "recordDividend": {
      if (resortCount(seat) >= 1) {
        const pay =
          career === "stock_shark"
            ? P.recordDividendShark
            : P.recordDividend +
              (career === "logistics" ? 10_000 : 0) +
              (career === "green_energy" ? 15_000 : 0);
        bankGrant(seat, pay, "RecordDividend");
      }
      break;
    }
    case "highwayPlan": {
      setEconomy({ highwayActive: true });
      const bonus =
        career === "contractor" ? 55_000 : career === "broker" ? 15_000 : 0;
      if (bonus > 0) bankGrant(seat, bonus, "HighwayPlan");
      break;
    }
    case "buildPermit": {
      setExtras(seat, { buildPermitReady: true });
      const empty = ownCities.find((p) => p.level < 3);
      if (empty && (career === "contractor" || career === "inspector")) {
        emit({
          type: "PropertyUpgraded",
          seat,
          tile: empty.tile,
          level: (empty.level + 1) as BuildLevel,
          amount: 0,
          free: true,
        });
      }
      break;
    }
    case "greenProject": {
      const target = ownBuilt.find((p) => !p.extras?.greenGrid);
      const cost =
        career === "green_energy"
          ? 0
          : career === "architect"
            ? 15_000
            : 30_000;
      if (target && player.cash >= cost) {
        if (cost > 0) payment(seat, null, cost, "GreenProject");
        setPropExtras(target.tile, { greenGrid: true });
        if (career === "philanthropist") bankGrant(seat, 10_000, "GreenFame");
      }
      break;
    }
    case "buildingInspection": {
      const shoddy = rivalCities.find((p) => p.extras?.shoddyBuild);
      const target = shoddy ?? rivalCities.find((p) => p.level >= 2);
      if (target && target.owner !== null) {
        const ownerCareer = careerOf(target.owner);
        if (ownerCareer === "contractor") break;
        const fine = ownerCareer === "lawyer" ? 20_000 : 40_000;
        const to = career === "inspector" ? seat : null;
        queuePayment(target.owner, to, fine, "BuildingInspection");
      }
      break;
    }
    case "busRoute": {
      const target = ownProps.find((p) => !p.extras?.busStop);
      const cost = career === "architect" ? 0 : 15_000;
      if (target && player.cash >= cost) {
        if (cost > 0) payment(seat, null, cost, "BusRoute");
        setPropExtras(target.tile, { busStop: true });
      }
      break;
    }
    case "publicWorks": {
      const cost = career === "contractor" ? 15_000 : P.publicWorksCost;
      if (player.cash >= cost) {
        payment(seat, null, cost, "PublicWorks");
        const side = Math.floor(player.position / sideLen);
        const existing = state.economy?.publicWorksSides ?? [];
        if (!existing.includes(side))
          setEconomy({ publicWorksSides: [...existing, side] });
        const rebate =
          career === "philanthropist" ? 35_000 : P.publicWorksRebate;
        bankGrant(seat, rebate, "PublicWorksRebate");
      }
      break;
    }
    case "reclaimVacant": {
      const target = rivalCities.find(
        (p) =>
          p.level === 0 && !isProtected(p) && (p.extras?.vacantLaps ?? 0) >= 3,
      );
      if (target && target.owner !== null) {
        const price = landPrice(target.tile);
        if (player.cash >= price) {
          clearHost([target.tile]);
          emit({
            type: "BoughtOut",
            seat,
            previousOwner: target.owner,
            tile: target.tile,
            amount: price,
          });
          queuePayment(target.owner, null, 10_000, "VacantReclaimFine");
          if (career === "broker") bankGrant(seat, 10_000, "BrokerCommission");
          queueWins();
        }
      }
      break;
    }
    case "stalledZoning": {
      const side = (Math.floor(player.position / sideLen) + 1) % 4;
      setEconomy({
        stalledSide: { side, untilRound: state.round + P.stalledZoningRounds },
      });
      break;
    }
    case "illegalFloor": {
      const target = ownCities.find((p) => p.level < 4 && !p.extras?.heritage);
      if (target) {
        const halfCost = Math.floor(landPrice(target.tile) / 2);
        if (player.cash >= halfCost) {
          emit({
            type: "PropertyUpgraded",
            seat,
            tile: target.tile,
            level: (target.level + 1) as BuildLevel,
            amount: halfCost,
            free: false,
          });
          if (career !== "contractor")
            setPropExtras(target.tile, { shoddyBuild: true });
          for (const other of others)
            if (careerOf(other) === "detective")
              bankGrant(other, 20_000, "IllegalFloorBounty");
        }
      }
      break;
    }
    case "taxAudit": {
      for (const s of state.turnOrder) {
        const c = careerOf(s);
        const p = getPlayer(s);
        if (c === "accountant" || p.extras?.vipCredit) {
          if (p.extras?.vipCredit) setExtras(s, { vipCredit: undefined });
          continue;
        }
        const fine = c === "lawyer" ? 12_500 : 25_000;
        queuePayment(s, null, fine, "TaxAudit");
      }
      break;
    }
    case "landDispute": {
      const target = rivalProps.find((p) => !isProtected(p));
      if (target && target.owner !== null) {
        const ownerCareer = careerOf(target.owner);
        if (ownerCareer === "lawyer") {
          bankGrant(target.owner, 15_000, "DisputeWin");
        } else {
          const rounds = ownerCareer === "appraiser" ? 1 : P.disputeRounds;
          setPropExtras(target.tile, {
            sealedUntilRound: state.round + rounds,
          });
          if (career === "detective")
            bankGrant(seat, 10_000, "DisputeEvidence");
        }
      }
      break;
    }
    case "fireIncident": {
      const target = ownBuilt[0] ?? rivalCities.find((p) => p.level >= 1);
      if (target && target.owner !== null) {
        const ownerCareer = careerOf(target.owner);
        if (ownerCareer === "inspector" || isProtected(target)) break;
        const fee =
          ownerCareer === "contractor"
            ? Math.ceil(P.fireRepairFee / 2)
            : P.fireRepairFee;
        if (getPlayer(target.owner).cash >= fee) {
          payment(target.owner, null, fee, "FireRepair");
        } else {
          emit({
            type: "PropertyDowngraded",
            tile: target.tile,
            level: (target.level - 1) as BuildLevel,
          });
        }
        if (ownerCareer === "philanthropist")
          bankGrant(target.owner, 10_000, "FireRelief");
      }
      break;
    }
    case "propertyInsurance": {
      const cost = career === "banker" ? 10_000 : P.propertyInsuranceCost;
      if (ownProps.length > 0 && player.cash >= cost) {
        payment(seat, null, cost, "PropertyInsurance");
        for (const prop of ownProps.slice(0, 2))
          setPropExtras(prop.tile, {
            insuredUntilRound: state.round + P.propertyInsuranceRounds,
          });
        if (career === "accountant") bankGrant(seat, 5_000, "TaxDeduction");
      }
      break;
    }
    case "economicCourt": {
      const rival = cashRankedOpponent(seat, true);
      if (rival !== undefined) {
        const die = rollDie() + (career === "lawyer" ? 1 : 0);
        const won = die >= 4;
        if (won) {
          queuePayment(rival, null, P.economicCourtFine, "EconomicCourt");
          bankGrant(
            seat,
            P.economicCourtWin +
              (career === "lawyer" ? 15_000 : 0) +
              (career === "detective" ? 10_000 : 0),
            "EconomicCourt",
          );
        } else {
          queuePayment(seat, null, P.economicCourtFine, "EconomicCourt");
          bankGrant(rival, P.economicCourtWin, "EconomicCourt");
        }
      }
      break;
    }
    case "newLandLaw": {
      const adjacentPair = ownCities.find((p) => {
        const next = getProperty((p.tile + 1) % size);
        return (
          next?.owner === seat &&
          getTile(next.tile, state.config)?.kind === "city" &&
          !p.extras?.commercialComplex
        );
      });
      if (adjacentPair) {
        setPropExtras(adjacentPair.tile, { commercialComplex: true });
        setPropExtras((adjacentPair.tile + 1) % size, {
          commercialComplex: true,
        });
        if (career === "broker") bankGrant(seat, 10_000, "BrokerCommission");
      }
      break;
    }
    case "urbanFee": {
      for (const s of state.turnOrder) {
        const c = careerOf(s);
        const builtCount = state.properties.filter(
          (p) => p.owner === s && p.level >= 1,
        ).length;
        const effectiveCount =
          c === "architect" ? Math.max(0, builtCount - 2) : builtCount;
        let fee = Math.min(
          P.urbanFeeCap,
          effectiveCount * P.urbanFeePerBuilding,
        );
        if (c === "contractor") fee = Math.ceil(fee / 2);
        if (fee > 0) queuePayment(s, null, fee, "UrbanFee");
      }
      break;
    }
    case "reclaimLease": {
      const leased = ownProps.find(
        (p) => p.extras?.tenant && state.round < p.extras.tenant.untilRound,
      );
      if (leased?.extras?.tenant) {
        const tenantSeat = leased.extras.tenant.seat;
        setPropExtras(leased.tile, { tenant: undefined });
        const comp = career === "appraiser" ? 25_000 : 20_000;
        if (careerOf(tenantSeat) !== "lawyer")
          queuePayment(tenantSeat, seat, comp, "ReclaimLease");
      }
      break;
    }
    case "assetSeizure": {
      const debtor = others.find(
        (o) =>
          Boolean(getPlayer(o).buildLoan) ||
          Boolean(getPlayer(o).extras?.hotLoan) ||
          Boolean(getPlayer(o).extras?.p2pLoan),
      );
      if (debtor !== undefined) {
        const target = state.properties.find(
          (p) => p.owner === debtor && !isProtected(p),
        );
        if (target) {
          if (careerOf(debtor) !== "lawyer")
            setPropExtras(target.tile, {
              sealedUntilRound: state.round + P.seizureRounds,
            });
          if (career === "auctioneer") bankGrant(seat, 10_000, "SeizureFee");
        }
      }
      break;
    }
    case "villageCharter": {
      const subCities = ownCities.filter((p) => p.tile < sideLen);
      if (subCities.length > 0 && player.cash >= 10_000) {
        payment(seat, null, 10_000, "VillageCharter");
        const payout =
          15_000 * subCities.length +
          (career === "philanthropist" ? 20_000 : 0) +
          (career === "fnb_owner" ? 5_000 : 0);
        bankGrant(seat, payout, "VillageTourism");
      }
      break;
    }
    case "expandPremises": {
      const target = ownBuilt.find((p) => !p.extras?.expanded);
      const cost =
        career === "architect"
          ? 0
          : career === "broker"
            ? 15_000
            : P.expandPremisesCost;
      if (target && player.cash >= cost) {
        if (cost > 0) payment(seat, null, cost, "ExpandPremises");
        setPropExtras(target.tile, { expanded: true });
      }
      break;
    }
    case "strategicPartner": {
      const resort = ownResorts.find((p) => p.extras?.partner === undefined);
      const ally = others[0];
      if (resort && ally !== undefined) {
        setPropExtras(resort.tile, { partner: ally });
        if (career === "stock_shark") bankGrant(seat, 20_000, "PartnerBonus");
        else if (career === "logistics")
          bankGrant(seat, 10_000, "PartnerBonus");
      }
      break;
    }
    case "materialSurge": {
      setEconomy({
        materialSurgeUntilRound: state.round + P.materialSurgeRounds,
      });
      for (const s of state.turnOrder) {
        const c = careerOf(s);
        if (c === "contractor") continue;
        const partial = state.properties.some(
          (p) => p.owner === s && p.level >= 1 && p.level < 4,
        );
        if (partial) {
          const fine =
            c === "accountant"
              ? Math.max(0, P.materialSurgeDelayFine - 5_000)
              : P.materialSurgeDelayFine;
          queuePayment(s, null, fine, "MaterialSurge");
        }
      }
      break;
    }
    case "mediaPromo": {
      const target = ownProps.find((p) => !p.extras?.mediaPromo);
      const cost = career === "philanthropist" ? 0 : P.mediaPromoCost;
      if (target && player.cash >= cost) {
        if (cost > 0) payment(seat, null, cost, "MediaPromo");
        setPropExtras(target.tile, { mediaPromo: true });
      }
      break;
    }
    case "nationalGrid": {
      const target = ownResorts.find((p) => !p.extras?.nationalGrid);
      if (target) setPropExtras(target.tile, { nationalGrid: true });
      break;
    }
    case "trademarkSet": {
      const target = ownCities.find((p) => !p.extras?.trademarked);
      const cost = career === "lawyer" ? 0 : P.trademarkCost;
      if (target && player.cash >= cost) {
        if (cost > 0) payment(seat, null, cost, "Trademark");
        const country = effectiveCountry(target.tile);
        for (const prop of ownCities)
          if (effectiveCountry(prop.tile) === country)
            setPropExtras(prop.tile, { trademarked: true });
        if (career === "ai_founder") bankGrant(seat, 15_000, "TrademarkFame");
      }
      break;
    }
    case "streetFestival": {
      const bonus =
        P.streetFestivalRevenue +
        (career === "fnb_owner" ? 15_000 : 0) +
        (career === "philanthropist" ? 10_000 : 0);
      bankGrant(seat, bonus, "StreetFestival");
      break;
    }
    case "transitHub": {
      const target = ownResorts.find((p) => !p.extras?.transitHub);
      const cost = career === "logistics" ? 15_000 : P.transitHubCost;
      if (target && player.cash >= cost) {
        payment(seat, null, cost, "TransitHub");
        setPropExtras(target.tile, { transitHub: true });
      }
      break;
    }
    case "laborStrike": {
      if (career === "contractor" || career === "lawyer") break;
      setExtras(seat, { strikeUntilRound: state.round + P.strikeRounds });
      if (career !== "accountant")
        queuePayment(seat, null, P.strikeFee, "LaborStrike");
      break;
    }
    case "digitalTransform": {
      const cost = career === "ai_founder" ? 0 : P.digitalUpgradeCost;
      if (!player.extras?.digitalApp && player.cash >= cost) {
        if (cost > 0) payment(seat, null, cost, "DigitalTransform");
        setExtras(seat, { digitalApp: true });
        if (career === "banker") bankGrant(seat, 5_000, "DigitalCashback");
      }
      break;
    }
    case "globalFund": {
      const grant =
        P.globalFundGrant +
        (career === "stock_shark" ? 20_000 : 0) +
        (career === "ai_founder" ? 15_000 : 0) +
        (career === "logistics" ? 10_000 : 0);
      bankGrant(seat, grant, "GlobalFund");
      break;
    }
    case "energyCrisis": {
      for (const s of state.turnOrder) {
        const c = careerOf(s);
        if (c === "green_energy") {
          bankGrant(s, P.energyGreenBonus, "EnergyCrisisGreen");
          continue;
        }
        if (c === "accountant") continue;
        const fee = c === "contractor" ? 5_000 : P.energyCrisisFee;
        queuePayment(s, null, fee, "EnergyCrisis");
      }
      break;
    }
    case "backTax": {
      for (const s of state.turnOrder) {
        const c = careerOf(s);
        if (c === "lawyer") continue;
        const props = state.properties.filter((p) => p.owner === s);
        const billed = c === "appraiser" ? props.slice(1) : props;
        let total = billed.reduce(
          (sum, p) => sum + (p.level === 0 ? P.backTaxEmpty : P.backTaxBuilt),
          0,
        );
        if (c === "accountant") total = Math.ceil(total / 2);
        if (total > 0) queuePayment(s, null, total, "BackTax");
      }
      break;
    }
    case "urbanLockdown": {
      const side = (Math.floor(player.position / sideLen) + 2) % 4;
      setEconomy({
        lockdownSide: { side, untilRound: state.round + P.lockdownRounds },
      });
      break;
    }
    case "floodDisaster": {
      const lowSide = 0;
      for (const prop of state.properties) {
        if (
          prop.owner === null ||
          prop.level < 1 ||
          Math.floor(prop.tile / sideLen) !== lowSide ||
          isProtected(prop)
        )
          continue;
        const oc = careerOf(prop.owner);
        if (oc === "contractor") {
          bankGrant(prop.owner, 15_000, "FloodRepairContract");
          continue;
        }
        if (oc === "lawyer") continue;
        if (getPlayer(prop.owner).cash >= P.floodRepairFee)
          payment(prop.owner, null, P.floodRepairFee, "FloodDisaster");
        else
          emit({
            type: "PropertyDowngraded",
            tile: prop.tile,
            level: (prop.level - 1) as BuildLevel,
          });
        if (oc === "philanthropist") bankGrant(prop.owner, 10_000, "FloodFame");
      }
      break;
    }
    case "worldExpo": {
      if (ownResorts.length > 0 || career === "logistics") {
        const grant =
          P.worldExpoGrant +
          (career === "logistics" ? 15_000 : 0) +
          (career === "fnb_owner" ? 15_000 : 0) +
          (career === "philanthropist" ? 10_000 : 0);
        bankGrant(seat, grant, "WorldExpo");
      }
      break;
    }
    case "megaSports": {
      const side = Math.floor(player.position / sideLen);
      setEconomy({
        sportsSide: { side, untilRound: state.round + P.megaSportsRounds },
      });
      const bonus =
        P.megaSportsTourismBonus +
        (career === "fnb_owner" ? 15_000 : 0) +
        (career === "auctioneer" ? 10_000 : 0);
      bankGrant(seat, bonus, "MegaSports");
      break;
    }
    case "nationalAudit": {
      const richest = [...state.turnOrder].sort(
        (a, b) => netWorth(b) - netWorth(a),
      )[0];
      if (richest !== undefined) {
        const rc = careerOf(richest);
        if (rc !== "accountant") {
          const tax =
            rc === "lawyer"
              ? Math.ceil(P.nationalAuditTax / 2)
              : P.nationalAuditTax;
          queuePayment(richest, null, tax, "NationalAudit");
        }
      }
      for (const s of state.turnOrder) {
        const p = getPlayer(s);
        if (p.buildLoan)
          emit({
            type: "BuildLoanChanged",
            seat: s,
            loan: { ...p.buildLoan, dueLap: p.buildLoan.dueLap + 2 },
          });
        if (careerOf(s) === "banker") bankGrant(s, 10_000, "AuditCommission");
      }
      break;
    }
    case "marketFreeze": {
      setEconomy({
        marketFreezeUntilRound: state.round + P.marketFreezeRounds,
      });
      for (const s of state.turnOrder)
        if (careerOf(s) === "broker")
          bankGrant(s, P.marketFreezeBrokerRelief, "MarketFreezeRelief");
      break;
    }
    case "smartCityEra": {
      setEconomy({ smartCityEra: true });
      for (const s of state.turnOrder) {
        const highTier = state.properties.filter(
          (p) =>
            p.owner === s &&
            (p.level >= 4 ||
              Boolean(p.extras?.mall) ||
              Boolean(p.extras?.commercialComplex)),
        ).length;
        if (highTier > 0) {
          const c = careerOf(s);
          const extra =
            c === "ai_founder"
              ? 30_000
              : c === "green_energy"
                ? 20_000
                : c === "architect"
                  ? 15_000
                  : 0;
          bankGrant(s, highTier * P.smartCityDividend + extra, "SmartCityEra");
        }
      }
      break;
    }
    default: {
      const _exhaustive: never = card;
      void _exhaustive;
    }
  }
}
