import type { Seat } from "../../shared/engine/index.js";
import {
  type Appearance,
  AppearanceSchema,
} from "../../shared/protocol/index.js";

// Kept apart from skins.ts so the lobby resolves a look without loading the
// outfit table, which only the 3D scene and the studio need.

export const CLASSIC_COUNT = 50;
export const STANDALONE_MODEL_IDS = [
  "judgeman",
  "rengoku",
  "inosuke",
  "miwa",
  "yuji",
] as const;
export type StandaloneModelId = (typeof STANDALONE_MODEL_IDS)[number];

export const MODEL_IDS = [
  "calico",
  "scholar",
  "indigo",
  "tangerine",
  "mint",
  "ruby",
  "sun",
  "guardian",
  "lion",
  ...STANDALONE_MODEL_IDS,
] as const;
export type ModelId = (typeof MODEL_IDS)[number];

export function isStandaloneModel(model: ModelId): model is StandaloneModelId {
  return (STANDALONE_MODEL_IDS as readonly string[]).includes(model);
}

export function defaultAppearance(seat: Seat): Appearance {
  return {
    skin: CLASSIC_COUNT + seat,
    gender: seat === 2 || seat === 6 ? "female" : "male",
  };
}

/** The miniature this look uses, or undefined for a built classic outfit. */
export function modelOf(appearance: Appearance): ModelId | undefined {
  return MODEL_IDS[appearance.skin - CLASSIC_COUNT];
}

export function isAppearance(value: unknown): value is Appearance {
  return AppearanceSchema.safeParse(value).success;
}
