import { describe, expect, it } from "vitest";

import {
  BOARD,
  BOARD_40,
  BOARD_48,
  BOARD_SIZE,
  boardLandmarkCount,
  COUNTRY_IDS,
  EXPANDED_COUNTRY_IDS,
  findBoardTileIndex,
  getBoard,
  getBoardCountryIds,
  getCountryCityTiles,
  getIslandTileIndex,
  getTile,
  isCityTile,
  isResortTile,
  LEGACY_BOARD,
  recommendedBoardSize,
} from "./index.js";

describe("board configuration", () => {
  it("selects the original board for missing saved markers without moving any tiles", () => {
    expect(getBoard({})).toBe(LEGACY_BOARD);
    expect(getBoard({ boardRule: "country" })).toBe(BOARD);
    expect(getBoard("legacy").map((tile) => tile.index)).toEqual(
      Array.from({ length: 32 }, (_, index) => index),
    );
    expect(
      getBoard({})
        .filter((tile) => tile.kind === "chance")
        .map((tile) => tile.index),
    ).toEqual([3, 14, 19]);
    expect(
      getBoard({})
        .filter(isResortTile)
        .map((tile) => tile.index),
    ).toEqual([5, 12, 21, 28]);
    expect(getTile(4, {})?.kind).toBe("city");
    expect(getTile(5, {})?.kind).toBe("resort");
    expect(getTile(29, {})?.kind).toBe("tax");
    expect(
      COUNTRY_IDS.map((country) => getCountryCityTiles(country, {}).length),
    ).toEqual([2, 3, 3, 2, 3, 2, 3, 2]);
  });
  it("contains every index exactly once", () => {
    expect(BOARD).toHaveLength(BOARD_SIZE);
    expect(BOARD.map((tile) => tile.index)).toEqual(
      Array.from({ length: BOARD_SIZE }, (_, index) => index),
    );
  });

  it("places corners and special tiles at their rule-defined indices", () => {
    expect(getTile(0)?.kind).toBe("start");
    expect(getTile(8)?.kind).toBe("island");
    expect(getTile(16)?.kind).toBe("championship");
    expect(getTile(24)?.kind).toBe("world-tour");
    expect(
      BOARD.filter((tile) => tile.kind === "chance").map((tile) => tile.index),
    ).toEqual([12, 20, 28]);
    expect(getTile(30)?.kind).toBe("tax");
    expect(
      BOARD.filter((tile) => tile.kind === "resort").map((tile) => tile.index),
    ).toEqual([4, 14, 18, 25]);
  });

  it("groups all twenty cities and four resorts into their countries and sides", () => {
    expect(BOARD.filter(isCityTile)).toHaveLength(20);
    expect(BOARD.filter(isResortTile)).toHaveLength(4);
    expect(
      COUNTRY_IDS.map((country) => getCountryCityTiles(country).length),
    ).toEqual([3, 3, 3, 2, 2, 3, 2, 2]);
    // Every colour group is contiguous on its side, apart from one resort,
    // Chance or tax square, so a group always reads as one country.
    for (const country of COUNTRY_IDS) {
      const tiles = getCountryCityTiles(country).map((tile) => tile.index);
      expect((tiles.at(-1) ?? 0) - tiles[0]).toBeLessThanOrEqual(tiles.length);
    }
    expect(BOARD.filter(isCityTile).map((tile) => tile.side)).toEqual([
      1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4,
    ]);
  });

  it("provides expanded 40-tile and 48-tile boards with 32 and 39 landmarks", () => {
    expect(getBoard({ boardRule: "country", boardSize: 40 })).toBe(BOARD_40);
    expect(getBoard({ boardRule: "country", boardSize: 48 })).toBe(BOARD_48);
    expect(BOARD_40).toHaveLength(40);
    expect(BOARD_48).toHaveLength(48);
    expect(BOARD_40.map((tile) => tile.index)).toEqual(
      Array.from({ length: 40 }, (_, index) => index),
    );
    expect(BOARD_48.map((tile) => tile.index)).toEqual(
      Array.from({ length: 48 }, (_, index) => index),
    );

    expect(BOARD_40.filter(isCityTile)).toHaveLength(28);
    expect(BOARD_40.filter(isResortTile)).toHaveLength(4);
    expect(boardLandmarkCount(32)).toBe(24);
    expect(boardLandmarkCount(40)).toBe(32);
    expect(boardLandmarkCount(48)).toBe(39);

    expect(BOARD_48.filter(isCityTile)).toHaveLength(35);
    expect(BOARD_48.filter(isResortTile)).toHaveLength(4);
    expect(BOARD_48.filter((tile) => tile.kind === "chance")).toHaveLength(4);
    expect(BOARD_48.filter((tile) => tile.kind === "tax")).toHaveLength(1);

    for (const [size, island, champ, tour] of [
      [32, 8, 16, 24],
      [40, 10, 20, 30],
      [48, 12, 24, 36],
    ] as const) {
      const selector = { boardRule: "country" as const, boardSize: size };
      expect(getIslandTileIndex(selector)).toBe(island);
      expect(findBoardTileIndex(selector, "championship")).toBe(champ);
      expect(findBoardTileIndex(selector, "world-tour")).toBe(tour);
      expect(getTile(0, selector)?.kind).toBe("start");
      expect(getTile(island, selector)?.kind).toBe("island");
      expect(getTile(champ, selector)?.kind).toBe("championship");
      expect(getTile(tour, selector)?.kind).toBe("world-tour");
    }

    for (const size of [40, 48] as const) {
      const selector = { boardRule: "country" as const, boardSize: size };
      expect(getBoardCountryIds(selector)).toEqual(EXPANDED_COUNTRY_IDS);
      for (const country of EXPANDED_COUNTRY_IDS) {
        const tiles = getCountryCityTiles(country, selector);
        expect(tiles.length).toBeGreaterThanOrEqual(2);
        expect(tiles.length).toBeLessThanOrEqual(3);
      }
    }

    expect(recommendedBoardSize(2)).toBe(32);
    expect(recommendedBoardSize(4)).toBe(32);
    expect(recommendedBoardSize(5)).toBe(40);
    expect(recommendedBoardSize(6)).toBe(40);
    expect(recommendedBoardSize(7)).toBe(48);
    expect(recommendedBoardSize(8)).toBe(48);
  });
});
