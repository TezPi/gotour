import { z } from "zod";
import {
  type BoardRule,
  type ChanceRule,
  COUNTRY_MAP_IDS,
  DEFAULT_BOARD_SIZE,
  DEFAULT_COUNTRY_MAP,
  type EconomyRule,
  MAX_BOARD_SIZE,
  type WorldTourRule,
} from "../board/index.js";
import type {
  Action,
  BotDifficulty,
  GameEvent,
  PublicState,
  Seat,
} from "../engine/index.js";
import { CAREERS, EXTRA_RULES, PLAYGROUND_CARDS } from "../engine/types.js";
import type { DiceCommitment, DiceProof } from "../randomness/types.js";
import type { RoomDiagnostics } from "./room-diagnostics.js";

// Version 11 adds character appearance (gender + skin) per seat; version 10
// added the public PurchaseUnaffordable notice; version 9 added per-bot lobby
// choices and frozen player difficulty. Stale clients reload.
// Version 15 adds savings circle bids to the optional Playground rules.
// Version 16 adds bank cash loans, early repayment and unsecured tier-S loans.
// Version 17 expands Career cards to 20 professions with active 3-round skills.
// Version 18 adds 8 San Choi rules and the 50-card San Choi event/policy deck.
// Version 19 adds ten modelled city maps to the room configuration.
export const PROTOCOL_VERSION = 19;
export const RoomCodeSchema = z
  .string()
  .regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
export const NameSchema = z.string().trim().min(1).max(24);
export const SeatSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);
/** Cosmetic only: never read by the engine, so it may change during a match. */
export const SKIN_COUNT = 59;
export const GENDERS = ["male", "female"] as const;
export const AppearanceSchema = z
  .object({
    gender: z.enum(GENDERS),
    skin: z
      .number()
      .int()
      .min(0)
      .max(SKIN_COUNT - 1),
  })
  .strict();
export type Appearance = z.infer<typeof AppearanceSchema>;
export const BoardSizeSchema = z.union([
  z.literal(32),
  z.literal(40),
  z.literal(48),
]);
export const RoomConfigSchema = z
  .object({
    countryMap: z.enum(COUNTRY_MAP_IDS).default(DEFAULT_COUNTRY_MAP),
    maxPlayers: z.number().int().min(2).max(8).default(4),
    boardSize: BoardSizeSchema.default(DEFAULT_BOARD_SIZE),
    startingCash: z.number().int().min(0).max(10_000_000).default(2_000_000),
    startSalary: z.number().int().min(0).max(1_000_000).default(400_000),
    roundLimit: z.number().int().min(1).max(10_000).default(10_000),
    timeLimitMinutes: z.number().int().min(15).nullable().default(120),
    festivalCount: z.number().int().min(0).max(20).default(3),
    lineMonopoly: z.boolean().default(true),
    tripleMonopoly: z.boolean().default(true),
    resortMonopoly: z.boolean().default(false),
    hotelsDirectly: z.boolean().default(false),
    extraRollOnDouble: z.boolean().default(true),
    tripleDoubleToIsland: z.boolean().default(true),
    botCanBuild: z.boolean().default(true),
    botDifficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
    giftCanBankrupt: z.boolean().default(true),
    cardDeck: z.enum(["classic", "reworked", "cotyphu"]).default("classic"),
    constructionLoans: z.boolean().default(false),
    extraRules: z
      .array(z.enum(EXTRA_RULES))
      .max(EXTRA_RULES.length)
      .default([]),
    playgroundCards: z
      .array(z.enum(PLAYGROUND_CARDS))
      .max(PLAYGROUND_CARDS.length)
      .optional(),
    enabledCareers: z.array(z.enum(CAREERS)).max(CAREERS.length).optional(),
    decisionSeconds: z.number().int().min(10).max(60).default(30),
    randomnessMode: z.enum(["secure", "drand"]).default("secure"),
  })
  .strict();
export type RoomConfig = z.infer<typeof RoomConfigSchema>;
export const CreateRoomSchema = z
  .object({
    name: NameSchema,
    config: RoomConfigSchema.optional(),
    /** Server bots seated after the creator (0 to maxPlayers - 1). */
    bots: z.number().int().min(0).max(7).default(0),
  })
  .strict()
  .refine(
    (data) => data.bots <= (data.config?.maxPlayers ?? 4) - 1,
    "Too many bots for the room size",
  );
export const JoinRoomSchema = z.object({ name: NameSchema }).strict();

const seat = SeatSchema;
/** A waiting member's public id: random, and never a capability. */
export const MemberIdSchema = z.string().regex(/^[a-f0-9]{16}$/);
const tile = z
  .number()
  .int()
  .min(0)
  .max(MAX_BOARD_SIZE - 1);
const level = z.number().int().min(0).max(5);
export const ActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("RequestPause") }).strict(),
  z.object({ type: z.literal("VotePause"), accept: z.boolean() }).strict(),
  z.object({ type: z.literal("ResumeGame") }).strict(),
  z.object({ type: z.literal("Roll") }).strict(),
  z.object({ type: z.literal("PayIsland") }).strict(),
  z.object({ type: z.literal("UseEscapeCard") }).strict(),
  z.object({ type: z.literal("Decline") }).strict(),
  z.object({ type: z.literal("Buyout") }).strict(),
  z.object({ type: z.literal("Travel"), tile }).strict(),
  z.object({ type: z.literal("Sell"), tile }).strict(),
  z.object({ type: z.literal("ChooseHost"), tile }).strict(),
  z.object({ type: z.literal("ChooseTarget"), tile }).strict(),
  z.object({ type: z.literal("Buy"), level }).strict(),
  z
    .object({
      type: z.literal("Build"),
      level,
      loan: z.literal(true).optional(),
    })
    .strict(),
  z.object({ type: z.literal("Refinance") }).strict(),
  z.object({ type: z.literal("TakeBankLoan"), tile: tile.nullable() }).strict(),
  z.object({ type: z.literal("RepayLoan") }).strict(),
  z.object({ type: z.literal("BuyBond") }).strict(),
  z
    .object({
      type: z.literal("Propose"),
      to: SeatSchema,
      offer: z.discriminatedUnion("type", [
        z.object({ type: z.literal("loan"), tile }).strict(),
        z.object({ type: z.literal("venture"), tile }).strict(),
        z.object({ type: z.literal("lease"), tile }).strict(),
        z.object({ type: z.literal("alliance") }).strict(),
      ]),
    })
    .strict(),
  z.object({ type: z.literal("AcceptOffer") }).strict(),
  z.object({ type: z.literal("Bid") }).strict(),
  z.object({ type: z.literal("AuctionProperty"), tile }).strict(),
  z.object({ type: z.literal("SellBond") }).strict(),
  z.object({ type: z.literal("Deposit") }).strict(),
  z.object({ type: z.literal("Withdraw") }).strict(),
  z.object({ type: z.literal("Venture") }).strict(),
  z
    .object({
      type: z.literal("BuyCover"),
      cover: z.enum(["disaster", "default"]),
    })
    .strict(),
  z.object({ type: z.literal("CommunityService") }).strict(),
  z.object({ type: z.literal("Chapter11") }).strict(),
  z.object({ type: z.literal("BuildMall") }).strict(),
  z
    .object({
      type: z.literal("Reclassify"),
      country: z.string().regex(/^[A-L]$/),
    })
    .strict(),
  z
    .object({ type: z.literal("ChooseCareer"), career: z.enum(CAREERS) })
    .strict(),
  z
    .object({
      type: z.literal("UseCareerSkill"),
      tile: tile.optional(),
      target: SeatSchema.optional(),
      delta: z
        .union([z.literal(-2), z.literal(-1), z.literal(1), z.literal(2)])
        .optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("PlaygroundEstate"),
      kind: z.enum(["homestay", "heritage", "compound", "zone"]),
      tile,
    })
    .strict(),
  z.object({ type: z.literal("TakeHotLoan") }).strict(),
  z.object({ type: z.literal("DrawPlaygroundCard") }).strict(),
  z
    .object({
      type: z.literal("UseRentCard"),
      card: z.enum(["Guardian Angel", "Coupon", "CtpInsurance"]),
    })
    .strict(),
  z.object({ type: z.literal("ChoosePlayer"), seat: SeatSchema }).strict(),
  z
    .object({
      type: z.literal("ChooseCard"),
      index: z.number().int().min(0).max(1),
    })
    .strict(),
]);
const id = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w-]+$/);
export const ClientMessageSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("sync"),
      lastSeq: z.number().int().nonnegative().nullable(),
    })
    .strict(),
  z
    .object({
      type: z.literal("intent"),
      id,
      atSeq: z.number().int().nonnegative(),
      action: ActionSchema,
      seat: seat.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("lobby"),
      id,
      op: z.discriminatedUnion("type", [
        z.object({ type: z.literal("start"), fillBots: z.boolean() }).strict(),
        z
          .object({ type: z.literal("settings"), config: RoomConfigSchema })
          .strict(),
        z.object({ type: z.literal("add-bot"), seat }).strict(),
        z.object({ type: z.literal("remove-bot"), seat }).strict(),
        z
          .object({
            type: z.literal("bot-difficulty"),
            seat,
            difficulty: z.enum(["easy", "medium", "hard"]),
          })
          .strict(),
        z
          .object({ type: z.literal("add-local"), seat, name: NameSchema })
          .strict(),
        z.object({ type: z.literal("remove-local"), seat }).strict(),
        z.object({ type: z.literal("transfer-host"), seat }).strict(),
        z.object({ type: z.literal("lock"), locked: z.boolean() }).strict(),
        z.object({ type: z.literal("admit"), member: MemberIdSchema }).strict(),
        z.object({ type: z.literal("deny"), member: MemberIdSchema }).strict(),
        z
          .object({
            type: z.literal("replace-bot"),
            member: MemberIdSchema,
            seat,
          })
          .strict(),
        z.object({ type: z.literal("return-to-lobby") }).strict(),
      ]),
    })
    .strict(),
  z.object({ type: z.literal("ping"), t: z.number().finite() }).strict(),
  z.object({ type: z.literal("debug-info") }).strict(),
  z
    .object({
      type: z.literal("appearance"),
      seat,
      appearance: AppearanceSchema,
    })
    .strict(),
]);
/**
 * Room operations. The room leader (`hostSeat`) owns all of them except the
 * local-player pair: any seated device may add a player sharing its screen,
 * and remove that player again. `start` with `fillBots` seats bots in every
 * empty place; without it, the room starts with its occupied seats (two or
 * more). `start`, `settings`, the bot pair and the local pair are lobby-only;
 * `replace-bot` needs a match in progress and `return-to-lobby` a match.
 */
export type LobbyOp =
  | { type: "start"; fillBots: boolean }
  | { type: "settings"; config: RoomConfig }
  | { type: "add-bot"; seat: Seat }
  | { type: "remove-bot"; seat: Seat }
  | { type: "bot-difficulty"; seat: Seat; difficulty: BotDifficulty }
  | { type: "add-local"; seat: Seat; name: string }
  | { type: "remove-local"; seat: Seat }
  | { type: "transfer-host"; seat: Seat }
  | { type: "lock"; locked: boolean }
  | { type: "admit"; member: string }
  | { type: "deny"; member: string }
  | { type: "replace-bot"; member: string; seat: Seat }
  | { type: "return-to-lobby" };
export type ClientMessage =
  | { type: "sync"; lastSeq: number | null }
  | {
      type: "intent";
      id: string;
      atSeq: number;
      action: Action;
      /** A local player's seat on this device; the device's own seat if absent. */
      seat?: Seat;
    }
  | { type: "lobby"; id: string; op: LobbyOp }
  | { type: "ping"; t: number }
  | { type: "debug-info" }
  /**
   * A seated device dresses its own seat or one of its local players. No id
   * and no ack: the lobby broadcast confirms it, and controls never wait.
   */
  | { type: "appearance"; seat: Seat; appearance: Appearance };

/** `seat` is null for someone who joined a waiting room instead of a place. */
export type RoomCredentials = {
  roomCode: string;
  seat: Seat | null;
  token: string;
};
export type LobbySeat = {
  seat: Seat;
  name: string;
  control: "human" | "bot" | null;
  /** Only bots carry an individual level; missing fields use room config. */
  botDifficulty?: BotDifficulty;
  online: boolean;
  /** A local player shares this seat's device and screen. */
  controller: Seat | null;
  /** Omitted until the player chooses; clients then show the seat's default. */
  appearance?: Appearance;
};
/**
 * Someone without a place: they joined during a match, found every place
 * taken, or wait for the leader to admit them into a locked room.
 */
export type LobbyMember = {
  id: string;
  name: string;
  approved: boolean;
  online: boolean;
};
export type LobbyState = {
  roomCode: string;
  /** The room leader's seat. The leader can hand the role to another person. */
  hostSeat: Seat;
  /** A locked room holds new arrivals until the leader admits them. */
  locked: boolean;
  waiting: LobbyMember[];
  status: "lobby" | "playing" | "finished";
  config: RoomConfig;
  readonly boardRule: BoardRule;
  readonly economyRule: EconomyRule;
  readonly hotelPurchaseRule: "staged-hotels" | "legacy-lap";
  readonly sellBackPercent: 50 | 100;
  /** Omitted by older servers; those rooms end a forced sale at zero cash. */
  readonly sellBeyondDebt?: boolean;
  readonly worldTourRule: WorldTourRule;
  readonly fourResortRent: boolean;
  readonly buildAfterBuyout: boolean;
  /** Omitted by older servers; those rooms retain their original Chance deck. */
  readonly escapeCard?: boolean;
  readonly chanceRule: ChanceRule;
  /** Omitted by older servers; those rooms pay a flat salary on every crossing. */
  readonly startLandingBonus?: boolean;
  /** Omitted by older servers; existing rooms keep their recorded shuffled order. */
  readonly turnOrderRule?: "clockwise" | "shuffled";
  /** Omitted by older servers; existing rooms keep their original festival draw. */
  readonly festivalDistribution?: "spread" | "random";
  /** Omitted by older servers; those rooms retain their economy's festival rule. */
  readonly resortFestivals?: boolean;
  seats: LobbySeat[];
};
export type RandomnessStatus = {
  status: "committed" | "waiting" | "error" | "resolved";
  commitment?: DiceCommitment;
  proof?: DiceProof;
  message?: string;
};
export type ServerMessage =
  | {
      type: "welcome";
      protocolVersion: number;
      roomDebugVersion?: number;
      /** A seated device has a seat; a waiting member has an id instead. */
      you: { seat: Seat | null; member: string | null };
      seq: number;
      snapshot: PublicState | null;
      lobby: LobbyState;
      randomness: RandomnessStatus | null;
    }
  | {
      type: "events";
      fromSeq: number;
      toSeq: number;
      events: readonly GameEvent[];
      proofs?: { seq: number; proof: DiceProof }[];
    }
  | { type: "ack"; id: string }
  | { type: "reject"; id: string; reason: string; message?: string }
  | { type: "lobby"; lobby: LobbyState }
  | { type: "presence"; seat: Seat; status: "online" | "away" | "bot" }
  | ({ type: "randomness" } & RandomnessStatus)
  | { type: "pong"; t: number; serverNow: number }
  | { type: "room-diagnostics"; value: RoomDiagnostics };
