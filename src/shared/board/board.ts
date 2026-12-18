import {
  BOARD_SIZES,
  type BoardRule,
  type BoardSize,
  type ChanceTile,
  type ChanceVariant,
  type CityTile,
  COUNTRY_IDS,
  type CountryId,
  DEFAULT_BOARD_SIZE,
  EXPANDED_COUNTRY_IDS,
  type ResortTile,
  type Tile,
} from "./types.js";

export const BOARD_SIZE = 32;

// One colour group per country, laid out like the classic tour board: each side
// keeps its groups together around a resort, a Chance/Fortune square or the tax office.
export const BOARD: readonly Tile[] = [
  { kind: "start", index: 0 },
  { kind: "city", index: 1, country: "A", city: 1, side: 1 },
  { kind: "city", index: 2, country: "A", city: 2, side: 1 },
  { kind: "city", index: 3, country: "A", city: 3, side: 1 },
  { kind: "resort", index: 4, resort: 1, side: 1 },
  { kind: "city", index: 5, country: "B", city: 1, side: 1 },
  { kind: "city", index: 6, country: "B", city: 2, side: 1 },
  { kind: "city", index: 7, country: "B", city: 3, side: 1 },
  { kind: "island", index: 8 },
  { kind: "city", index: 9, country: "C", city: 1, side: 2 },
  { kind: "city", index: 10, country: "C", city: 2, side: 2 },
  { kind: "city", index: 11, country: "C", city: 3, side: 2 },
  { kind: "chance", index: 12, variant: "chance" },
  { kind: "city", index: 13, country: "D", city: 1, side: 2 },
  { kind: "resort", index: 14, resort: 2, side: 2 },
  { kind: "city", index: 15, country: "D", city: 2, side: 2 },
  { kind: "championship", index: 16 },
  { kind: "city", index: 17, country: "E", city: 1, side: 3 },
  { kind: "resort", index: 18, resort: 3, side: 3 },
  { kind: "city", index: 19, country: "E", city: 2, side: 3 },
  { kind: "chance", index: 20, variant: "fortune" },
  { kind: "city", index: 21, country: "F", city: 1, side: 3 },
  { kind: "city", index: 22, country: "F", city: 2, side: 3 },
  { kind: "city", index: 23, country: "F", city: 3, side: 3 },
  { kind: "world-tour", index: 24 },
  { kind: "resort", index: 25, resort: 4, side: 4 },
  { kind: "city", index: 26, country: "G", city: 1, side: 4 },
  { kind: "city", index: 27, country: "G", city: 2, side: 4 },
  { kind: "chance", index: 28, variant: "chance" },
  { kind: "city", index: 29, country: "H", city: 1, side: 4 },
  { kind: "tax", index: 30 },
  { kind: "city", index: 31, country: "H", city: 2, side: 4 },
] satisfies readonly Tile[];

/** Expanded 40-tile board (9 lots per side: 28 cities + 4 resorts = 32 landmarks). */
export const BOARD_40: readonly Tile[] = [
  { kind: "start", index: 0 },
  { kind: "city", index: 1, country: "A", city: 1, side: 1 },
  { kind: "city", index: 2, country: "A", city: 2, side: 1 },
  { kind: "city", index: 3, country: "A", city: 3, side: 1 },
  { kind: "resort", index: 4, resort: 1, side: 1 },
  { kind: "city", index: 5, country: "I", city: 1, side: 1 },
  { kind: "city", index: 6, country: "I", city: 2, side: 1 },
  { kind: "city", index: 7, country: "B", city: 1, side: 1 },
  { kind: "city", index: 8, country: "B", city: 2, side: 1 },
  { kind: "city", index: 9, country: "B", city: 3, side: 1 },
  { kind: "island", index: 10 },
  { kind: "city", index: 11, country: "C", city: 1, side: 2 },
  { kind: "city", index: 12, country: "C", city: 2, side: 2 },
  { kind: "city", index: 13, country: "C", city: 3, side: 2 },
  { kind: "chance", index: 14, variant: "chance" },
  { kind: "city", index: 15, country: "J", city: 1, side: 2 },
  { kind: "city", index: 16, country: "J", city: 2, side: 2 },
  { kind: "resort", index: 17, resort: 2, side: 2 },
  { kind: "city", index: 18, country: "D", city: 1, side: 2 },
  { kind: "city", index: 19, country: "D", city: 2, side: 2 },
  { kind: "championship", index: 20 },
  { kind: "city", index: 21, country: "E", city: 1, side: 3 },
  { kind: "city", index: 22, country: "E", city: 2, side: 3 },
  { kind: "resort", index: 23, resort: 3, side: 3 },
  { kind: "city", index: 24, country: "K", city: 1, side: 3 },
  { kind: "city", index: 25, country: "K", city: 2, side: 3 },
  { kind: "chance", index: 26, variant: "fortune" },
  { kind: "city", index: 27, country: "F", city: 1, side: 3 },
  { kind: "city", index: 28, country: "F", city: 2, side: 3 },
  { kind: "city", index: 29, country: "F", city: 3, side: 3 },
  { kind: "world-tour", index: 30 },
  { kind: "resort", index: 31, resort: 4, side: 4 },
  { kind: "city", index: 32, country: "G", city: 1, side: 4 },
  { kind: "city", index: 33, country: "G", city: 2, side: 4 },
  { kind: "chance", index: 34, variant: "chance" },
  { kind: "city", index: 35, country: "L", city: 1, side: 4 },
  { kind: "city", index: 36, country: "L", city: 2, side: 4 },
  { kind: "city", index: 37, country: "H", city: 1, side: 4 },
  { kind: "tax", index: 38 },
  { kind: "city", index: 39, country: "H", city: 2, side: 4 },
] satisfies readonly Tile[];

/** Grand 48-tile board (11 lots per side: 35 cities + 4 resorts = 39 landmarks). */
export const BOARD_48: readonly Tile[] = [
  { kind: "start", index: 0 },
  { kind: "city", index: 1, country: "A", city: 1, side: 1 },
  { kind: "city", index: 2, country: "A", city: 2, side: 1 },
  { kind: "city", index: 3, country: "A", city: 3, side: 1 },
  { kind: "resort", index: 4, resort: 1, side: 1 },
  { kind: "city", index: 5, country: "I", city: 1, side: 1 },
  { kind: "city", index: 6, country: "I", city: 2, side: 1 },
  { kind: "city", index: 7, country: "I", city: 3, side: 1 },
  { kind: "chance", index: 8, variant: "chance" },
  { kind: "city", index: 9, country: "B", city: 1, side: 1 },
  { kind: "city", index: 10, country: "B", city: 2, side: 1 },
  { kind: "city", index: 11, country: "B", city: 3, side: 1 },
  { kind: "island", index: 12 },
  { kind: "city", index: 13, country: "C", city: 1, side: 2 },
  { kind: "city", index: 14, country: "C", city: 2, side: 2 },
  { kind: "city", index: 15, country: "C", city: 3, side: 2 },
  { kind: "chance", index: 16, variant: "fortune" },
  { kind: "city", index: 17, country: "J", city: 1, side: 2 },
  { kind: "city", index: 18, country: "J", city: 2, side: 2 },
  { kind: "city", index: 19, country: "J", city: 3, side: 2 },
  { kind: "resort", index: 20, resort: 2, side: 2 },
  { kind: "city", index: 21, country: "D", city: 1, side: 2 },
  { kind: "city", index: 22, country: "D", city: 2, side: 2 },
  { kind: "city", index: 23, country: "D", city: 3, side: 2 },
  { kind: "championship", index: 24 },
  { kind: "city", index: 25, country: "E", city: 1, side: 3 },
  { kind: "city", index: 26, country: "E", city: 2, side: 3 },
  { kind: "city", index: 27, country: "E", city: 3, side: 3 },
  { kind: "resort", index: 28, resort: 3, side: 3 },
  { kind: "city", index: 29, country: "K", city: 1, side: 3 },
  { kind: "city", index: 30, country: "K", city: 2, side: 3 },
  { kind: "city", index: 31, country: "K", city: 3, side: 3 },
  { kind: "chance", index: 32, variant: "chance" },
  { kind: "city", index: 33, country: "F", city: 1, side: 3 },
  { kind: "city", index: 34, country: "F", city: 2, side: 3 },
  { kind: "city", index: 35, country: "F", city: 3, side: 3 },
  { kind: "world-tour", index: 36 },
  { kind: "resort", index: 37, resort: 4, side: 4 },
  { kind: "city", index: 38, country: "G", city: 1, side: 4 },
  { kind: "city", index: 39, country: "G", city: 2, side: 4 },
  { kind: "city", index: 40, country: "G", city: 3, side: 4 },
  { kind: "chance", index: 41, variant: "fortune" },
  { kind: "city", index: 42, country: "L", city: 1, side: 4 },
  { kind: "city", index: 43, country: "L", city: 2, side: 4 },
  { kind: "city", index: 44, country: "L", city: 3, side: 4 },
  { kind: "city", index: 45, country: "H", city: 1, side: 4 },
  { kind: "tax", index: 46 },
  { kind: "city", index: 47, country: "H", city: 2, side: 4 },
] satisfies readonly Tile[];

/** Original production layout. Tile indices in an existing save never move. */
export const LEGACY_BOARD: readonly Tile[] = [
  { kind: "start", index: 0 },
  { kind: "city", index: 1, country: "A", city: 1, side: 1 },
  { kind: "city", index: 2, country: "A", city: 2, side: 1 },
  { kind: "chance", index: 3, variant: "chance" },
  { kind: "city", index: 4, country: "B", city: 1, side: 1 },
  { kind: "resort", index: 5, resort: 1, side: 1 },
  { kind: "city", index: 6, country: "B", city: 2, side: 1 },
  { kind: "city", index: 7, country: "B", city: 3, side: 1 },
  { kind: "island", index: 8 },
  { kind: "city", index: 9, country: "C", city: 1, side: 2 },
  { kind: "city", index: 10, country: "C", city: 2, side: 2 },
  { kind: "city", index: 11, country: "C", city: 3, side: 2 },
  { kind: "resort", index: 12, resort: 2, side: 2 },
  { kind: "city", index: 13, country: "D", city: 1, side: 2 },
  { kind: "chance", index: 14, variant: "fortune" },
  { kind: "city", index: 15, country: "D", city: 2, side: 2 },
  { kind: "championship", index: 16 },
  { kind: "city", index: 17, country: "E", city: 1, side: 3 },
  { kind: "city", index: 18, country: "E", city: 2, side: 3 },
  { kind: "chance", index: 19, variant: "chance" },
  { kind: "city", index: 20, country: "E", city: 3, side: 3 },
  { kind: "resort", index: 21, resort: 3, side: 3 },
  { kind: "city", index: 22, country: "F", city: 1, side: 3 },
  { kind: "city", index: 23, country: "F", city: 2, side: 3 },
  { kind: "world-tour", index: 24 },
  { kind: "city", index: 25, country: "G", city: 1, side: 4 },
  { kind: "city", index: 26, country: "G", city: 2, side: 4 },
  { kind: "city", index: 27, country: "G", city: 3, side: 4 },
  { kind: "resort", index: 28, resort: 4, side: 4 },
  { kind: "tax", index: 29 },
  { kind: "city", index: 30, country: "H", city: 1, side: 4 },
  { kind: "city", index: 31, country: "H", city: 2, side: 4 },
] satisfies readonly Tile[];

export type BoardSelector =
  | BoardRule
  | { readonly boardRule?: BoardRule; readonly boardSize?: BoardSize };

export function isBoardSize(value: unknown): value is BoardSize {
  return (
    typeof value === "number" &&
    (BOARD_SIZES as readonly number[]).includes(value)
  );
}

export function boardSizeOf(selector?: BoardSelector): BoardSize {
  if (!selector || typeof selector === "string") return DEFAULT_BOARD_SIZE;
  if (selector.boardRule === "legacy") return DEFAULT_BOARD_SIZE;
  return isBoardSize(selector.boardSize)
    ? selector.boardSize
    : DEFAULT_BOARD_SIZE;
}

/** Suggested board size based on participant count (manual override always allowed). */
export function recommendedBoardSize(maxPlayers: number): BoardSize {
  if (maxPlayers >= 7) return 48;
  if (maxPlayers >= 5) return 40;
  return 32;
}

/** Total buyable locations (cities + resorts) for a given board size. */
export function boardLandmarkCount(size: BoardSize): number {
  const board = getBoard({ boardRule: "country", boardSize: size });
  return board.filter((tile) => isCityTile(tile) || isResortTile(tile)).length;
}

/** An absent marker on a config is a production save, not a new board. */
export function getBoard(selector: BoardSelector = "country"): readonly Tile[] {
  const rule =
    typeof selector === "string" ? selector : (selector.boardRule ?? "legacy");
  if (rule === "legacy") return LEGACY_BOARD;
  const size = boardSizeOf(selector);
  if (size === 40) return BOARD_40;
  if (size === 48) return BOARD_48;
  return BOARD;
}

export function getBoardCountryIds(
  selector: BoardSelector = "country",
): readonly CountryId[] {
  return boardSizeOf(selector) === 32 ? COUNTRY_IDS : EXPANDED_COUNTRY_IDS;
}

export function findBoardTileIndex(
  selector: BoardSelector,
  kind: Tile["kind"],
): number {
  const tile = getBoard(selector).find((candidate) => candidate.kind === kind);
  if (!tile) {
    throw new Error(`The board has no ${kind} tile`);
  }
  return tile.index;
}

export const ISLAND_TILE_INDEX = findBoardTileIndex("country", "island");

export function getIslandTileIndex(
  selector: BoardSelector = "country",
): number {
  return findBoardTileIndex(selector, "island");
}

export function getTile(
  index: number,
  selector: BoardSelector = "country",
): Tile | undefined {
  return getBoard(selector)[index];
}

export function isCityTile(tile: Tile): tile is CityTile {
  return tile.kind === "city";
}

export function isResortTile(tile: Tile): tile is ResortTile {
  return tile.kind === "resort";
}

export function isChanceTile(tile: Tile): tile is ChanceTile {
  return tile.kind === "chance";
}

/** Distinguishes Cơ Hội ("chance") from Khí Vận ("fortune") card spaces. */
export function chanceVariant(tile: Tile | undefined): ChanceVariant {
  return tile?.kind === "chance" && tile.variant === "fortune"
    ? "fortune"
    : "chance";
}

export function getCountryCityTiles(
  country: CountryId,
  selector: BoardSelector = "country",
): readonly CityTile[] {
  return getBoard(selector).filter(
    (tile): tile is CityTile => isCityTile(tile) && tile.country === country,
  );
}
