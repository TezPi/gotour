import { describe, expect, it } from "vitest";
import {
  BOARD_SIZE,
  BOARD_SIZES,
  COUNTRY_MAP_IDS,
  COUNTRY_MAPS,
  DEFAULT_COUNTRY_MAP,
  getBoard,
  getCountryMap,
  getCountryTileName,
  isCountryMapId,
} from "./index.js";

describe("country maps", () => {
  it("provides 21 complete country maps (including the Saigon Event map) with 32 localized tiles in vi, en, and fr", () => {
    expect(COUNTRY_MAP_IDS).toEqual([
      "world",
      "saigon",
      "vn",
      "us",
      "jp",
      "kr",
      "cn",
      "fr",
      "it",
      "gb",
      "eg",
      ...["th", "sg", "in", "au", "ae", "gr", "br", "no", "mx", "tr"],
    ]);
    expect(DEFAULT_COUNTRY_MAP).toBe("world");
    for (const id of COUNTRY_MAP_IDS) {
      expect(isCountryMapId(id)).toBe(true);
      const map = getCountryMap(id);
      expect(map).toBe(COUNTRY_MAPS[id]);
      for (const locale of ["vi", "en", "fr"] as const) {
        expect(map.label[locale].trim().length).toBeGreaterThan(0);
        expect(map.subtitle[locale].trim().length).toBeGreaterThan(0);
        expect(map.landmarkTitle[locale].trim().length).toBeGreaterThan(0);
        expect(map.tileNames[locale]).toHaveLength(BOARD_SIZE);
        for (let tile = 0; tile < BOARD_SIZE; tile++) {
          const name = getCountryTileName(id, tile, locale);
          expect(name.trim().length).toBeGreaterThan(0);
        }
      }
      expect(map.treePalette.length).toBeGreaterThanOrEqual(3);
      expect(map.flowerPalette.length).toBeGreaterThanOrEqual(3);
      expect(map.boardRimLight).toMatch(/^#[0-9a-f]{6}$/i);
      expect(map.boardRimDark).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(isCountryMapId("mars")).toBe(false);
    expect(getCountryMap("mars")).toBe(COUNTRY_MAPS.world);
  });

  it("gives distinct iconic cities to all country maps", () => {
    expect(getCountryTileName("vn", 3, "vi")).toBe("Hạ Long");
    expect(getCountryTileName("vn", 27, "vi")).toBe("Hoàn Kiếm");
    expect(getCountryTileName("vn", 31, "vi")).toBe("Quận 1");
    expect(getCountryTileName("saigon", 13, "vi")).toBe("Chợ Bến Thành");
    expect(getCountryTileName("saigon", 15, "vi")).toBe("Nhà Thờ Đức Bà");
    expect(getCountryTileName("saigon", 29, "vi")).toBe("Bitexco");
    expect(getCountryTileName("saigon", 31, "vi")).toBe("Landmark 81");
    expect(getCountryTileName("us", 31, "en")).toBe("Manhattan");
    expect(getCountryTileName("jp", 31, "en")).toBe("Tokyo");
    expect(getCountryTileName("kr", 31, "en")).toBe("Gangnam");
    expect(getCountryTileName("cn", 29, "en")).toBe("Shanghai");
    expect(getCountryTileName("cn", 31, "en")).toBe("Hong Kong");
    expect(getCountryTileName("fr", 31, "en")).toBe("Champs-Élysées");
    expect(getCountryTileName("it", 31, "en")).toBe("Rome");
    expect(getCountryTileName("gb", 31, "en")).toBe("London");
    expect(getCountryTileName("eg", 31, "en")).toBe("Giza");
    // Tile 1, tile 31, the last extra city and one localized name per kind.
    expect(getCountryTileName("th", 1, "vi")).toBe("Nan");
    expect(getCountryTileName("th", 31, "vi")).toBe("Bangkok");
    expect(getCountryTileName("no", 8, "vi")).toBe("Đảo Hoang");
    expect(getCountryTileName("ae", 25, "vi")).toBe("Đảo Cọ");
    expect(getCountryTileName("ae", 25, "en")).toBe("The Palm");
    expect(getCountryTileName("gr", 31, "fr")).toBe("Athènes");
    expect(COUNTRY_MAPS.tr.extraCities.en.L3).toBe("Taksim");
  });

  it("provides unique localized landmark names for 32, 40, and 48-tile boards on every map", () => {
    for (const id of COUNTRY_MAP_IDS) {
      for (const boardSize of BOARD_SIZES) {
        const board = getBoard({ boardRule: "country", boardSize });
        for (const locale of ["vi", "en", "fr"] as const) {
          const propertyNames: string[] = [];
          for (const tile of board) {
            const name = getCountryTileName(id, tile.index, locale, boardSize);
            expect(
              name.trim().length,
              `${id}:${boardSize}:${locale}@${tile.index}`,
            ).toBeGreaterThan(0);
            if (tile.kind === "city" || tile.kind === "resort") {
              propertyNames.push(name);
            }
          }
          expect(
            new Set(propertyNames).size,
            `duplicate landmark names in ${id}:${boardSize}:${locale}`,
          ).toBe(propertyNames.length);
        }
      }
    }
  });
});
