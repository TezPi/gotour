import { describe, expect, it } from "vitest";
import type { Seat } from "../../shared/engine/index.js";
import { GENDERS, SKIN_COUNT } from "../../shared/protocol/index.js";
import { buildCharacterGeometry } from "../scene/character-models.js";
import { MODEL_IDS } from "./cast.js";
import {
  CLASSIC_SKINS,
  defaultAppearance,
  isAppearance,
  PICKER_ORDER,
  SKINS,
} from "./skins.js";

describe("character skins", () => {
  it("keeps saved indices while displaying the new models first", () => {
    expect(SKINS).toHaveLength(SKIN_COUNT);
    expect(CLASSIC_SKINS).toHaveLength(50);
    expect(new Set(PICKER_ORDER).size).toBe(SKIN_COUNT);
    expect(
      PICKER_ORDER.slice(0, MODEL_IDS.length).every((id) => SKINS[id].model),
    ).toBe(true);
    expect(SKINS[PICKER_ORDER[0]].id).toBe("judgeman");
    expect(SKINS[PICKER_ORDER[1]].id).toBe("rengoku");
    expect(SKINS[PICKER_ORDER[2]].id).toBe("inosuke");
    expect(SKINS[PICKER_ORDER[3]].id).toBe("miwa");
    expect(SKINS[PICKER_ORDER[4]].id).toBe("yuji");
    expect(isAppearance({ gender: "male", skin: SKIN_COUNT })).toBe(false);
    expect(new Set(SKINS.map((skin) => skin.id)).size).toBe(SKIN_COUNT);
    for (const seat of [0, 1, 2, 3, 4, 5, 6, 7] as Seat[]) {
      const appearance = defaultAppearance(seat);
      expect(isAppearance(appearance)).toBe(true);
      expect(SKINS[appearance.skin].model).toBeDefined();
    }
  });

  it("builds every classic outfit for both genders", () => {
    for (const gender of GENDERS)
      for (let skin = 0; skin < CLASSIC_SKINS.length; skin++) {
        const meshes = buildCharacterGeometry({ gender, skin });
        expect(meshes.body.getAttribute("position").count).toBeGreaterThan(0);
        expect(meshes.body.getAttribute("color")).toBeDefined();
        meshes.body.dispose();
        meshes.metallic?.dispose();
        meshes.glow?.dispose();
      }
  });
});
