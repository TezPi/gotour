import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { BOARD_BOTTOM, BOARD_HALF, type Vec3 } from "./board-layout.js";
import { bake } from "./Landmarks.js";
import {
  addAFrameBarrier,
  addArmoredCashTruck,
  addChibiPedestrian,
  addClayBench,
  addClayMetroEntrance,
  addClayStreetCart,
  addClayTree,
  addGroundAO,
  addLStreetLamp,
  addRedMailbox,
  addRoundedCityBlock,
  addTreasuryVaultProp,
  box,
  buildChibiVehicleMeshParts,
  type ClayCollector,
  type ClayPart,
  cone,
  curvedPathGeometry,
  cyl,
  pushClay,
  rbox,
  roundedSlabGeometry,
  sph,
} from "./saigon-clay-props.js";

/**
 * Special Event Map Surround: Trung Tam Quan 1, Sai Gon (Ho Chi Minh City).
 *
 * Tactile stylized clay/matte-plastic isometric toy diorama:
 * - Rounded-corner beveled concrete plaza & city blocks with terracotta curbs
 * - Muted neutral-gray asphalt avenues with crisp white zebra crosswalks
 * - Soft-beveled Saigon District 1 landmarks with framed windows, awnings,
 *   rooftop AC units, black iron balconies & ground contact AO:
 *     * Upper-Left:  Cho Ben Thanh + beveled colonial shophouses with iron fire escapes
 *     * Upper-Right: Nha Tho Duc Ba + Buu Dien Trung Tam + Cong Vien 30/4 (S-path & arch gate)
 *     * Lower-Right: Thap Bitexco (smooth curved lotus glass + cantilevered helipad) + Landmark 81
 *     * Lower-Left:  UBND TP.HCM + Pho Di Bo Nguyen Hue + Treasury Vault & Metro entrances
 *     * Corners:     Nha Hat Thanh Pho + Dinh Doc Lap + Cau Ba Son + Sloped-Roof Glass Towers
 * - Sculpted chibi yellow/green Saigon taxis, blue sedans & buses with real wheels & glass
 */

export const SAIGON_PLAZA_TOP = BOARD_BOTTOM - 0.004;
export const SAIGON_ROAD_Y = SAIGON_PLAZA_TOP - 0.16;
const CITY_EXTENT = 30;
const PLAZA_HALF = 6.85;
const INNER_ROAD = 7.72;
const BLOCK_INNER = 8.6;
const BLOCK_OUTER = 16.2;
const OUTER_ROAD = 17.35;
const OUTER_BLOCK_INNER = 18.5;

/** Clean muted-gray asphalt road sheet with crisp white zebra crosswalks & subtle lanes. */
function createSaigonGroundTexture(
  atmosphere: AtmosphereMode,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const toPx = (w: number) => ((w + CITY_EXTENT) / (CITY_EXTENT * 2)) * size;
  const lenPx = (d: number) => (d / (CITY_EXTENT * 2)) * size;

  // Low-saturation neutral-gray matte asphalt so vibrant board & hero props pop forward!
  const asphalt =
    atmosphere === "night"
      ? "#2d3644"
      : atmosphere === "sunset"
        ? "#6b666e"
        : "#68707a";
  const asphaltEdge =
    atmosphere === "night"
      ? "#252e3a"
      : atmosphere === "sunset"
        ? "#5d5860"
        : "#5c646e";
  const stripeWhite =
    atmosphere === "night"
      ? "rgba(226, 236, 250, 0.78)"
      : "rgba(247, 249, 252, 0.92)";
  const laneLine =
    atmosphere === "night"
      ? "rgba(218, 228, 240, 0.42)"
      : "rgba(235, 240, 245, 0.56)";

  ctx.fillStyle = asphalt;
  ctx.fillRect(0, 0, size, size);

  const roads = [-OUTER_ROAD, -INNER_ROAD, INNER_ROAD, OUTER_ROAD];
  ctx.strokeStyle = asphaltEdge;
  ctx.lineWidth = lenPx(2.0);
  for (const r of roads) {
    const p = toPx(r);
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
  }

  ctx.strokeStyle = asphalt;
  ctx.lineWidth = lenPx(1.72);
  for (const r of roads) {
    const p = toPx(r);
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
  }

  // Subtle dashed centerlines along straight avenue runs
  const spans: readonly [number, number][] = [
    [-28.8, -19.2],
    [-15.6, -9.4],
    [-6.0, 6.0],
    [9.4, 15.6],
    [19.2, 28.8],
  ];
  ctx.strokeStyle = laneLine;
  ctx.lineWidth = Math.max(1.8, lenPx(0.08));
  ctx.setLineDash([lenPx(0.65), lenPx(0.55)]);
  for (const r of roads) {
    const p = toPx(r);
    for (const [a, b] of spans) {
      ctx.beginPath();
      ctx.moveTo(toPx(a), p);
      ctx.lineTo(toPx(b), p);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p, toPx(a));
      ctx.lineTo(p, toPx(b));
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  // Crisp matte-white zebra crosswalks at every intersection & mid-block crossing
  const drawCrosswalk = (cx: number, cz: number, horizontal: boolean) => {
    ctx.fillStyle = stripeWhite;
    const stripeCount = 5;
    const roadSpan = 1.48;
    const step = roadSpan / stripeCount;
    const thickness = step * 0.56;
    const length = 0.72;
    for (let i = 0; i < stripeCount; i++) {
      const offset = -roadSpan / 2 + (i + 0.5) * step;
      if (horizontal) {
        ctx.fillRect(
          toPx(cx - length / 2),
          toPx(cz + offset - thickness / 2),
          lenPx(length),
          lenPx(thickness),
        );
      } else {
        ctx.fillRect(
          toPx(cx + offset - thickness / 2),
          toPx(cz - length / 2),
          lenPx(thickness),
          lenPx(length),
        );
      }
    }
  };

  for (const rx of roads) {
    for (const rz of roads) {
      drawCrosswalk(rx - 1.38, rz, true);
      drawCrosswalk(rx + 1.38, rz, true);
      drawCrosswalk(rx, rz - 1.38, false);
      drawCrosswalk(rx, rz + 1.38, false);
    }
  }
  for (const side of [-INNER_ROAD, INNER_ROAD]) {
    drawCrosswalk(side, -2.4, false);
    drawCrosswalk(side, 2.4, false);
    drawCrosswalk(-2.4, side, true);
    drawCrosswalk(2.4, side, true);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// ── SOFT-BEVELED CLAY SAIGON DISTRICT 1 LANDMARKS ───────────────────────────

/** 1. CHO BEN THANH (Soft-beveled warm clay hall, terracotta roof, round clock dial & stalls). */
function addChoBenThanh(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.86,
) {
  addGroundAO(c, x, y, z, 2.4 * scale, 1.85 * scale, rotY, false);
  const solid: ClayPart[] = [
    {
      geometry: roundedSlabGeometry(4.45, 3.35, 0.16, 0.25, 0.025),
      color: "#dcd0bc",
      position: [0, 0, 0],
    },
    {
      geometry: rbox(3.98, 0.98, 2.82, 0.1),
      color: "#f5e4bc",
      position: [0, 0.64, 0],
    },
    {
      geometry: rbox(4.2, 0.16, 3.04, 0.05),
      color: "#c95338",
      position: [0, 1.18, 0],
    },
    // Rounded stepped terracotta clay hip roof
    {
      geometry: cone(2.3, 0.62, 4),
      color: "#d66042",
      position: [0, 1.54, 0],
      rotation: [0, Math.PI / 4, 0],
      scale: [1.18, 1, 0.86],
    },
    // Soft-beveled central clock tower with warm cream clay pilasters
    {
      geometry: rbox(1.24, 1.66, 0.96, 0.1),
      color: "#faeed0",
      position: [0, 0.98, 1.26],
    },
    {
      geometry: rbox(1.06, 0.56, 0.8, 0.08),
      color: "#fff5dc",
      position: [0, 2.04, 1.26],
    },
    {
      geometry: rbox(1.16, 0.09, 0.88, 0.03),
      color: "#d66042",
      position: [0, 2.34, 1.26],
    },
    {
      geometry: cone(0.84, 0.72, 4),
      color: "#c4452b",
      position: [0, 2.72, 1.26],
      rotation: [0, Math.PI / 4, 0],
      scale: [1.02, 1, 0.78],
    },
    {
      geometry: cyl(0.022, 0.05, 0.28, 10),
      color: "#f5c749",
      position: [0, 3.16, 1.26],
    },
    // Rounded archway gate + crimson pediment
    {
      geometry: rbox(0.68, 0.72, 0.14, 0.06),
      color: "#2d443e",
      position: [0, 0.52, 1.72],
    },
    {
      geometry: rbox(1.18, 0.18, 0.09, 0.04),
      color: "#c7342a",
      position: [0, 1.02, 1.74],
    },
    // Gilded clock bezel + white round clock face + dark hands
    {
      geometry: cyl(0.32, 0.32, 0.06, 20),
      color: "#e6b447",
      position: [0, 2.04, 1.66],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: cyl(0.26, 0.26, 0.07, 20),
      color: "#fffdf5",
      position: [0, 2.04, 1.67],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: rbox(0.04, 0.17, 0.04, 0.01),
      color: "#21313a",
      position: [0, 2.09, 1.72],
    },
    {
      geometry: rbox(0.14, 0.04, 0.04, 0.01),
      color: "#21313a",
      position: [0.06, 2.04, 1.72],
    },
    // Framed green shutter windows with cream stone sills
    ...[-1.36, -0.88, 0.88, 1.36].flatMap((wx) => [
      {
        geometry: rbox(0.32, 0.5, 0.08, 0.03),
        color: "#2f785a",
        position: [wx, 0.67, 1.42] as Vec3,
      },
      {
        geometry: rbox(0.38, 0.06, 0.12, 0.02),
        color: "#fff7e2",
        position: [wx, 0.42, 1.44] as Vec3,
      },
    ]),
    // Striped rounded vendor awnings along front facade
    ...[-1.48, -0.96, 0.96, 1.48].map((wx, i) => ({
      geometry: rbox(0.45, 0.075, 0.42, 0.028),
      color: i % 2 === 0 ? "#e35a3d" : "#3a94c7",
      position: [wx, 0.48, 1.64] as Vec3,
      rotation: [0.24, 0, 0] as Vec3,
    })),
  ];
  const glow: ClayPart[] = [
    {
      geometry: rbox(0.54, 0.54, 0.04, 0.02),
      color: "#ffdf91",
      position: [0, 0.48, 1.69],
    },
    {
      geometry: cyl(0.22, 0.22, 0.02, 18),
      color: "#fff5c8",
      position: [0, 2.04, 1.71],
      rotation: [Math.PI / 2, 0, 0],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** 2. NHA THO DUC BA SAI GON (Beveled warm Marseille brick basilica + smooth twin spires). */
function addNhaThoDucBa(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.8,
) {
  addGroundAO(c, x, y, z, 1.6 * scale, 2.05 * scale, rotY, false);
  const brick = "#cc5c42";
  const brickDark = "#ad4832";
  const trim = "#f4e6d6";
  const slate = "#495d6e";
  const solid: ClayPart[] = [
    {
      geometry: roundedSlabGeometry(2.9, 3.9, 0.16, 0.22, 0.025),
      color: "#d8d0c4",
      position: [0, 0, 0],
    },
    {
      geometry: rbox(2.14, 1.46, 3.04, 0.09),
      color: brick,
      position: [0, 0.88, -0.2],
    },
    {
      geometry: rbox(2.28, 0.14, 3.18, 0.04),
      color: trim,
      position: [0, 1.64, -0.2],
    },
    {
      geometry: cone(1.6, 0.7, 4),
      color: "#a13e2a",
      position: [0, 2.04, -0.2],
      rotation: [0, Math.PI / 4, 0],
      scale: [0.95, 1, 1.36],
    },
    {
      geometry: rbox(1.24, 1.84, 0.56, 0.08),
      color: brick,
      position: [0, 1.08, 1.28],
    },
    {
      geometry: cyl(0.33, 0.33, 0.1, 20),
      color: trim,
      position: [0, 1.36, 1.56],
      rotation: [Math.PI / 2, 0, 0],
    },
    ...[-0.84, 0, 0.84].map((px) => ({
      geometry: rbox(0.36, 0.6, 0.12, 0.05),
      color: "#4a2e26",
      position: [px, 0.46, 1.57] as Vec3,
    })),
    ...[-0.84, 0.84].flatMap((tx) => [
      {
        geometry: rbox(0.74, 2.34, 0.76, 0.08),
        color: brick,
        position: [tx, 1.33, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.84, 0.09, 0.86, 0.03),
        color: trim,
        position: [tx, 1.66, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.84, 0.1, 0.86, 0.03),
        color: trim,
        position: [tx, 2.5, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.28, 0.52, 0.8, 0.05),
        color: "#3b2b27",
        position: [tx, 2.08, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.8, 0.52, 0.28, 0.05),
        color: "#3b2b27",
        position: [tx, 2.08, 1.3] as Vec3,
      },
      {
        geometry: cone(0.37, 1.28, 12),
        color: slate,
        position: [tx, 3.16, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.055, 0.28, 0.055, 0.015),
        color: "#f5c84c",
        position: [tx, 3.92, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.18, 0.055, 0.055, 0.015),
        color: "#f5c84c",
        position: [tx, 3.96, 1.3] as Vec3,
      },
      {
        geometry: rbox(0.14, 1.48, 0.14, 0.03),
        color: brickDark,
        position: [tx + Math.sign(tx) * 0.34, 0.88, 1.64] as Vec3,
      },
    ]),
  ];
  const glow: ClayPart[] = [
    {
      geometry: cyl(0.23, 0.23, 0.05, 18),
      color: "#ffd478",
      position: [0, 1.36, 1.61],
      rotation: [Math.PI / 2, 0, 0],
    },
    ...[-0.85, -0.18, 0.48].flatMap((wz) =>
      [-1.09, 1.09].map((wx) => ({
        geometry: rbox(0.05, 0.42, 0.22, 0.02),
        color: "#ffe094",
        position: [wx, 1.04, wz] as Vec3,
      })),
    ),
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** 3. BUU DIEN TRUNG TAM SAI GON (Beveled butter-yellow French colonial dome & shutters). */
function addBuuDienTrungTam(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.82,
) {
  addGroundAO(c, x, y, z, 1.5 * scale, 1.1 * scale, rotY, false);
  const solid: ClayPart[] = [
    {
      geometry: roundedSlabGeometry(2.74, 1.98, 0.14, 0.18, 0.02),
      color: "#dcd5c8",
      position: [0, 0, 0],
    },
    {
      geometry: rbox(2.5, 1.12, 1.7, 0.09),
      color: "#f5d470",
      position: [0, 0.7, 0],
    },
    {
      geometry: rbox(2.64, 0.13, 1.84, 0.04),
      color: "#fffaf0",
      position: [0, 1.28, 0],
    },
    {
      geometry: cyl(0.56, 0.56, 2.38, 18),
      color: "#6e8191",
      position: [0, 1.34, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: [1, 1, 0.72],
    },
    {
      geometry: rbox(0.96, 1.54, 0.36, 0.08),
      color: "#fae28c",
      position: [0, 0.9, 0.85],
    },
    {
      geometry: cyl(0.46, 0.46, 0.36, 18),
      color: "#fffaf0",
      position: [0, 1.62, 0.85],
      rotation: [Math.PI / 2, 0, 0],
      scale: [1, 1, 0.55],
    },
    {
      geometry: cyl(0.22, 0.22, 0.06, 18),
      color: "#ffffff",
      position: [0, 1.5, 1.04],
      rotation: [Math.PI / 2, 0, 0],
    },
    ...[-0.88, -0.54, 0.54, 0.88].flatMap((wx) => [
      {
        geometry: rbox(0.24, 0.52, 0.08, 0.03),
        color: "#286e4f",
        position: [wx, 0.72, 0.86] as Vec3,
      },
      {
        geometry: rbox(0.29, 0.055, 0.11, 0.015),
        color: "#fff8e8",
        position: [wx, 0.46, 0.88] as Vec3,
      },
    ]),
    {
      geometry: rbox(0.46, 0.6, 0.1, 0.05),
      color: "#2d423e",
      position: [0, 0.44, 1.03],
    },
  ];
  const glow: ClayPart[] = [
    {
      geometry: rbox(0.35, 0.46, 0.04, 0.02),
      color: "#ffe49c",
      position: [0, 0.43, 1.06],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** 4. THAP BITEXCO FINANCIAL TOWER (Smooth curved lotus-bud glass tower + helipad!). */
function addBitexcoTower(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.84,
) {
  addGroundAO(c, x, y, z, 1.25 * scale, 1.2 * scale, rotY);
  const solid: ClayPart[] = [
    {
      geometry: rbox(2.02, 0.46, 1.92, 0.12),
      color: "#d4e0e8",
      position: [0, 0.23, 0],
    },
    {
      geometry: rbox(2.12, 0.09, 2.02, 0.04),
      color: "#a4b8c7",
      position: [0, 0.48, 0],
    },
    // Cantilevered sculptural helipad truss + rounded deck fused cleanly into tower core!
    {
      geometry: rbox(1.18, 0.2, 0.42, 0.05),
      color: "#98aebf",
      position: [-0.46, 2.52, 0],
    },
    {
      geometry: rbox(0.86, 0.14, 0.28, 0.04),
      color: "#4a6275",
      position: [-0.52, 2.38, 0],
      rotation: [0, 0, -0.22],
    },
    {
      geometry: cyl(0.58, 0.52, 0.14, 22),
      color: "#dfe8ee",
      position: [-0.94, 2.6, 0],
    },
    {
      geometry: cyl(0.47, 0.47, 0.04, 22),
      color: "#415261",
      position: [-0.94, 2.68, 0],
    },
  ];
  const glass: ClayPart[] = [];
  const metal: ClayPart[] = [];
  const tiers = 12;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const ty = 0.64 + i * 0.29;
    const radTop = 0.72 * (1 - t * 0.42);
    const radBot = 0.72 * (1 - Math.max(0, t - 0.1) * 0.42);
    const tiltX = t * 0.17;
    glass.push({
      geometry: cyl(radTop, radBot, 0.27, 18),
      color: i % 2 === 0 ? "#4399d1" : "#5cb0e0",
      position: [tiltX, ty, 0],
      scale: [0.85, 1, 1.15],
    });
    metal.push({
      geometry: cyl(radTop + 0.025, radTop + 0.025, 0.036, 18),
      color: "#e2ecf2",
      position: [tiltX, ty + 0.14, 0],
      scale: [0.85, 1, 1.15],
    });
  }
  glass.push({
    geometry: cone(0.42, 0.5, 16),
    color: "#77c6ed",
    position: [0.2, 4.12, 0],
    scale: [0.82, 1, 1.15],
  });
  const glow: ClayPart[] = [
    {
      geometry: rbox(0.26, 0.03, 0.065, 0.01),
      color: "#ffe169",
      position: [-0.94, 2.71, 0],
    },
    {
      geometry: rbox(0.065, 0.03, 0.3, 0.01),
      color: "#ffe169",
      position: [-1.05, 2.71, 0],
    },
    {
      geometry: rbox(0.065, 0.03, 0.3, 0.01),
      color: "#ffe169",
      position: [-0.83, 2.71, 0],
    },
    { geometry: sph(0.075, 10, 8), color: "#ffdc6b", position: [0.2, 4.4, 0] },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glass, glass, x, y, z, rotY, scale);
  pushClay(c.metal, metal, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** 5. LANDMARK 81 (Beveled bundled-bamboo glass supertall spire). */
function addLandmark81(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  scale = 0.8,
) {
  addGroundAO(c, x, y, z, 1.2 * scale, 1.2 * scale);
  const solid: ClayPart[] = [
    {
      geometry: rbox(2.02, 0.4, 2.02, 0.1),
      color: "#e0e7ed",
      position: [0, 0.2, 0],
    },
  ];
  const glass: ClayPart[] = [];
  const glow: ClayPart[] = [];
  const heights = [
    [1.1, 1.5, 2.1, 1.6, 1.0],
    [1.6, 2.6, 3.4, 2.7, 1.5],
    [2.2, 3.5, 4.5, 3.6, 2.1],
    [1.5, 2.5, 3.3, 2.6, 1.4],
    [1.0, 1.4, 2.0, 1.5, 0.95],
  ];
  const cell = 0.27;
  for (let gx = 0; gx < 5; gx++) {
    for (let gz = 0; gz < 5; gz++) {
      const h = heights[gx][gz];
      const px = (gx - 2) * cell;
      const pz = (gz - 2) * cell;
      glass.push({
        geometry: box(cell * 0.92, h, cell * 0.92),
        color: (gx + gz) % 2 === 0 ? "#7bc4e8" : "#9bd6f2",
        position: [px, 0.4 + h / 2, pz],
      });
      if (h >= 2.5) {
        glow.push({
          geometry: box(cell * 0.95, 0.055, cell * 0.95),
          color: "#fff0b3",
          position: [px, 0.4 + h - 0.04, pz],
        });
      }
    }
  }
  const metal: ClayPart[] = [
    {
      geometry: cyl(0.015, 0.04, 0.72, 10),
      color: "#eef5fa",
      position: [0, 5.26, 0],
    },
  ];
  glow.push({
    geometry: sph(0.075, 10, 8),
    color: "#ffdf6b",
    position: [0, 5.62, 0],
  });
  pushClay(c.solid, solid, x, y, z, 0, scale);
  pushClay(c.glass, glass, x, y, z, 0, scale);
  pushClay(c.metal, metal, x, y, z, 0, scale);
  pushClay(c.glow, glow, x, y, z, 0, scale);
}

/** 6. UBND TP.HCM (Soft-beveled French Baroque City Hall + terracotta clock tower). */
function addCityHallSaigon(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.8,
) {
  addGroundAO(c, x, y, z, 2.2 * scale, 1.15 * scale, rotY, false);
  const cream = "#f8efd8";
  const ochre = "#ebd08a";
  const roof = "#bf4d36";
  const solid: ClayPart[] = [
    {
      geometry: roundedSlabGeometry(4.32, 2.08, 0.16, 0.2, 0.025),
      color: "#ddd5c6",
      position: [0, 0, 0],
    },
    {
      geometry: rbox(3.96, 1.08, 1.62, 0.09),
      color: cream,
      position: [0, 0.7, 0],
    },
    {
      geometry: rbox(4.1, 0.11, 1.74, 0.04),
      color: ochre,
      position: [0, 1.26, 0],
    },
    {
      geometry: rbox(3.86, 0.32, 1.46, 0.07),
      color: roof,
      position: [0, 1.46, 0],
    },
    {
      geometry: rbox(1.2, 1.6, 1.82, 0.09),
      color: cream,
      position: [0, 0.96, 0.05],
    },
    {
      geometry: rbox(0.9, 0.66, 0.9, 0.07),
      color: ochre,
      position: [0, 2.04, 0.1],
    },
    {
      geometry: cone(0.65, 0.66, 4),
      color: roof,
      position: [0, 2.7, 0.1],
      rotation: [0, Math.PI / 4, 0],
    },
    {
      geometry: cyl(0.02, 0.04, 0.3, 10),
      color: "#f5c749",
      position: [0, 3.14, 0.1],
    },
    ...[-1.55, -1.12, -0.7, 0.7, 1.12, 1.55].map((wx) => ({
      geometry: rbox(0.22, 0.42, 0.06, 0.025),
      color: "#4a5c63",
      position: [wx, 0.78, 0.83] as Vec3,
    })),
    ...[-0.42, -0.15, 0.15, 0.42].map((px) => ({
      geometry: cyl(0.052, 0.064, 0.88, 10),
      color: "#fffaf0",
      position: [px, 0.6, 0.95] as Vec3,
    })),
  ];
  const glow: ClayPart[] = [
    ...[-1.55, -1.12, -0.7, 0.7, 1.12, 1.55].map((wx) => ({
      geometry: rbox(0.15, 0.34, 0.04, 0.015),
      color: "#ffe291",
      position: [wx, 0.78, 0.85] as Vec3,
    })),
    {
      geometry: cyl(0.17, 0.17, 0.05, 16),
      color: "#fff5c8",
      position: [0, 2.06, 0.56],
      rotation: [Math.PI / 2, 0, 0],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** 7. NHA HAT THANH PHO (Beveled Beaux-Arts Opera House with smooth dome). */
function addSaigonOperaHouse(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.84,
) {
  addGroundAO(c, x, y, z, 1.7 * scale, 1.5 * scale, rotY, false);
  const solid: ClayPart[] = [
    {
      geometry: roundedSlabGeometry(3.3, 2.9, 0.16, 0.22, 0.025),
      color: "#e0d8ca",
      position: [0, 0, 0],
    },
    {
      geometry: rbox(2.9, 1.14, 2.4, 0.1),
      color: "#f8f1e4",
      position: [0, 0.72, 0],
    },
    {
      geometry: sph(1.16, 18, 12),
      color: "#607c8f",
      position: [0, 1.28, 0],
      scale: [1.12, 0.68, 0.96],
    },
    {
      geometry: rbox(1.72, 1.28, 0.42, 0.08),
      color: "#fffaf0",
      position: [0, 0.8, 1.2],
    },
    {
      geometry: rbox(1.16, 0.06, 0.54, 0.02),
      color: "#cc3b31",
      position: [0, 0.18, 1.52],
    },
    ...[-0.56, -0.19, 0.19, 0.56].map((px) => ({
      geometry: cyl(0.052, 0.062, 0.88, 10),
      color: "#fffdf5",
      position: [px, 0.62, 1.4] as Vec3,
    })),
  ];
  const glow: ClayPart[] = [
    {
      geometry: rbox(1.06, 0.54, 0.05, 0.02),
      color: "#ffe59e",
      position: [0, 0.54, 1.39],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** 8. DINH DOC LAP (Rounded modernist concrete palace + bamboo brise-soleil + fountain). */
function addIndependencePalace(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.84,
) {
  const solid: ClayPart[] = [
    {
      geometry: roundedSlabGeometry(5.1, 4.8, 0.06, 0.35, 0.015),
      color: "#60b548",
      position: [0, 0, 0],
    },
    {
      geometry: cyl(0.7, 0.74, 0.14, 20),
      color: "#ebe5d8",
      position: [0, 0.09, 1.3],
    },
    {
      geometry: rbox(4.0, 0.44, 1.62, 0.08),
      color: "#eef2f4",
      position: [0, 0.27, -0.95],
    },
    {
      geometry: rbox(3.7, 0.82, 1.34, 0.08),
      color: "#f8fafb",
      position: [0, 0.9, -0.95],
    },
    {
      geometry: rbox(4.12, 0.13, 1.74, 0.04),
      color: "#e1e7ea",
      position: [0, 1.34, -0.95],
    },
    ...Array.from({ length: 11 }, (_, i) => ({
      geometry: rbox(0.08, 0.76, 0.15, 0.02),
      color: "#fffdf7",
      position: [-1.45 + i * 0.29, 0.9, -0.24] as Vec3,
    })),
    {
      geometry: rbox(0.92, 0.34, 0.62, 0.06),
      color: "#eef2f5",
      position: [0, 1.56, -0.95],
    },
    {
      geometry: cyl(0.02, 0.025, 0.68, 8),
      color: "#d4dce0",
      position: [0, 2.02, -0.78],
    },
    {
      geometry: rbox(0.36, 0.21, 0.03, 0.01),
      color: "#da251d",
      position: [0.18, 2.24, -0.78],
    },
  ];
  const water: ClayPart[] = [
    {
      geometry: cyl(0.58, 0.58, 0.06, 20),
      color: "#38c0e3",
      position: [0, 0.14, 1.3],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.water, water, x, y, z, rotY, scale);
}

/** 9. CAU BA SON & SONG SAI GON (Graceful slanted cable-stayed bridge over turquoise river). */
function addBaSonWaterfront(c: ClayCollector, x: number, y: number, z: number) {
  c.water.push({
    geometry: roundedSlabGeometry(6.0, 6.2, 0.08, 0.45, 0.015),
    color: "#2eaed6",
    position: [x + 0.5, y, z - 0.3],
  });
  c.solid.push({
    geometry: rbox(1.2, 0.16, 6.4, 0.06),
    color: "#dce3e8",
    position: [x - 2.6, y + 0.08, z - 0.2],
  });
  const solid: ClayPart[] = [
    {
      geometry: rbox(6.0, 0.16, 1.15, 0.05),
      color: "#d4dde3",
      position: [0, 0.54, 0],
    },
    {
      geometry: rbox(6.0, 0.05, 0.88, 0.02),
      color: "#656f78",
      position: [0, 0.63, 0],
    },
    {
      geometry: rbox(0.28, 3.0, 0.32, 0.06),
      color: "#fffdf8",
      position: [0.35, 1.78, 0],
      rotation: [0, 0, -0.26],
    },
    ...[-2.0, -1.45, -0.88, -0.3, 1.05, 1.6, 2.15].map((dx, i) => {
      const topX = 0.7 - i * 0.04;
      const topY = 3.05 - (i > 3 ? (i - 3) * 0.32 : i * 0.17);
      const len = Math.hypot(topX - dx, topY - 0.63);
      const ang = Math.atan2(topY - 0.63, topX - dx);
      return {
        geometry: rbox(len, 0.032, 0.032, 0.01),
        color: "#eef6fa",
        position: [(topX + dx) / 2, (topY + 0.63) / 2, 0] as Vec3,
        rotation: [0, 0, ang] as Vec3,
      };
    }),
  ];
  const glow: ClayPart[] = [
    { geometry: sph(0.08, 10, 8), color: "#ffe382", position: [0.74, 3.26, 0] },
  ];
  pushClay(c.solid, solid, x, y, z, Math.PI / 5);
  pushClay(c.glow, glow, x, y, z, Math.PI / 5);
}

/**
 * Tactile soft-beveled clay urban building (cozy Saigon/NYC brick shop or sloped-roof
 * modern glass tower) with framed recessed windows, sills, striped shop awnings,
 * optional black iron zigzag fire escape, rooftop AC units & ground contact AO!
 */
function addClayBuilding(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wallColor: string,
  trimColor: string,
  options?: {
    awning?: string;
    rotY?: number;
    modernGlass?: boolean;
    fireEscape?: boolean;
    slopedRoof?: boolean;
    outerFar?: boolean;
  },
) {
  const rotY = options?.rotY ?? 0;
  const modern = Boolean(options?.modernGlass);
  const far = Boolean(options?.outerFar);
  addGroundAO(c, x, y, z, w * 0.58, d * 0.58, rotY, false);

  const solid: ClayPart[] = [
    // Soft-beveled matte clay main building body
    {
      geometry: far ? box(w, h, d) : rbox(w, h, d, 0.1),
      color: wallColor,
      position: [0, h / 2, 0],
    },
    // Ground-floor storefront base band
    {
      geometry: box(w + 0.06, 0.36, d + 0.06),
      color: trimColor,
      position: [0, 0.18, 0],
    },
    // Soft beveled roof parapet cornice
    {
      geometry: far
        ? box(w + 0.12, 0.12, d + 0.12)
        : rbox(w + 0.14, 0.14, d + 0.14, 0.045),
      color: trimColor,
      position: [0, h + 0.06, 0],
    },
    // Rooftop AC units & skylight hatch (matches reference rooftop details!)
    {
      geometry: box(w * 0.34, 0.24, d * 0.32),
      color: "#b6c2cc",
      position: [-w * 0.18, h + 0.22, -d * 0.14],
    },
    ...(far
      ? []
      : [
          {
            geometry: box(w * 0.2, 0.16, d * 0.2),
            color: "#98a6b3",
            position: [w * 0.2, h + 0.18, d * 0.14] as Vec3,
          },
        ]),
  ];

  if (options?.slopedRoof) {
    solid.push({
      geometry: far
        ? box(w * 0.84, 0.44, d * 0.84)
        : rbox(w * 0.84, 0.44, d * 0.84, 0.08),
      color: trimColor,
      position: [0, h + 0.24, 0],
      rotation: [0, 0, 0.22],
    });
  }

  if (options?.awning) {
    // Striped rounded fabric cafe/shop awning!
    const stripes = 5;
    const sw = (w * 0.8) / stripes;
    for (let i = 0; i < stripes; i++) {
      const sx = -w * 0.4 + (i + 0.5) * sw;
      solid.push({
        geometry: box(sw * 0.96, 0.065, 0.34),
        color: i % 2 === 0 ? options.awning : "#fffaf0",
        position: [sx, 0.52, d / 2 + 0.15],
        rotation: [0.28, 0, 0],
      });
    }
  }

  const floors = Math.max(1, Math.floor((h - 0.3) / 0.48));
  const winParts: ClayPart[] = [];
  const sillParts: ClayPart[] = [];
  if (far) {
    // Clean horizontal ribbon windows on far horizon towers (12 tris vs 2,400 tris!)
    for (let f = 0; f < floors; f++) {
      const wy = 0.58 + f * 0.48;
      if (wy > h - 0.2) continue;
      winParts.push({
        geometry: box(w - 0.24, 0.24, d + 0.04),
        color: modern ? "#6db5db" : f % 2 === 0 ? "#ffe094" : "#567587",
        position: [0, wy, 0],
      });
    }
  } else {
    const cols = Math.max(2, Math.floor(w / 0.58));
    for (let f = 0; f < floors; f++) {
      const wy = 0.56 + f * 0.46;
      if (wy > h - 0.18) continue;
      for (let col = 0; col < cols; col++) {
        const wx = ((col + 0.5) / cols - 0.5) * (w - 0.38);
        const winCol = modern
          ? "#6db5db"
          : (f + col) % 3 === 0
            ? "#ffdf8c"
            : "#4d6e80";
        winParts.push(
          {
            geometry: box(0.24, 0.28, 0.05),
            color: winCol,
            position: [wx, wy, d / 2 + 0.015],
          },
          {
            geometry: box(0.24, 0.28, 0.05),
            color: winCol,
            position: [wx, wy, -d / 2 - 0.015],
          },
        );
        if (!modern) {
          sillParts.push(
            {
              geometry: box(0.29, 0.05, 0.09),
              color: "#f5ebd8",
              position: [wx, wy - 0.15, d / 2 + 0.03],
            },
            {
              geometry: box(0.29, 0.05, 0.09),
              color: "#f5ebd8",
              position: [wx, wy - 0.15, -d / 2 - 0.03],
            },
          );
        }
      }
    }
  }

  // Detailed black iron zigzag exterior fire escape / balcony hugging facade cleanly!
  if (options?.fireEscape && floors >= 2) {
    const metalParts: ClayPart[] = [];
    const bw = w * 0.56;
    for (let f = 0; f < Math.min(3, floors); f++) {
      const by = 0.52 + f * 0.46;
      metalParts.push(
        {
          geometry: box(bw, 0.035, 0.16),
          color: "#2b353d",
          position: [0, by, d / 2 + 0.08],
        },
        {
          geometry: box(bw, 0.028, 0.028),
          color: "#2b353d",
          position: [0, by + 0.14, d / 2 + 0.15],
        },
        {
          geometry: box(0.028, 0.14, 0.028),
          color: "#2b353d",
          position: [-bw / 2 + 0.02, by + 0.07, d / 2 + 0.15],
        },
        {
          geometry: box(0.028, 0.14, 0.028),
          color: "#2b353d",
          position: [bw / 2 - 0.02, by + 0.07, d / 2 + 0.15],
        },
      );
      if (f < Math.min(3, floors) - 1) {
        metalParts.push({
          geometry: box(0.42, 0.03, 0.07),
          color: "#2b353d",
          position: [0, by + 0.23, d / 2 + 0.1],
          rotation: [0, 0, f % 2 === 0 ? 0.64 : -0.64],
        });
      }
    }
    pushClay(c.metal, metalParts, x, y, z, rotY);
  }

  pushClay(c.solid, [...solid, ...sillParts], x, y, z, rotY);
  pushClay(modern ? c.glass : c.glow, winParts, x, y, z, rotY);
}

/** Wrought-iron perimeter park fence segment with rounded finial posts. */
function addParkFence(
  c: ClayCollector,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y: number,
) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const rotY = Math.atan2(dx, dz);
  const posts = Math.max(2, Math.round(len / 0.75));
  const parts: ClayPart[] = [
    {
      geometry: box(0.05, 0.05, len),
      color: "#2e3942",
      position: [0, 0.29, 0],
    },
    {
      geometry: box(0.05, 0.05, len),
      color: "#2e3942",
      position: [0, 0.11, 0],
    },
  ];
  for (let i = 0; i <= posts; i++) {
    const pz = -len / 2 + (i / posts) * len;
    parts.push(
      {
        geometry: cyl(0.036, 0.042, 0.36, 6),
        color: "#263038",
        position: [0, 0.18, pz],
      },
      { geometry: sph(0.048, 6, 5), color: "#263038", position: [0, 0.38, pz] },
    );
  }
  pushClay(c.metal, parts, (x1 + x2) / 2, y, (z1 + z2) / 2, rotY);
}

/** Builds all static Saigon District 1 clay diorama geometry (pure, testable, disposable). */
export function buildSaigonCitySurround(): {
  solid: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  water: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  metal: THREE.BufferGeometry;
  ao: THREE.BufferGeometry;
  propPositions: [number, number][];
} {
  const c: ClayCollector = {
    solid: [],
    glass: [],
    water: [],
    glow: [],
    metal: [],
    ao: [],
    propPositions: [],
  };

  const blockSpan = BLOCK_OUTER - BLOCK_INNER;
  const blockCenter = (BLOCK_INNER + BLOCK_OUTER) / 2;

  // ── 1. ROUNDED-CORNER CENTRAL BOARD PLAZA ISLAND ([-6.85..+6.85]) ─────────
  addRoundedCityBlock(
    c,
    0,
    0,
    PLAZA_HALF * 2,
    PLAZA_HALF * 2,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    1.15,
    "#bd5342",
    "#c6ced6",
  );

  // 4 Hero Focal Vignettes on the Central Plaza corners (100% clear of board & all 8 reserves!)
  const plazaMetro1: [number, number] = [-5.85, 5.85];
  const plazaTruck: [number, number] = [5.95, 5.55];
  const plazaPark: [number, number] = [-5.85, -5.85];
  const plazaMetro2: [number, number] = [5.85, -5.85];
  c.propPositions.push(plazaMetro1, plazaTruck, plazaPark, plazaMetro2);

  // Bottom-Left Plaza Corner: Teal Metro Entrance + Oversized Purple-Gold Bank Vault Safe & Coins!
  addClayMetroEntrance(
    c,
    plazaMetro1[0],
    SAIGON_PLAZA_TOP,
    plazaMetro1[1],
    Math.PI / 4,
    0.78,
  );
  addTreasuryVaultProp(c, -4.55, SAIGON_PLAZA_TOP, 5.9, Math.PI / 6, 0.74);
  addLStreetLamp(c, -5.25, SAIGON_PLAZA_TOP, 6.4, Math.PI / 2);
  addClayTree(c, -6.28, SAIGON_PLAZA_TOP, 4.9, 0.68, "orange");

  // Bottom-Right Plaza Corner (right next to the GO concrete staircase!):
  // Chunky Dark-Teal Armored Cash Truck in dynamic 3/4 view + Cute Blue Kiosk + Chibi Pedestrians!
  addArmoredCashTruck(
    c,
    plazaTruck[0],
    SAIGON_PLAZA_TOP,
    plazaTruck[1],
    Math.PI * 0.25,
    0.82,
  );
  addClayStreetCart(
    c,
    4.65,
    SAIGON_PLAZA_TOP,
    6.05,
    -Math.PI / 6,
    "#3e82bd",
    "kiosk",
    0.74,
  );
  addChibiPedestrian(
    c,
    5.28,
    SAIGON_PLAZA_TOP,
    6.28,
    "#e05648",
    "#3d291c",
    true,
    0.5,
  );
  addChibiPedestrian(
    c,
    6.35,
    SAIGON_PLAZA_TOP,
    4.72,
    "#3e85cf",
    "#593b27",
    false,
    -0.8,
  );
  addChibiPedestrian(
    c,
    6.02,
    SAIGON_PLAZA_TOP,
    4.52,
    "#f2b838",
    "#3d291c",
    false,
    -0.4,
  );
  addLStreetLamp(c, 6.38, SAIGON_PLAZA_TOP, 4.18, 0);

  // Top-Left Plaza Corner: Rounded Autumn/Hoa Mai Park Planter + Yellow A-Frame Barrier!
  c.solid.push({
    geometry: roundedSlabGeometry(1.65, 1.65, 0.14, 0.42, 0.03),
    color: "#72bf49",
    position: [plazaPark[0], SAIGON_PLAZA_TOP, plazaPark[1]],
  });
  addClayTree(c, -6.05, SAIGON_PLAZA_TOP + 0.12, -6.05, 0.78, "olive");
  addClayTree(c, -5.42, SAIGON_PLAZA_TOP + 0.12, -6.25, 0.64, "orange");
  addAFrameBarrier(c, -4.95, SAIGON_PLAZA_TOP, -6.42, 0.25);
  addLStreetLamp(c, -6.4, SAIGON_PLAZA_TOP, -4.95, Math.PI);

  // Top-Right Plaza Corner: Teal Metro Gate #2 + Red Mailbox + Paired A-Frame Barrier + Hoa Mai!
  addClayMetroEntrance(
    c,
    plazaMetro2[0],
    SAIGON_PLAZA_TOP,
    plazaMetro2[1],
    -Math.PI * 0.75,
    0.78,
  );
  addRedMailbox(c, 4.95, SAIGON_PLAZA_TOP, -6.35);
  addAFrameBarrier(c, 6.35, SAIGON_PLAZA_TOP, -4.45, Math.PI / 2 + 0.2);
  addClayTree(c, 6.28, SAIGON_PLAZA_TOP, -5.08, 0.7, "mustard");
  addLStreetLamp(c, 5.2, SAIGON_PLAZA_TOP, -6.38, -Math.PI / 2);

  // ── 2. BLOCK UPPER-RIGHT (z in [-16.2..-8.6]): NHA THO DUC BA + CONG VIEN 30/4 ──
  addRoundedCityBlock(
    c,
    0,
    -blockCenter,
    PLAZA_HALF * 2,
    blockSpan,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
  );
  // Nha Tho Duc Ba Sai Gon (warm Marseille brick & slate spires)
  addNhaThoDucBa(c, -0.35, SAIGON_PLAZA_TOP, -10.55, 0, 0.78);

  // Miniature Cong Vien 30/4 (Central Park style!): rounded lush grass + S-curved path + arched gate!
  c.solid.push({
    geometry: roundedSlabGeometry(5.15, 6.05, 0.05, 0.45, 0.015),
    color: "#7cc24e",
    position: [4.15, SAIGON_PLAZA_TOP, -12.25],
  });
  c.solid.push({
    geometry: curvedPathGeometry(
      [
        [3.35, -9.22],
        [3.15, -10.25],
        [4.15, -11.45],
        [5.05, -12.75],
        [4.2, -14.15],
        [4.9, -15.2],
      ],
      0.34,
      0.04,
    ),
    color: "#f2d6a6",
    position: [0, SAIGON_PLAZA_TOP + 0.03, 0],
  });
  addParkFence(c, 1.62, -9.24, 2.88, -9.24, SAIGON_PLAZA_TOP);
  addParkFence(c, 3.84, -9.24, 6.68, -9.24, SAIGON_PLAZA_TOP);
  addParkFence(c, 6.68, -9.24, 6.68, -15.25, SAIGON_PLAZA_TOP);
  addParkFence(c, 1.62, -15.25, 6.68, -15.25, SAIGON_PLAZA_TOP);
  // Curved arched black wrought-iron park entrance gate facing the board (visible in default 1.0x view!)
  c.metal.push(
    {
      geometry: cyl(0.06, 0.07, 0.86, 10),
      color: "#263038",
      position: [2.9, SAIGON_PLAZA_TOP + 0.43, -9.24],
    },
    {
      geometry: cyl(0.06, 0.07, 0.86, 10),
      color: "#263038",
      position: [3.82, SAIGON_PLAZA_TOP + 0.43, -9.24],
    },
    {
      geometry: new THREE.TorusGeometry(0.46, 0.048, 8, 16, Math.PI),
      color: "#263038",
      position: [3.36, SAIGON_PLAZA_TOP + 0.84, -9.24],
    },
  );
  addClayBench(c, 4.35, SAIGON_PLAZA_TOP + 0.04, -11.8, 0.55);
  addClayBench(c, 2.75, SAIGON_PLAZA_TOP + 0.04, -12.95, -0.4);
  addClayTree(c, 2.35, SAIGON_PLAZA_TOP + 0.04, -10.0, 0.92, "orange");
  addClayTree(c, 2.6, SAIGON_PLAZA_TOP + 0.04, -14.0, 1.0, "olive");
  addClayTree(c, 5.15, SAIGON_PLAZA_TOP + 0.04, -13.9, 0.96, "green");
  addClayTree(c, 5.7, SAIGON_PLAZA_TOP + 0.04, -11.4, 0.9, "mustard");
  addClayTree(c, 5.35, SAIGON_PLAZA_TOP + 0.04, -9.95, 0.82, "olive");
  addChibiPedestrian(
    c,
    3.42,
    SAIGON_PLAZA_TOP + 0.04,
    -10.5,
    "#e05a47",
    "#3d291c",
    true,
    0.3,
  );
  addChibiPedestrian(
    c,
    3.78,
    SAIGON_PLAZA_TOP + 0.04,
    -10.8,
    "#3b80c4",
    "#5c3d28",
    false,
    -0.6,
  );
  // Blue newsstand kiosk + red-and-white striped Banh Mi / hotdog cart beside park!
  addClayStreetCart(
    c,
    5.4,
    SAIGON_PLAZA_TOP,
    -8.88,
    0,
    "#e0483a",
    "cart",
    0.78,
  );
  addClayStreetCart(
    c,
    2.1,
    SAIGON_PLAZA_TOP,
    -8.92,
    0,
    "#3e82bd",
    "kiosk",
    0.72,
  );
  addLStreetLamp(c, 4.65, SAIGON_PLAZA_TOP, -8.85, Math.PI / 2);

  // Buu Dien Trung Tam Sai Gon on the left side of the Upper-Right block
  addBuuDienTrungTam(c, -4.15, SAIGON_PLAZA_TOP, -10.35, 0, 0.78);
  addRedMailbox(c, -5.6, SAIGON_PLAZA_TOP, -8.9);
  addAFrameBarrier(c, -2.35, SAIGON_PLAZA_TOP, -8.9, -0.18);
  addClayTree(c, -6.15, SAIGON_PLAZA_TOP, -9.5, 0.86, "olive");
  addClayTree(c, -6.0, SAIGON_PLAZA_TOP, -14.1, 0.92, "mustard");

  // ── 3. BLOCK UPPER-LEFT (x in [-16.2..-8.6]): CHO BEN THANH + BRICK SHOPHOUSES ──
  addRoundedCityBlock(
    c,
    -blockCenter,
    0,
    blockSpan,
    PLAZA_HALF * 2,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
  );
  addChoBenThanh(c, -10.45, SAIGON_PLAZA_TOP, 2.15, Math.PI / 2, 0.84);
  addLStreetLamp(c, -8.88, SAIGON_PLAZA_TOP, 4.3, 0);
  addLStreetLamp(c, -8.88, SAIGON_PLAZA_TOP, 0.0, 0);
  addChibiPedestrian(
    c,
    -9.05,
    SAIGON_PLAZA_TOP,
    2.55,
    "#e88835",
    "#3d291c",
    true,
    0.9,
  );
  addChibiPedestrian(
    c,
    -9.12,
    SAIGON_PLAZA_TOP,
    1.65,
    "#328c68",
    "#4d3220",
    false,
    0.4,
  );
  // Cozy soft-beveled brown-brick & pastel corner shops with orange/teal awnings & iron fire escape!
  addClayBuilding(
    c,
    -10.35,
    SAIGON_PLAZA_TOP,
    -2.2,
    2.25,
    1.95,
    2.1,
    "#c98b5b",
    "#96613d",
    {
      awning: "#eb8b34",
      rotY: Math.PI / 2,
      fireEscape: true,
    },
  );
  addClayBuilding(
    c,
    -13.9,
    SAIGON_PLAZA_TOP,
    -2.5,
    2.15,
    2.5,
    2.1,
    "#b87a52",
    "#7d4f32",
    {
      rotY: Math.PI / 2,
      fireEscape: true,
    },
  );
  addClayBuilding(
    c,
    -10.4,
    SAIGON_PLAZA_TOP,
    -5.2,
    2.1,
    1.75,
    1.9,
    "#f0d7a3",
    "#b8553d",
    {
      awning: "#2f8c73",
      rotY: Math.PI / 2,
    },
  );
  addClayBuilding(
    c,
    -13.9,
    SAIGON_PLAZA_TOP,
    5.2,
    2.2,
    2.25,
    2.1,
    "#e6b489",
    "#a34d36",
    {
      rotY: Math.PI / 2,
    },
  );
  addClayTree(c, -9.1, SAIGON_PLAZA_TOP, -4.0, 0.84, "olive");
  addClayTree(c, -9.1, SAIGON_PLAZA_TOP, 5.55, 0.88, "orange");
  addAFrameBarrier(c, -8.88, SAIGON_PLAZA_TOP, -0.75, 0.35);

  // ── 4. BLOCK LOWER-RIGHT (x in [+8.6..+16.2]): BITEXCO + LANDMARK 81 + GLASS TOWERS ──
  addRoundedCityBlock(
    c,
    blockCenter,
    0,
    blockSpan,
    PLAZA_HALF * 2,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
    "#ad5748",
  );
  addBitexcoTower(c, 9.95, SAIGON_PLAZA_TOP, -2.25, 0, 0.8);
  addLandmark81(c, 11.4, SAIGON_PLAZA_TOP, -5.3, 0.78);
  // Modern sloped-roof blue-gray glass skyscrapers framing bottom-right corner!
  addClayBuilding(
    c,
    10.35,
    SAIGON_PLAZA_TOP,
    2.1,
    2.35,
    2.15,
    2.35,
    "#8ab3c9",
    "#5c7f94",
    {
      awning: "#f2b838",
      rotY: -Math.PI / 2,
      modernGlass: true,
      slopedRoof: true,
    },
  );
  addClayBuilding(
    c,
    13.8,
    SAIGON_PLAZA_TOP,
    1.9,
    2.2,
    2.95,
    2.2,
    "#9cb8cc",
    "#668296",
    {
      rotY: -Math.PI / 2,
      modernGlass: true,
      slopedRoof: true,
    },
  );
  addClayBuilding(
    c,
    10.8,
    SAIGON_PLAZA_TOP,
    5.2,
    2.1,
    1.8,
    1.9,
    "#e8d5b3",
    "#b8563f",
    {
      awning: "#2f89c9",
      rotY: -Math.PI / 2,
    },
  );
  addClayStreetCart(
    c,
    9.0,
    SAIGON_PLAZA_TOP,
    0.15,
    -Math.PI / 2,
    "#3e82bd",
    "kiosk",
    0.74,
  );
  addClayTree(c, 9.05, SAIGON_PLAZA_TOP, -4.0, 0.82, "mustard");
  addClayTree(c, 9.05, SAIGON_PLAZA_TOP, 3.9, 0.86, "olive");
  addLStreetLamp(c, 8.88, SAIGON_PLAZA_TOP, -0.85, Math.PI);
  addLStreetLamp(c, 8.88, SAIGON_PLAZA_TOP, 3.3, Math.PI);

  // ── 5. BLOCK LOWER-LEFT (z in [+8.6..+16.2]): UBND TP.HCM + FENCED PARK STRIP + PHO DI BO ──
  addRoundedCityBlock(
    c,
    0,
    blockCenter,
    PLAZA_HALF * 2,
    blockSpan,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
  );
  // Iconic fenced linear park strip beside the yellow taxi avenue (matches reference bottom-left!)
  c.solid.push({
    geometry: roundedSlabGeometry(5.1, 1.35, 0.05, 0.28, 0.015),
    color: "#77bf4b",
    position: [-2.85, SAIGON_PLAZA_TOP, 9.55],
  });
  addParkFence(c, -5.35, 8.92, -0.35, 8.92, SAIGON_PLAZA_TOP);
  addParkFence(c, -5.35, 10.18, -0.35, 10.18, SAIGON_PLAZA_TOP);
  addParkFence(c, -5.35, 8.92, -5.35, 10.18, SAIGON_PLAZA_TOP);
  addParkFence(c, -0.35, 8.92, -0.35, 10.18, SAIGON_PLAZA_TOP);
  addClayTree(c, -4.3, SAIGON_PLAZA_TOP + 0.04, 9.55, 0.84, "orange");
  addClayTree(c, -2.8, SAIGON_PLAZA_TOP + 0.04, 9.55, 0.88, "olive");
  addClayTree(c, -1.3, SAIGON_PLAZA_TOP + 0.04, 9.55, 0.82, "mustard");
  addCityHallSaigon(c, -2.55, SAIGON_PLAZA_TOP, 12.15, Math.PI, 0.78);
  // Pho Di Bo Nguyen Hue stone promenade + glowing Lotus Fountain + fenced park edge!
  c.solid.push(
    {
      geometry: roundedSlabGeometry(5.3, 5.5, 0.04, 0.4, 0.015),
      color: "#ede4d1",
      position: [3.1, SAIGON_PLAZA_TOP, 11.8],
    },
    {
      geometry: cyl(0.96, 1.06, 0.15, 22),
      color: "#f6ecd8",
      position: [2.45, SAIGON_PLAZA_TOP + 0.085, 10.55],
    },
    {
      geometry: cyl(0.26, 0.36, 0.4, 14),
      color: "#f2c14e",
      position: [2.45, SAIGON_PLAZA_TOP + 0.25, 10.55],
    },
  );
  c.water.push({
    geometry: cyl(0.82, 0.82, 0.08, 22),
    color: "#38c2e3",
    position: [2.45, SAIGON_PLAZA_TOP + 0.135, 10.55],
  });
  c.glow.push({
    geometry: sph(0.14, 12, 10),
    color: "#ffe680",
    position: [2.45, SAIGON_PLAZA_TOP + 0.54, 10.55],
  });
  addClayTree(c, 0.8, SAIGON_PLAZA_TOP + 0.04, 9.6, 0.86, "mustard");
  addClayTree(c, 4.8, SAIGON_PLAZA_TOP + 0.04, 9.7, 0.86, "orange");
  addClayTree(c, 1.1, SAIGON_PLAZA_TOP + 0.04, 13.8, 0.9, "olive");
  addClayTree(c, 5.0, SAIGON_PLAZA_TOP + 0.04, 13.8, 0.9, "mustard");
  addClayStreetCart(
    c,
    1.9,
    SAIGON_PLAZA_TOP + 0.04,
    9.2,
    Math.PI,
    "#e0483a",
    "cart",
    0.78,
  );
  addClayBench(c, 4.2, SAIGON_PLAZA_TOP + 0.04, 12.1, Math.PI);
  addChibiPedestrian(
    c,
    2.5,
    SAIGON_PLAZA_TOP + 0.04,
    9.4,
    "#d94336",
    "#3d291c",
    true,
    2.4,
  );
  addChibiPedestrian(
    c,
    3.15,
    SAIGON_PLAZA_TOP + 0.04,
    9.6,
    "#2b78c7",
    "#4f3422",
    false,
    3.1,
  );
  addClayTree(c, -5.6, SAIGON_PLAZA_TOP, 9.7, 0.86, "green");
  addLStreetLamp(c, -4.6, SAIGON_PLAZA_TOP, 8.9, -Math.PI / 2);

  // ── 6. FOUR DIAGONAL CORNER BLOCKS (ALL ROUNDED!) ─────────────────────────
  addRoundedCityBlock(
    c,
    -blockCenter,
    -blockCenter,
    blockSpan,
    blockSpan,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
  );
  addSaigonOperaHouse(c, -11.8, SAIGON_PLAZA_TOP, -11.8, Math.PI / 4, 0.84);
  addClayTree(c, -9.8, SAIGON_PLAZA_TOP, -9.8, 0.86, "mustard");
  addClayTree(c, -15.2, SAIGON_PLAZA_TOP, -10.2, 0.88, "olive");
  addClayTree(c, -10.2, SAIGON_PLAZA_TOP, -15.2, 0.86, "green");

  addRoundedCityBlock(
    c,
    -blockCenter,
    blockCenter,
    blockSpan,
    blockSpan,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
  );
  addIndependencePalace(c, -12.2, SAIGON_PLAZA_TOP, 12.2, Math.PI / 4, 0.84);
  addClayTree(c, -9.8, SAIGON_PLAZA_TOP, 9.8, 0.88, "green");

  addRoundedCityBlock(
    c,
    blockCenter,
    -blockCenter,
    blockSpan,
    blockSpan,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
    "#8f6f5e",
  );
  addBaSonWaterfront(c, 12.6, SAIGON_PLAZA_TOP, -12.6);
  addClayTree(c, 9.8, SAIGON_PLAZA_TOP, -10.0, 0.84, "olive");

  addRoundedCityBlock(
    c,
    blockCenter,
    blockCenter,
    blockSpan,
    blockSpan,
    SAIGON_ROAD_Y,
    SAIGON_PLAZA_TOP,
    0.85,
  );
  addClayBuilding(
    c,
    11.2,
    SAIGON_PLAZA_TOP,
    11.2,
    2.45,
    2.65,
    2.45,
    "#7ea8c4",
    "#52748c",
    {
      awning: "#f2b838",
      rotY: -Math.PI / 2,
      modernGlass: true,
      slopedRoof: true,
    },
  );
  addClayBuilding(
    c,
    14.4,
    SAIGON_PLAZA_TOP,
    11.4,
    2.1,
    2.0,
    2.1,
    "#e8b474",
    "#a85336",
    {
      awning: "#d94336",
      rotY: Math.PI,
    },
  );
  addClayBuilding(
    c,
    11.4,
    SAIGON_PLAZA_TOP,
    14.4,
    2.3,
    1.85,
    2.0,
    "#f2dca4",
    "#b8573d",
    {
      awning: "#2c8c69",
      rotY: Math.PI,
    },
  );
  addClayTree(c, 14.6, SAIGON_PLAZA_TOP, 14.6, 0.94, "orange");

  // ── 7. OUTER METROPOLITAN SKYLINE RING (x,z in +-18.5..+-29.2) ────────────
  const outerMid = (OUTER_BLOCK_INNER + 29.2) / 2;
  const outerDepth = 29.2 - OUTER_BLOCK_INNER;
  const outerCoords: readonly [number, number, number, number][] = [
    [-outerMid, -blockCenter, outerDepth, blockSpan],
    [-outerMid, 0, outerDepth, PLAZA_HALF * 2],
    [-outerMid, blockCenter, outerDepth, blockSpan],
    [outerMid, -blockCenter, outerDepth, blockSpan],
    [outerMid, 0, outerDepth, PLAZA_HALF * 2],
    [outerMid, blockCenter, outerDepth, blockSpan],
    [-blockCenter, -outerMid, blockSpan, outerDepth],
    [0, -outerMid, PLAZA_HALF * 2, outerDepth],
    [blockCenter, -outerMid, blockSpan, outerDepth],
    [-blockCenter, outerMid, blockSpan, outerDepth],
    [0, outerMid, PLAZA_HALF * 2, outerDepth],
    [blockCenter, outerMid, blockSpan, outerDepth],
    [-outerMid, -outerMid, outerDepth, outerDepth],
    [outerMid, -outerMid, outerDepth, outerDepth],
    [-outerMid, outerMid, outerDepth, outerDepth],
    [outerMid, outerMid, outerDepth, outerDepth],
  ];
  const outerWalls = [
    "#d8c6a8",
    "#c2d1db",
    "#e3c49d",
    "#b0c8d9",
    "#dbbfa9",
    "#c9d6cc",
  ];
  outerCoords.forEach(([bx, bz, bw, bd], i) => {
    addRoundedCityBlock(
      c,
      bx,
      bz,
      bw,
      bd,
      SAIGON_ROAD_Y,
      SAIGON_PLAZA_TOP,
      0.75,
      "#a66355",
      "#ced7de",
      true,
    );
    const subCount = bw > 11 || bd > 11 ? 3 : 2;
    for (let k = 0; k < subCount; k++) {
      const spread = subCount === 3 ? (k - 1) * 4.2 : (k - 0.5) * 3.2;
      const px = bw > bd ? bx + spread : bx + (k % 2 === 0 ? -1.5 : 1.5);
      const pz = bd >= bw ? bz + spread : bz + (k % 2 === 0 ? -1.5 : 1.5);
      const h = 1.5 + ((i * 5 + k * 3) % 5) * 0.48;
      addClayBuilding(
        c,
        px,
        SAIGON_PLAZA_TOP,
        pz,
        2.3,
        h,
        2.2,
        outerWalls[(i + k) % outerWalls.length],
        "#7d8e9c",
        {
          modernGlass: (i + k) % 3 === 1,
          slopedRoof: (i + k) % 4 === 0,
          outerFar: true,
        },
      );
    }
    addClayTree(
      c,
      bx + bw * 0.28,
      SAIGON_PLAZA_TOP,
      bz + bd * 0.28,
      0.84,
      i % 2 === 0 ? "olive" : "mustard",
    );
  });

  const safeBake = (parts: ClayPart[]) =>
    bake(
      parts.length > 0
        ? parts
        : [{ geometry: rbox(0.002, 0.002, 0.002, 0.0005), color: "#000000" }],
    );

  return {
    solid: safeBake(c.solid),
    glass: safeBake(c.glass),
    water: safeBake(c.water),
    glow: safeBake(c.glow),
    metal: safeBake(c.metal),
    ao: safeBake(c.ao),
    propPositions: c.propPositions,
  };
}

// ── SCULPTED ANIMATED CHIBI SAIGON TRAFFIC (Real Wheels, Beveled Bodies, Glass!) ──

export type VehicleSpec = {
  readonly loopRadius: number;
  readonly laneOffset: number;
  readonly dir: 1 | -1;
  readonly speed: number;
  readonly phase: number;
  readonly color: string;
  readonly isBus: boolean;
};

const SAIGON_CARS: readonly VehicleSpec[] = [
  // Two iconic yellow taxis driving in line on the bottom-left avenue (reference detail!)
  {
    loopRadius: INNER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.038,
    phase: 0.08,
    color: "#f5c02e",
    isBus: false,
  },
  {
    loopRadius: INNER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.038,
    phase: 0.125,
    color: "#f5c02e",
    isBus: false,
  },
  {
    loopRadius: INNER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.038,
    phase: 0.36,
    color: "#2ea85d",
    isBus: false,
  },
  {
    loopRadius: INNER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.038,
    phase: 0.64,
    color: "#f5c02e",
    isBus: false,
  },
  {
    loopRadius: INNER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.038,
    phase: 0.86,
    color: "#4382c9",
    isBus: false,
  },
  // Counter-clockwise inner lane
  {
    loopRadius: INNER_ROAD,
    laneOffset: -0.42,
    dir: -1,
    speed: 0.034,
    phase: 0.15,
    color: "#4382c9",
    isBus: false,
  },
  {
    loopRadius: INNER_ROAD,
    laneOffset: -0.42,
    dir: -1,
    speed: 0.034,
    phase: 0.42,
    color: "#f5c02e",
    isBus: false,
  },
  {
    loopRadius: INNER_ROAD,
    laneOffset: -0.42,
    dir: -1,
    speed: 0.034,
    phase: 0.72,
    color: "#e35b44",
    isBus: false,
  },
  // Outer ring cars
  {
    loopRadius: OUTER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.024,
    phase: 0.1,
    color: "#f5c02e",
    isBus: false,
  },
  {
    loopRadius: OUTER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.024,
    phase: 0.54,
    color: "#2ea85d",
    isBus: false,
  },
  {
    loopRadius: OUTER_ROAD,
    laneOffset: -0.42,
    dir: -1,
    speed: 0.022,
    phase: 0.3,
    color: "#4382c9",
    isBus: false,
  },
  {
    loopRadius: OUTER_ROAD,
    laneOffset: -0.42,
    dir: -1,
    speed: 0.022,
    phase: 0.78,
    color: "#f5c02e",
    isBus: false,
  },
];

const SAIGON_BUSES: readonly VehicleSpec[] = [
  {
    loopRadius: INNER_ROAD,
    laneOffset: -0.42,
    dir: -1,
    speed: 0.031,
    phase: 0.92,
    color: "#3b89cf",
    isBus: true,
  },
  {
    loopRadius: OUTER_ROAD,
    laneOffset: 0.42,
    dir: 1,
    speed: 0.022,
    phase: 0.34,
    color: "#3b89cf",
    isBus: true,
  },
];

function sampleSquareLoop(
  t: number,
  radius: number,
  out: { x: number; z: number; yaw: number },
) {
  const u = ((t % 1) + 1) % 1;
  const seg = u * 4;
  const side = Math.floor(seg);
  const f = seg - side;
  const span = radius * 2;
  if (side === 0) {
    out.x = -radius + f * span;
    out.z = radius;
    out.yaw = 0;
  } else if (side === 1) {
    out.x = radius;
    out.z = radius - f * span;
    out.yaw = Math.PI / 2;
  } else if (side === 2) {
    out.x = radius - f * span;
    out.z = -radius;
    out.yaw = Math.PI;
  } else {
    out.x = -radius;
    out.z = -radius + f * span;
    out.yaw = -Math.PI / 2;
  }
}

export function VehicleFleet({
  specs,
  isBus,
  animated,
  atmosphere,
}: {
  specs: readonly VehicleSpec[];
  isBus: boolean;
  animated: boolean;
  atmosphere: AtmosphereMode;
}) {
  const geos = useMemo(() => buildChibiVehicleMeshParts(isBus), [isBus]);
  const shadowGeo = useMemo(
    () =>
      new THREE.CircleGeometry(1, 14)
        .rotateX(-Math.PI / 2)
        .scale(isBus ? 0.66 : 0.44, 1, isBus ? 0.3 : 0.26),
    [isBus],
  );
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const trimRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const lightRef = useRef<THREE.InstancedMesh>(null);
  const aoRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const sample = useMemo(() => ({ x: 0, z: 0, yaw: 0 }), []);

  useEffect(
    () => () => {
      geos.body.dispose();
      geos.trim.dispose();
      geos.glass.dispose();
      geos.lights.dispose();
      shadowGeo.dispose();
    },
    [geos, shadowGeo],
  );

  useEffect(() => {
    const bodies = bodyRef.current;
    if (!bodies) return;
    const col = new THREE.Color();
    specs.forEach((v, i) => {
      bodies.setColorAt(i, col.set(v.color));
    });
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  }, [specs]);

  useFrame(({ clock }) => {
    const bodies = bodyRef.current;
    const trims = trimRef.current;
    const glasses = glassRef.current;
    const lights = lightRef.current;
    const aos = aoRef.current;
    if (!bodies || !trims || !glasses || !lights || !aos) return;
    const time = animated ? clock.elapsedTime : 0;
    for (let i = 0; i < specs.length; i++) {
      const v = specs[i];
      const r = v.loopRadius + v.laneOffset;
      const t = v.phase + time * v.speed * v.dir;
      sampleSquareLoop(t, r, sample);
      const yaw = v.dir === 1 ? sample.yaw : sample.yaw + Math.PI;
      dummy.position.set(sample.x, SAIGON_ROAD_Y + 0.008, sample.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      trims.setMatrixAt(i, dummy.matrix);
      glasses.setMatrixAt(i, dummy.matrix);
      lights.setMatrixAt(i, dummy.matrix);
      aos.setMatrixAt(i, dummy.matrix);
    }
    bodies.instanceMatrix.needsUpdate = true;
    trims.instanceMatrix.needsUpdate = true;
    glasses.instanceMatrix.needsUpdate = true;
    lights.instanceMatrix.needsUpdate = true;
    aos.instanceMatrix.needsUpdate = true;
  });

  const headGlow =
    atmosphere === "night" ? 2.1 : atmosphere === "sunset" ? 1.25 : 0.35;

  return (
    <group>
      <instancedMesh
        ref={aoRef}
        args={[shadowGeo, undefined, specs.length]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          color="#2c3a4c"
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={bodyRef}
        args={[geos.body, undefined, specs.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.34} metalness={0.08} />
      </instancedMesh>
      <instancedMesh
        ref={trimRef}
        args={[geos.trim, undefined, specs.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.14} />
      </instancedMesh>
      <instancedMesh
        ref={glassRef}
        args={[geos.glass, undefined, specs.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial vertexColors roughness={0.18} metalness={0.42} />
      </instancedMesh>
      <instancedMesh
        ref={lightRef}
        args={[geos.lights, undefined, specs.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          vertexColors
          emissive="#ffe28a"
          emissiveIntensity={headGlow}
          toneMapped={atmosphere === "day"}
        />
      </instancedMesh>
    </group>
  );
}

export function SaigonCitySurround({
  atmosphere,
  animated = true,
}: {
  atmosphere: AtmosphereMode;
  animated?: boolean;
}) {
  const city = useMemo(buildSaigonCitySurround, []);
  const groundTex = useMemo(
    () => createSaigonGroundTexture(atmosphere),
    [atmosphere],
  );

  useEffect(
    () => () => {
      city.solid.dispose();
      city.glass.dispose();
      city.water.dispose();
      city.glow.dispose();
      city.metal.dispose();
      city.ao.dispose();
    },
    [city],
  );
  useEffect(() => () => groundTex?.dispose(), [groundTex]);

  const nightBoost =
    atmosphere === "night" ? 2.1 : atmosphere === "sunset" ? 1.25 : 0.42;

  return (
    <group name="saigon-district1-metropolis">
      {/* Smooth matte low-saturation gray asphalt road grid */}
      <mesh
        position={[0, SAIGON_ROAD_Y, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        renderOrder={7}
      >
        <planeGeometry args={[CITY_EXTENT * 2, CITY_EXTENT * 2]} />
        <meshStandardMaterial
          map={groundTex ?? undefined}
          color={groundTex ? "#ffffff" : "#737b84"}
          roughness={0.92}
          metalness={0.01}
        />
      </mesh>
      {/* Crisp cool-tinted ground contact ambient occlusion under blocks, buildings & trees */}
      <mesh geometry={city.ao} renderOrder={8}>
        <meshBasicMaterial
          vertexColors
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>
      {/* Smooth matte-clay & plastic sidewalks, parks, landmarks, trees & chibi NPCs */}
      <mesh geometry={city.solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.78} metalness={0.02} />
      </mesh>
      {/* Reflective skyscraper glass (Bitexco, Landmark 81, modern corner towers) */}
      <mesh geometry={city.glass} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.16} metalness={0.48} />
      </mesh>
      {/* Saigon Riverfront & lotus park fountains */}
      <mesh geometry={city.water} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.12}
          metalness={0.22}
          transparent
          opacity={0.9}
        />
      </mesh>
      {/* Dark iron park fences, arched park gate, fire escapes & L-shaped streetlamps */}
      <mesh geometry={city.metal} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.46} metalness={0.48} />
      </mesh>
      {/* Warm architectural lighting, stained glass, helipad beacon & globe lamps */}
      <mesh geometry={city.glow}>
        <meshStandardMaterial
          vertexColors
          emissive="#ffcf6b"
          emissiveIntensity={nightBoost}
          roughness={0.22}
          toneMapped={atmosphere === "day"}
        />
      </mesh>
      {/* Sculpted chibi Saigon taxis, sedans & buses with real tires & glass */}
      <VehicleFleet
        specs={SAIGON_CARS}
        isBus={false}
        animated={animated}
        atmosphere={atmosphere}
      />
      <VehicleFleet
        specs={SAIGON_BUSES}
        isBus={true}
        animated={animated}
        atmosphere={atmosphere}
      />
    </group>
  );
}

/** Check exported for unit tests: keeps the board & 8 reserve anchors unobstructed. */
export const SAIGON_BOARD_CLEAR_EDGE = BOARD_HALF + 0.35;
