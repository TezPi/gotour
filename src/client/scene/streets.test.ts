import { describe, expect, it } from "vitest";
import { getBoard } from "../../shared/board/index.js";
import { CLASSIC_SKINS } from "../characters/skins.js";
import { buildCharacterGeometry } from "./character-models.js";
import { streetStyles } from "./house-rows.js";
import { CENTERPIECE, PLAZA_RADIUS } from "./town-layout.js";

describe("streets and figures", () => {
  it("cycles through every style by city, independent of ownership and building level", () => {
    for (const boardSize of [32, 40, 48] as const) {
      const board = getBoard({ boardRule: "country", boardSize });
      for (const map of ["vn", "world", "jp", "kr", "cn", "us"] as const) {
        const styles = streetStyles(board, map);
        const cities = styles.filter((id) => id !== -1);
        expect(cities.length).toBe(
          board.filter((t) => t.kind === "city").length,
        );
        expect(new Set(cities.slice(0, 20)).size).toBe(
          Math.min(cities.length, 20),
        );
        expect(cities.every((id) => id >= 0 && id < 20)).toBe(true);
      }
    }
  });
  it("alternates the few house designs a modelled city brings", () => {
    const board = getBoard({ boardRule: "country", boardSize: 32 });
    const cities = streetStyles(board, "gr", 2).filter((id) => id !== -1);
    expect(cities.slice(0, 4)).toEqual([0, 1, 0, 1]);
    expect(new Set(streetStyles(board, "th", 1))).toEqual(new Set([-1, 0]));
  });
  it("keeps the whole monument pedestal inside the traffic circle", () => {
    const { offset, width, depth, radius } = CENTERPIECE;
    for (let i = 0; i < 360; i++) {
      const a = (i * Math.PI) / 180;
      expect(
        Math.hypot(
          width * radius * Math.cos(a),
          Math.SQRT2 * offset + depth * radius * Math.sin(a),
        ),
      ).toBeLessThan(PLAZA_RADIUS);
    }
  });
  it("gives every saved outfit two feet and two arms with valid pivots", () => {
    for (let skin = 0; skin < CLASSIC_SKINS.length; skin++) {
      for (const gender of ["male", "female"] as const) {
        const rig = buildCharacterGeometry({ skin, gender }, true);
        if (!rig.limbs) throw new Error("Missing limbs");
        for (const part of [
          rig.limbs.legL,
          rig.limbs.legR,
          rig.limbs.armL,
          rig.limbs.armR,
        ]) {
          part.computeBoundingBox();
          expect(part.boundingBox?.min.y).toBeLessThan(-0.04);
          expect(part.boundingBox?.max.y).toBeGreaterThan(-0.03);
        }
        for (const part of [
          rig.body,
          rig.metallic,
          rig.glow,
          ...Object.values(rig.limbs),
        ])
          part?.dispose();
      }
    }
  }, 15000);
});
