import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { COUNTRY_MAP_IDS } from "../../shared/board/index.js";
import {
  BOARD_BOTTOM,
  BOARD_HALF,
  CAMERA_OFFSET,
  reserveAnchor,
} from "./board-layout.js";
import { shorelineSegments } from "./Harbor.js";
import {
  buildMainSurround,
  ISLAND_TOP,
  isSurroundPropClear,
  SEA_LEVEL,
} from "./IslandSurround.js";
import { skyPosition } from "./SkyBackdrop.js";

describe("IslandSurround", () => {
  it("seats the main island plateau just beneath BOARD_BOTTOM", () => {
    expect(ISLAND_TOP).toBeLessThan(BOARD_BOTTOM);
    expect(BOARD_BOTTOM - ISLAND_TOP).toBeLessThan(0.02);
  });

  it("keeps all 8 cash/card reserve anchors and the board footprint clear", () => {
    expect(isSurroundPropClear(0, 0)).toBe(false);
    expect(isSurroundPropClear(BOARD_HALF, BOARD_HALF)).toBe(false);
    for (const seat of [0, 1, 2, 3, 4, 5, 6, 7] as const) {
      const {
        position: [rx, rz],
      } = reserveAnchor(seat);
      expect(isSurroundPropClear(rx, rz), `reserve seat ${seat}`).toBe(false);
    }
  });

  it("builds finite multi-tier 3D high/low terrain for all 10 country maps", () => {
    expect(COUNTRY_MAP_IDS).toHaveLength(10);
    for (const countryMap of COUNTRY_MAP_IDS) {
      const built = buildMainSurround(countryMap);
      let terrainMinY = Number.POSITIVE_INFINITY;
      let terrainMaxY = Number.NEGATIVE_INFINITY;

      for (const [label, geo] of [
        ["deck", built.deck],
        ["cliffs", built.cliffs],
        ["rocks", built.rocks],
        ["terrain", built.terrain],
        ["props", built.props],
        ["water", built.water],
        ["glow", built.glow],
      ] as const) {
        const pos = geo.getAttribute("position");
        expect(pos, `${countryMap}:${label}`).toBeDefined();
        expect(pos.count, `${countryMap}:${label}`).toBeGreaterThan(0);
        const arr = pos.array;
        let allFinite = true;
        for (let i = 0; i < arr.length; i++) {
          const v = arr[i];
          if (!Number.isFinite(v)) {
            allFinite = false;
            break;
          }
          if ((label === "terrain" || label === "rocks") && i % 3 === 1) {
            if (v < terrainMinY) terrainMinY = v;
            if (v > terrainMaxY) terrainMaxY = v;
          }
        }
        expect(allFinite, `${countryMap}:${label} finite`).toBe(true);
      }

      // True high-low 3D relief: raised corner hills rise > 0.55 above ISLAND_TOP
      // and the shores run on below the waterline, so no gap shows at the sea.
      expect(terrainMaxY, `${countryMap} raised hill top`).toBeGreaterThan(
        ISLAND_TOP + 0.55,
      );
      expect(terrainMinY, `${countryMap} shore foot`).toBeLessThan(SEA_LEVEL);
      expect(
        shorelineSegments([built.cliffs], SEA_LEVEL).length,
        `${countryMap} waterline`,
      ).toBeGreaterThan(0);

      for (const [x, z] of built.propPositions) {
        expect(
          isSurroundPropClear(x, z),
          `${countryMap} prop at (${x}, ${z}) collides with board or reserve`,
        ).toBe(true);
      }

      built.deck.dispose();
      built.cliffs.dispose();
      built.rocks.dispose();
      built.terrain.dispose();
      built.props.dispose();
      built.water.dispose();
      built.glow.dispose();
    }
  });

  it("traces the waterline where a hull crosses the sea", () => {
    const box = new THREE.BoxGeometry(2, 2, 2);
    const segments = shorelineSegments([box], 0.5);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments.length % 4).toBe(0);
    for (let i = 0; i < segments.length; i += 2)
      expect(
        Math.max(Math.abs(segments[i]), Math.abs(segments[i + 1])),
      ).toBeCloseTo(1);
    expect(shorelineSegments([box], 3)).toEqual([]);
  });

  it("places SkyBackdrop elements strictly behind the board and inside the camera far plane", () => {
    const camDistOrigin = Math.hypot(...CAMERA_OFFSET);
    for (const [r, u, behind] of [
      [-11.5, 4.9, 22],
      [12.8, 2.1, 29],
      [-9.8, 5.4, 33],
      [0, -6.3, 25],
    ] as const) {
      const pos = skyPosition(r, u, behind);
      const dist = Math.hypot(
        pos[0] - CAMERA_OFFSET[0],
        pos[1] - CAMERA_OFFSET[1],
        pos[2] - CAMERA_OFFSET[2],
      );
      expect(dist).toBeGreaterThan(camDistOrigin + 10);
      expect(dist).toBeLessThan(95);
    }
  });
});
