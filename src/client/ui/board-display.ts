import {
  boardSizeOf,
  type CountryMapId,
  chanceVariant,
  DEFAULT_COUNTRY_MAP,
  ECONOMY,
  getBoard,
  getCountryMap,
  getCountryTileName,
  getTileLandPrice,
  type Tile,
} from "../../shared/board/index.js";
import {
  boardRule,
  economyRule,
  type GameConfig,
  type PublicState,
  type Seat,
} from "../../shared/engine/index.js";
import { getLocale, translate } from "../i18n.js";

/** Eight distinct, high-contrast player colours for 2-8 player matches. */
export const PLAYER_COLORS = [
  "#cf3b2a", // 0 Coral Red
  "#1f6cd1", // 1 Ocean Blue
  "#8448bf", // 2 Royal Violet
  "#1e8453", // 3 Emerald Green
  "#d98714", // 4 Amber Gold
  "#0e8f9c", // 5 Teal Cyan
  "#c93878", // 6 Rose Magenta
  "#4c53a8", // 7 Indigo Slate
] as const;

export const PLAYER_LABELS = [
  "Corail",
  "Océan",
  "Lavande",
  "Forêt",
  "Ambre",
  "Lagon",
  "Rubis",
  "Indigo",
] as const;

/** Eight stylized 3D character figurines, one per seat. */
export const PLAYER_TOKENS = [
  { id: "tycoon", vi: "Tỷ Phú", en: "Tycoon", fr: "Magnat" },
  { id: "captain", vi: "Cơ Trưởng", en: "Sky Captain", fr: "Pilote" },
  { id: "empress", vi: "Nữ Hoàng", en: "Empress", fr: "Impératrice" },
  { id: "explorer", vi: "Thám Hiểm", en: "Explorer", fr: "Explorateur" },
  { id: "chef", vi: "Đầu Bếp", en: "Master Chef", fr: "Grand Chef" },
  { id: "admiral", vi: "Thuyền Trưởng", en: "Sea Admiral", fr: "Amiral" },
  { id: "idol", vi: "Ngôi Sao", en: "Pop Idol", fr: "Étoile Pop" },
  { id: "astronaut", vi: "Phi Hành Gia", en: "Astronaut", fr: "Astronaute" },
] as const;

export type PlayerTokenId = (typeof PLAYER_TOKENS)[number]["id"];

export function playerTokenName(seat: Seat): string {
  const token = PLAYER_TOKENS[seat] ?? PLAYER_TOKENS[0];
  return translate(token.fr, token.en, token.vi);
}

// Six vivid hues spread around the wheel and two muted concrete tones, so
// groups stay apart even as the light tints printed on the board.
export const REGION_COLORS = {
  A: "#5b8fd9",
  B: "#ec8a3c",
  C: "#5fb56c",
  D: "#8a84ad",
  E: "#a9876f",
  F: "#e6c033",
  G: "#3fb5ad",
  H: "#dc72bd",
  I: "#e06556",
  J: "#3ca4d9",
  K: "#8abf45",
  L: "#6672cc",
} as const;

export const TILE_NAMES = getCountryMap("world").tileNames.fr;
export const LEVEL_NAMES = [
  "Terrain",
  "1 maison",
  "2 maisons",
  "3 maisons",
  "Hôtel",
  "Monument",
] as const;
const ENGLISH_LEVEL_NAMES = [
  "Land",
  "1 house",
  "2 houses",
  "3 houses",
  "Hotel",
  "Landmark",
] as const;
const VIETNAMESE_LEVEL_NAMES = [
  "Đất nền",
  "1 nhà",
  "2 nhà",
  "3 nhà",
  "Khách sạn",
  "Kỳ quan",
] as const;

const LEGACY_TILE_NAMES = [
  "Départ",
  "Roubaix",
  "Saint-Étienne",
  "Surprise",
  "Grenade",
  "Côte d’Azur",
  "Valence",
  "Séville",
  "Île paisible",
  "Porto",
  "Lisbonne",
  "Rome",
  "Chypre",
  "Milan",
  "Surprise",
  "Berlin",
  "Championnat",
  "Prague",
  "Vienne",
  "Surprise",
  "Londres",
  "Dubaï",
  "Montréal",
  "New York",
  "Grand voyage",
  "Sydney",
  "Singapour",
  "Séoul",
  "Bali",
  "Impôts",
  "Osaka",
  "Tokyo",
] as const;
const LEGACY_ENGLISH_TILE_NAMES = [
  "Start",
  "Roubaix",
  "Saint-Étienne",
  "Chance",
  "Granada",
  "French Riviera",
  "Valencia",
  "Seville",
  "Island",
  "Porto",
  "Lisbon",
  "Rome",
  "Cyprus",
  "Milan",
  "Chance",
  "Berlin",
  "Championship",
  "Prague",
  "Vienna",
  "Chance",
  "London",
  "Dubai",
  "Montréal",
  "New York",
  "World tour",
  "Sydney",
  "Singapore",
  "Seoul",
  "Bali",
  "Taxes",
  "Osaka",
  "Tokyo",
] as const;

type BoardConfig = Pick<GameConfig, "boardRule" | "boardSize" | "countryMap">;

export function resolvedCountryMap(config?: BoardConfig): CountryMapId {
  return config?.countryMap ?? DEFAULT_COUNTRY_MAP;
}

export function tileName(index: number, config?: BoardConfig): string {
  const legacy = config !== undefined && boardRule(config) === "legacy";
  if (legacy) {
    const legacyTile = getBoard("legacy")[index];
    if (legacyTile?.kind === "chance") {
      return chanceVariant(legacyTile) === "fortune"
        ? translate("Destin", "Fortune", "Khí Vận")
        : translate("Chance", "Chance", "Cơ Hội");
    }
    return translate(
      LEGACY_TILE_NAMES[index] ?? "",
      LEGACY_ENGLISH_TILE_NAMES[index] ?? "",
      LEGACY_ENGLISH_TILE_NAMES[index] ?? "",
    );
  }
  const size = boardSizeOf(config);
  return translate(
    getCountryTileName(config?.countryMap, index, "fr", size),
    getCountryTileName(config?.countryMap, index, "en", size),
    getCountryTileName(config?.countryMap, index, "vi", size),
  );
}

export function levelName(level: number): string {
  return translate(
    LEVEL_NAMES[level] ?? "",
    ENGLISH_LEVEL_NAMES[level] ?? "",
    VIETNAMESE_LEVEL_NAMES[level] ?? "",
  );
}

export const TILE_ICONS: Record<string, string> = {
  start: "↗",
  island: "☀",
  championship: "★",
  "world-tour": "✈",
  chance: "?",
  tax: "¤",
  resort: "☂",
  city: "⌂",
};

export function tileIcon(tile: Tile | undefined): string {
  if (!tile) return "";
  if (tile.kind === "chance") {
    return chanceVariant(tile) === "fortune" ? "✦" : "?";
  }
  return TILE_ICONS[tile.kind] ?? "";
}

export function tileColor(index: number, config?: BoardConfig) {
  const tile = getBoard(config)[index];
  const map = getCountryMap(config?.countryMap);
  return tile.kind === "city"
    ? map.regionColors[tile.country]
    : tile.kind === "resort"
      ? "#4aa9bd"
      : tile.kind === "chance"
        ? chanceVariant(tile) === "fortune"
          ? "#2c6fa8"
          : "#d9622b"
        : "#68b59a";
}

/** Land price under the match's frozen rules; new rooms use the reference grid. */
export function tilePrice(
  index: number,
  state: Pick<PublicState, "config"> | null = null,
) {
  const tile = getBoard(state?.config)[index];
  return tile.kind === "city"
    ? getTileLandPrice(
        tile.index,
        state ? economyRule(state.config) : "reference",
        state ? state.config : "country",
      )
    : tile.kind === "resort"
      ? ECONOMY.resortPrice
      : null;
}

export function tilePosition(index: number): [number, number] {
  const step = 1.08;
  if (index <= 8) return [(index - 4) * step, 4 * step];
  if (index <= 16) return [4 * step, (12 - index) * step];
  if (index <= 24) return [(20 - index) * step, -4 * step];
  return [-4 * step, (index - 28) * step];
}

export function pawnOffset(seat: Seat): [number, number] {
  const col = (seat % 4) - 1.5;
  const row = seat < 4 ? -0.18 : 0.18;
  return [col * 0.13, row];
}

/** Exact amount with grouped digits (1 800 000), for balances players track. */
export function fullMoney(value: number) {
  const locale = getLocale();
  return new Intl.NumberFormat(
    locale === "fr" ? "fr-FR" : locale === "vi" ? "vi-VN" : "en-GB",
    {
      maximumFractionDigits: 0,
    },
  ).format(value);
}

export function money(value: number) {
  const locale = getLocale() === "fr" ? "fr-CH" : "en-GB";
  if (Math.abs(value) >= 1_000_000)
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value / 1_000_000)} M`;
  if (Math.abs(value) >= 1000)
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value / 1000)} k`;
  return new Intl.NumberFormat(locale).format(value);
}
