import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CountryMapId } from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { LAWN_TOP, type Vec3 } from "./board-layout.js";
import { bake } from "./Landmarks.js";
import {
  CAROUSEL,
  COUNTRY_LANDMARK_SCALE,
  FERRIS_WHEEL,
  HELIPAD,
  POND,
} from "./town-layout.js";

type Part = {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  matrix?: THREE.Matrix4;
};

type BakedDiorama = {
  solid: THREE.BufferGeometry;
  metallic: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
};

const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (rt: number, rb: number, h: number, s = 12) =>
  new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r: number, h: number, s = 12) => new THREE.ConeGeometry(r, h, s);
const sph = (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);

/**
 * Helper to translate & rotate a local landmark part list onto one of the 4
 * pre-verified park pads (facing the isometric camera at rotationY = Math.PI/4).
 * Uses an exact Matrix4 composition so parts with X/Z tilt never skew.
 */
function placeOnPad(
  pad: readonly [number, number],
  parts: Part[],
  rotationY = Math.PI / 4,
  padScale = 1,
): Part[] {
  const padMat = new THREE.Matrix4()
    .makeTranslation(pad[0], 0, pad[1])
    .multiply(new THREE.Matrix4().makeRotationY(rotationY))
    .multiply(
      new THREE.Matrix4().makeScale(padScale, padScale * 1.22, padScale),
    );
  const localObj = new THREE.Object3D();
  return parts.map((part) => {
    const [lx, ly, lz] = part.position ?? [0, 0, 0];
    const [rx, ry, rz] = part.rotation ?? [0, 0, 0];
    const [sx, sy, sz] = part.scale ?? [1, 1, 1];
    localObj.position.set(lx, ly, lz);
    localObj.rotation.set(rx, ry, rz, "XYZ");
    localObj.scale.set(sx, sy, sz);
    localObj.updateMatrix();
    const matrix = padMat.clone().multiply(localObj.matrix);
    return {
      geometry: part.geometry,
      color: part.color,
      matrix,
    };
  });
}

function emptyGeo(): THREE.BufferGeometry {
  return bake([{ geometry: box(0.001, 0.001, 0.001), color: "#000000" }]);
}

function padScaleFor(pad: readonly [number, number]): number {
  if (pad === CAROUSEL.position) return 1.22;
  if (pad === POND.position) return 1.16;
  if (pad === HELIPAD.position) return 1.24;
  return 1.06;
}

function buildCountryDiorama(countryMap: CountryMapId): BakedDiorama {
  const solid: Part[] = [];
  const metallic: Part[] = [];
  const glow: Part[] = [];

  const addPad = (
    pad: readonly [number, number],
    s: Part[],
    m: Part[] = [],
    g: Part[] = [],
    rot = Math.PI / 4,
  ) => {
    const scale = padScaleFor(pad) * COUNTRY_LANDMARK_SCALE;
    solid.push(...placeOnPad(pad, s, rot, scale));
    metallic.push(...placeOnPad(pad, m, rot, scale));
    glow.push(...placeOnPad(pad, g, rot, scale));
  };

  switch (countryMap) {
    // ── VIỆT NAM ─────────────────────────────────────────────────────────────
    // 1. Landmark 81 (TP.HCM) on FERRIS_WHEEL pad
    // 2. Chùa Một Cột (Hà Nội) on CAROUSEL pad
    // 3. Vịnh Hạ Long (Hòn Trống Mái & đảo đá vôi) on POND pad
    // 4. Cầu Vàng Bà Nà (Đôi bàn tay đá nâng cầu vàng) on HELIPAD pad
    case "vn": {
      // Landmark 81: bundled bamboo-tube glass supertall skyscraper (25 tubes)
      const lmSolid: Part[] = [
        // Marble & emerald garden podium
        {
          geometry: cyl(0.24, 0.26, 0.036, 18),
          color: "#ebe3d2",
          position: [0, 0.018, 0],
        },
        {
          geometry: box(0.32, 0.055, 0.32),
          color: "#cfdbe3",
          position: [0, 0.062, 0],
        },
      ];
      const lmMetal: Part[] = [];
      const lmGlow: Part[] = [];
      // 5x5 clustered bamboo glass tubes with iconic terraced silhouette
      const heights = [
        [0.24, 0.34, 0.42, 0.32, 0.22],
        [0.36, 0.52, 0.62, 0.5, 0.34],
        [0.44, 0.64, 0.82, 0.66, 0.42],
        [0.32, 0.48, 0.6, 0.46, 0.3],
        [0.2, 0.3, 0.38, 0.28, 0.18],
      ];
      const tubeW = 0.046;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const h = heights[r][c];
          const x = (c - 2) * tubeW;
          const z = (r - 2) * tubeW;
          const shade =
            (r + c) % 2 === 0
              ? h > 0.6
                ? "#7ec8e8"
                : "#65b5db"
              : h > 0.6
                ? "#a1ddf5"
                : "#7bc1e4";
          lmMetal.push({
            geometry: box(tubeW * 0.9, h, tubeW * 0.9),
            color: shade,
            position: [x, 0.09 + h / 2, z],
          });
          // Iconic vertical glowing rooftop rim on each bamboo tube
          if (h >= 0.38) {
            lmGlow.push({
              geometry: box(tubeW * 0.94, 0.014, tubeW * 0.94),
              color: h > 0.7 ? "#ffe37a" : "#7ee8ff",
              position: [x, 0.09 + h + 0.007, z],
            });
          }
        }
      }
      // Crown antenna spire
      lmMetal.push({
        geometry: cyl(0.005, 0.012, 0.14, 8),
        color: "#e8f6ff",
        position: [0, 0.96, 0],
      });
      lmGlow.push({
        geometry: sph(0.018, 8, 8),
        color: "#ffe470",
        position: [0, 1.03, 0],
      });
      addPad(FERRIS_WHEEL.position, lmSolid, lmMetal, lmGlow);

      // Chùa Một Cột (One Pillar Pagoda, Hà Nội) over square emerald lotus pond
      const c1Solid: Part[] = [
        // Square stone pond rim + emerald lotus water
        {
          geometry: box(0.42, 0.026, 0.42),
          color: "#dfd4be",
          position: [0, 0.013, 0],
        },
        {
          geometry: box(0.36, 0.028, 0.36),
          color: "#2fa594",
          position: [0, 0.016, 0],
        },
        // Single iconic stone pillar rising from water
        {
          geometry: cyl(0.042, 0.048, 0.14, 12),
          color: "#c7bfb2",
          position: [0, 0.095, 0],
        },
        // Radial wooden lotus brackets (hệ thống kèo chống hoa sen)
        ...[0, 1, 2, 3].map((i) => ({
          geometry: box(0.022, 0.07, 0.12),
          color: "#7a3b22",
          position: [
            Math.cos((i * Math.PI) / 2 + Math.PI / 4) * 0.055,
            0.145,
            Math.sin((i * Math.PI) / 2 + Math.PI / 4) * 0.055,
          ] as Vec3,
          rotation: [0, (i * Math.PI) / 2 + Math.PI / 4, 0.42] as Vec3,
        })),
        // Wooden pavilion deck & crimson shrine walls
        {
          geometry: box(0.22, 0.024, 0.22),
          color: "#8c4627",
          position: [0, 0.178, 0],
        },
        {
          geometry: box(0.17, 0.095, 0.17),
          color: "#a82d24",
          position: [0, 0.236, 0],
        },
        // Sweeping terracotta tiled double-eave roof
        {
          geometry: cone(0.195, 0.09, 4).rotateY(Math.PI / 4),
          color: "#c94626",
          position: [0, 0.318, 0],
        },
        {
          geometry: cone(0.12, 0.065, 4).rotateY(Math.PI / 4),
          color: "#b83b1e",
          position: [0, 0.378, 0],
        },
        // Stone approach stairs from front
        {
          geometry: box(0.08, 0.04, 0.11),
          color: "#d4c8b4",
          position: [0, 0.04, 0.14],
        },
        // Pink lotus blossoms & green pads floating in the square pond
        ...[
          [-0.12, -0.11],
          [0.12, -0.1],
          [-0.13, 0.09],
          [0.13, 0.11],
        ].flatMap(([lx, lz]) => [
          {
            geometry: cyl(0.032, 0.032, 0.008, 8),
            color: "#3f9c56",
            position: [lx, 0.032, lz] as Vec3,
          },
          {
            geometry: sph(0.015, 7, 6),
            color: "#ff8ab5",
            position: [lx, 0.042, lz] as Vec3,
          },
        ]),
      ];
      const c1Metal: Part[] = [
        // Golden roof dragon finial (lưỡng long chầu nguyệt)
        {
          geometry: box(0.08, 0.018, 0.016),
          color: "#ffd052",
          position: [0, 0.415, 0],
        },
        {
          geometry: sph(0.016, 8, 8),
          color: "#ffe16e",
          position: [0, 0.432, 0],
        },
      ];
      const c1Glow: Part[] = [
        // Warm sanctuary glow inside doorway + corner lanterns
        {
          geometry: box(0.06, 0.06, 0.012),
          color: "#ffda70",
          position: [0, 0.228, 0.088],
        },
        ...[-0.11, 0.11].map((x) => ({
          geometry: sph(0.014, 7, 6),
          color: "#ff6640",
          position: [x, 0.268, 0.11] as Vec3,
        })),
      ];
      addPad(CAROUSEL.position, c1Solid, c1Metal, c1Glow);

      // Vịnh Hạ Long: Iconic limestone karst islands (Hòn Trống Mái!) on POND pad
      const hlSolid: Part[] = [
        // Hòn Trống & Hòn Mái (Kissing Cocks twin angled karst monoliths)
        {
          geometry: cyl(0.068, 0.038, 0.22, 7),
          color: "#6b7c74",
          position: [-0.075, 0.11, -0.05],
          rotation: [0.06, 0.2, -0.22],
        },
        {
          geometry: sph(0.062, 8, 7),
          color: "#2e7d47",
          position: [-0.055, 0.225, -0.05],
          scale: [1.15, 0.72, 1.0],
        },
        {
          geometry: cyl(0.062, 0.034, 0.19, 7),
          color: "#78887f",
          position: [0.075, 0.095, -0.04],
          rotation: [-0.05, -0.3, 0.24],
        },
        {
          geometry: sph(0.058, 8, 7),
          color: "#388c50",
          position: [0.055, 0.195, -0.04],
          scale: [1.15, 0.7, 1.0],
        },
        // Rear towering emerald karst peak
        {
          geometry: cone(0.095, 0.25, 7),
          color: "#5f7069",
          position: [0.01, 0.125, -0.15],
        },
        {
          geometry: sph(0.068, 8, 7),
          color: "#2a7342",
          position: [0.01, 0.22, -0.15],
          scale: [1.2, 0.75, 1.05],
        },
        // Small foreground rock islet
        {
          geometry: cone(0.048, 0.1, 6),
          color: "#73827a",
          position: [-0.14, 0.05, 0.09],
        },
        {
          geometry: sph(0.035, 7, 6),
          color: "#3d9454",
          position: [-0.14, 0.1, 0.09],
        },
      ];
      addPad(POND.position, hlSolid);

      // Cầu Vàng Bà Nà Hills (Golden Bridge held by giant stone hands!) on HELIPAD pad
      const cvSolid: Part[] = [
        // Lush mountain ridge base
        {
          geometry: cyl(0.22, 0.245, 0.04, 16),
          color: "#4d9149",
          position: [0, 0.02, 0],
        },
        {
          geometry: cone(0.14, 0.12, 8),
          color: "#5c6d63",
          position: [-0.09, 0.08, -0.06],
        },
        {
          geometry: cone(0.12, 0.11, 8),
          color: "#67786d",
          position: [0.09, 0.075, -0.05],
        },
        // Giant weathered stone Left & Right Hands cradling the golden bridge!
        ...[-1, 1].flatMap((side) => [
          // Wrist & palm emerging upward from the hillside
          {
            geometry: box(0.078, 0.145, 0.058),
            color: "#c2c7bd",
            position: [side * 0.068, 0.118, 0.036] as Vec3,
            rotation: [0.28, -side * 0.22, side * 0.24] as Vec3,
          },
          // Sculpted stone fingers curving upward around the front golden deck
          ...[-0.026, 0, 0.026].map((offset) => ({
            geometry: box(0.02, 0.088, 0.022),
            color: "#d4d9ce",
            position: [side * 0.078 + offset * 0.7, 0.182, 0.082] as Vec3,
            rotation: [-0.32, 0, side * 0.14] as Vec3,
          })),
          // Stone thumb & moss patches for authentic Ba Na weathering
          {
            geometry: box(0.02, 0.065, 0.022),
            color: "#cbd0c5",
            position: [side * 0.038, 0.165, 0.078] as Vec3,
            rotation: [-0.2, 0, -side * 0.35] as Vec3,
          },
          {
            geometry: sph(0.024, 6, 6),
            color: "#4f8d48",
            position: [side * 0.068, 0.095, 0.062] as Vec3,
          },
        ]),
        // Twin rocky bridge abutment piers
        ...[-0.175, 0.175].map((x) => ({
          geometry: box(0.048, 0.16, 0.048),
          color: "#989f96",
          position: [x, 0.1, -0.015] as Vec3,
        })),
      ];
      const cvMetal: Part[] = [
        // Sweeping forward-curving Golden Bridge walkway & golden railings
        {
          geometry: new THREE.TorusGeometry(0.185, 0.025, 8, 22, Math.PI * 0.85)
            .rotateX(Math.PI / 2)
            .rotateY(-Math.PI * 0.075),
          color: "#f7c431",
          position: [0, 0.196, -0.05],
          scale: [1, 0.62, 0.78],
        },
        {
          geometry: new THREE.TorusGeometry(0.206, 0.009, 6, 22, Math.PI * 0.85)
            .rotateX(Math.PI / 2)
            .rotateY(-Math.PI * 0.075),
          color: "#ffe680",
          position: [0, 0.226, -0.05],
          scale: [1, 1, 0.78],
        },
        {
          geometry: new THREE.TorusGeometry(0.164, 0.009, 6, 22, Math.PI * 0.85)
            .rotateX(Math.PI / 2)
            .rotateY(-Math.PI * 0.075),
          color: "#ffe680",
          position: [0, 0.226, -0.05],
          scale: [1, 1, 0.78],
        },
      ];
      const cvGlow: Part[] = [
        // Golden lamps lining the forward Golden Bridge arch
        ...[-0.125, -0.045, 0.045, 0.125].map((x) => ({
          geometry: sph(0.013, 6, 6),
          color: "#ffed94",
          position: [x, 0.242, 0.095 - Math.abs(x) * 0.55] as Vec3,
        })),
      ];
      addPad(HELIPAD.position, cvSolid, cvMetal, cvGlow);
      break;
    }

    // ── MỸ (UNITED STATES) ───────────────────────────────────────────────────
    // 1. Empire State Building (New York) on FERRIS_WHEEL pad
    // 2. US Capitol Dome (Washington D.C.) on CAROUSEL pad
    // 3. Golden Gate Bridge (San Francisco) on POND pad
    // 4. Hollywood Sign Hill & NASA Rocket Launchpad on HELIPAD pad
    case "us": {
      // Empire State Building: Art-Deco limestone setbacks + illuminated spire
      const esbSolid: Part[] = [
        {
          geometry: box(0.32, 0.08, 0.28),
          color: "#d9d2c5",
          position: [0, 0.04, 0],
        },
        {
          geometry: box(0.24, 0.24, 0.22),
          color: "#e6dfd3",
          position: [0, 0.2, 0],
        },
        {
          geometry: box(0.17, 0.28, 0.16),
          color: "#efe8dc",
          position: [0, 0.44, 0],
        },
        {
          geometry: box(0.11, 0.14, 0.11),
          color: "#f5efe4",
          position: [0, 0.64, 0],
        },
      ];
      const esbMetal: Part[] = [
        {
          geometry: cyl(0.038, 0.052, 0.09, 12),
          color: "#d8e0e6",
          position: [0, 0.75, 0],
        },
        {
          geometry: cyl(0.006, 0.014, 0.18, 8),
          color: "#eef4f8",
          position: [0, 0.88, 0],
        },
      ];
      const esbGlow: Part[] = [
        // Iconic glowing Art-Deco crown tiers + aviation beacon
        {
          geometry: box(0.176, 0.018, 0.166),
          color: "#ffdf7a",
          position: [0, 0.57, 0],
        },
        {
          geometry: box(0.116, 0.018, 0.116),
          color: "#ff9b5e",
          position: [0, 0.7, 0],
        },
        {
          geometry: sph(0.018, 8, 8),
          color: "#ff5a45",
          position: [0, 0.97, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, esbSolid, esbMetal, esbGlow);

      // US Capitol Dome (Neoclassical white rotunda & wings)
      const capSolid: Part[] = [
        {
          geometry: box(0.4, 0.032, 0.26),
          color: "#dcd5c8",
          position: [0, 0.016, 0],
        },
        {
          geometry: box(0.36, 0.095, 0.2),
          color: "#faf7f0",
          position: [0, 0.08, 0],
        },
        // Front portico pediment & columns
        {
          geometry: box(0.15, 0.09, 0.07),
          color: "#ffffff",
          position: [0, 0.08, 0.11],
        },
        ...[-0.05, -0.018, 0.018, 0.05].map((x) => ({
          geometry: cyl(0.008, 0.009, 0.085, 8),
          color: "#fffdf8",
          position: [x, 0.08, 0.148] as Vec3,
        })),
        // Tiered rotunda drum & grand dome
        {
          geometry: cyl(0.092, 0.098, 0.085, 16),
          color: "#f5f2ea",
          position: [0, 0.17, 0],
        },
        {
          geometry: sph(0.09, 14, 10),
          color: "#ffffff",
          position: [0, 0.22, 0],
          scale: [1, 0.92, 1],
        },
        {
          geometry: cyl(0.024, 0.03, 0.055, 10),
          color: "#f5f2ea",
          position: [0, 0.325, 0],
        },
      ];
      const capMetal: Part[] = [
        {
          geometry: cone(0.018, 0.05, 8),
          color: "#ffd15c",
          position: [0, 0.37, 0],
        },
      ];
      const capGlow: Part[] = [
        {
          geometry: cyl(0.095, 0.095, 0.014, 16),
          color: "#ffe494",
          position: [0, 0.19, 0],
        },
      ];
      addPad(CAROUSEL.position, capSolid, capMetal, capGlow);

      // Golden Gate Bridge spanning the bay on POND pad
      const ggSolid: Part[] = [
        // Roadway deck across the bay
        {
          geometry: box(0.5, 0.022, 0.072),
          color: "#5d6870",
          position: [0, 0.085, 0],
        },
        // International Orange twin Art-Deco towers
        ...[-0.13, 0.13].flatMap((tx) => [
          {
            geometry: box(0.026, 0.24, 0.026),
            color: "#d64526",
            position: [tx, 0.14, -0.034] as Vec3,
          },
          {
            geometry: box(0.026, 0.24, 0.026),
            color: "#d64526",
            position: [tx, 0.14, 0.034] as Vec3,
          },
          {
            geometry: box(0.022, 0.022, 0.085),
            color: "#e04f2d",
            position: [tx, 0.245, 0] as Vec3,
          },
          {
            geometry: box(0.022, 0.018, 0.082),
            color: "#c93c1e",
            position: [tx, 0.175, 0] as Vec3,
          },
        ]),
        // Catenary suspension cable arcs (stylized swooping arches)
        ...[-0.034, 0.034].map((cz) => ({
          geometry: new THREE.TorusGeometry(0.13, 0.008, 6, 16, Math.PI),
          color: "#e35634",
          position: [0, 0.23, cz] as Vec3,
          rotation: [0, 0, Math.PI] as Vec3,
        })),
      ];
      const ggGlow: Part[] = [
        ...[-0.13, 0.13].map((tx) => ({
          geometry: sph(0.014, 6, 6),
          color: "#ffde7a",
          position: [tx, 0.27, 0] as Vec3,
        })),
      ];
      addPad(POND.position, ggSolid, [], ggGlow);

      // Hollywood Hills & NASA Saturn V Rocket Launchpad on HELIPAD pad
      const nasaSolid: Part[] = [
        // Concrete launchpad & California green hillside
        {
          geometry: cyl(0.22, 0.24, 0.036, 16),
          color: "#7a9e52",
          position: [0, 0.018, 0],
        },
        {
          geometry: cone(0.13, 0.11, 7),
          color: "#6b8f48",
          position: [-0.07, 0.075, -0.06],
        },
        // Iconic white hillside monument sign panels
        ...[-0.12, -0.095, -0.07, -0.045, -0.02].map((x) => ({
          geometry: box(0.016, 0.038, 0.008),
          color: "#ffffff",
          position: [x, 0.125, -0.01] as Vec3,
        })),
        // NASA Launchpad & Saturn V white/black rocket
        {
          geometry: box(0.13, 0.026, 0.13),
          color: "#9aa5ad",
          position: [0.09, 0.042, 0.04],
        },
        {
          geometry: cyl(0.028, 0.036, 0.24, 12),
          color: "#fafcff",
          position: [0.09, 0.17, 0.04],
        },
        {
          geometry: cyl(0.032, 0.033, 0.04, 12),
          color: "#1e2630",
          position: [0.09, 0.12, 0.04],
        },
        {
          geometry: cone(0.028, 0.085, 12),
          color: "#e64a35",
          position: [0.09, 0.33, 0.04],
        },
        // Red launch umbilical gantry tower
        {
          geometry: box(0.03, 0.25, 0.03),
          color: "#d9452e",
          position: [0.15, 0.17, 0.04],
        },
      ];
      const nasaGlow: Part[] = [
        {
          geometry: cone(0.026, 0.055, 8),
          color: "#ffae3d",
          position: [0.09, 0.06, 0.04],
          rotation: [Math.PI, 0, 0],
        },
      ];
      addPad(HELIPAD.position, nasaSolid, [], nasaGlow);
      break;
    }

    // ── NHẬT BẢN (JAPAN) ─────────────────────────────────────────────────────
    // 1. Tokyo Tower (Red & White lattice icon) on FERRIS_WHEEL pad
    // 2. Kinkaku-ji (Golden Pavilion, Kyoto) on CAROUSEL pad
    // 3. Koi Pond & Crimson Taiko-bashi Bridge on POND pad
    // 4. Himeji / Osaka Castle on HELIPAD pad
    case "jp": {
      // Tokyo Tower: unmistakable vermilion & white broadcast tower
      const ttSolid: Part[] = [
        {
          geometry: box(0.24, 0.05, 0.24),
          color: "#ece5d8",
          position: [0, 0.025, 0],
        },
        // 4 angled crimson legs
        ...[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([sx, sz]) => ({
          geometry: box(0.034, 0.36, 0.034),
          color: "#e6452e",
          position: [sx * 0.075, 0.2, sz * 0.075] as Vec3,
          rotation: [sz * 0.22, 0, -sx * 0.22] as Vec3,
        })),
        // Alternating white & red upper lattice shaft
        {
          geometry: cyl(0.065, 0.088, 0.14, 4).rotateY(Math.PI / 4),
          color: "#ffffff",
          position: [0, 0.4, 0],
        },
        {
          geometry: box(0.14, 0.058, 0.14),
          color: "#e6452e",
          position: [0, 0.48, 0],
        },
        {
          geometry: cyl(0.04, 0.06, 0.16, 4).rotateY(Math.PI / 4),
          color: "#e6452e",
          position: [0, 0.58, 0],
        },
        {
          geometry: cyl(0.024, 0.04, 0.13, 4).rotateY(Math.PI / 4),
          color: "#ffffff",
          position: [0, 0.72, 0],
        },
        {
          geometry: box(0.076, 0.042, 0.076),
          color: "#e6452e",
          position: [0, 0.78, 0],
        },
        {
          geometry: cyl(0.008, 0.018, 0.14, 8),
          color: "#ffffff",
          position: [0, 0.87, 0],
        },
      ];
      const ttGlow: Part[] = [
        // Warm Tokyo Tower orange observation decks & spire light
        {
          geometry: box(0.146, 0.022, 0.146),
          color: "#ffcf6e",
          position: [0, 0.48, 0],
        },
        {
          geometry: box(0.082, 0.018, 0.082),
          color: "#ffcf6e",
          position: [0, 0.78, 0],
        },
        {
          geometry: sph(0.018, 8, 8),
          color: "#ffe173",
          position: [0, 0.94, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, ttSolid, [], ttGlow);

      // Kinkaku-ji (Chùa Vàng Kyoto) over mirror pond
      const kkSolid: Part[] = [
        {
          geometry: box(0.4, 0.022, 0.4),
          color: "#cfc5b2",
          position: [0, 0.011, 0],
        },
        {
          geometry: box(0.34, 0.025, 0.34),
          color: "#389e9c",
          position: [0, 0.015, 0],
        },
        // First floor traditional white plaster & wood veranda
        {
          geometry: box(0.24, 0.068, 0.2),
          color: "#faf5e8",
          position: [0, 0.06, 0],
        },
        // Dark sweeping shingled roofs between golden stories
        {
          geometry: cone(0.22, 0.055, 4).rotateY(Math.PI / 4),
          color: "#3d3935",
          position: [0, 0.118, 0],
        },
        {
          geometry: cone(0.175, 0.05, 4).rotateY(Math.PI / 4),
          color: "#3d3935",
          position: [0, 0.21, 0],
        },
        {
          geometry: cone(0.135, 0.065, 4).rotateY(Math.PI / 4),
          color: "#332f2b",
          position: [0, 0.31, 0],
        },
      ];
      const kkMetal: Part[] = [
        // Gleaming gold-leaf 2nd & 3rd stories + Golden Phoenix finial
        {
          geometry: box(0.19, 0.072, 0.16),
          color: "#f5c238",
          position: [0, 0.162, 0],
        },
        {
          geometry: box(0.13, 0.068, 0.12),
          color: "#ffd047",
          position: [0, 0.256, 0],
        },
        {
          geometry: sph(0.022, 8, 8),
          color: "#ffe36e",
          position: [0, 0.36, 0],
        },
      ];
      const kkGlow: Part[] = [
        {
          geometry: box(0.195, 0.024, 0.165),
          color: "#ffe58a",
          position: [0, 0.162, 0],
        },
      ];
      addPad(CAROUSEL.position, kkSolid, kkMetal, kkGlow);

      // Japanese Koi Pond with Red Arched Taiko-bashi Bridge & Stone Lantern
      const koiSolid: Part[] = [
        // Crimson arched drum bridge
        {
          geometry: new THREE.TorusGeometry(0.17, 0.022, 8, 18, Math.PI),
          color: "#d13224",
          position: [0, 0.01, 0],
          scale: [1, 0.72, 1.8],
        },
        ...[-0.038, 0.038].map((z) => ({
          geometry: new THREE.TorusGeometry(0.185, 0.008, 6, 16, Math.PI),
          color: "#e64130",
          position: [0, 0.028, z] as Vec3,
          scale: [1, 0.72, 1] as Vec3,
        })),
        // Traditional granite Toro lantern beside the pond
        {
          geometry: cyl(0.022, 0.032, 0.09, 6),
          color: "#9e9c96",
          position: [-0.17, 0.048, -0.09],
        },
        {
          geometry: cone(0.048, 0.036, 6),
          color: "#87857f",
          position: [-0.17, 0.135, -0.09],
        },
        // Bright orange-and-white Koi fish & lotus pads
        {
          geometry: sph(0.024, 7, 6),
          color: "#ff6b35",
          position: [0.09, 0.015, 0.11],
          scale: [1.8, 0.45, 0.7],
        },
        {
          geometry: sph(0.02, 7, 6),
          color: "#ffffff",
          position: [-0.08, 0.015, 0.13],
          scale: [1.7, 0.45, 0.7],
        },
      ];
      const koiGlow: Part[] = [
        {
          geometry: box(0.026, 0.026, 0.026),
          color: "#ffdf78",
          position: [-0.17, 0.105, -0.09],
        },
      ];
      addPad(POND.position, koiSolid, [], koiGlow);

      // Himeji / Osaka Castle Keep (Sloped stone rampart + white tiers + turquoise roofs)
      const casSolid: Part[] = [
        // Sloped Ishigaki granite foundation wall
        {
          geometry: cyl(0.18, 0.23, 0.095, 4).rotateY(Math.PI / 4),
          color: "#8f928d",
          position: [0, 0.048, 0],
        },
        // 3 white plaster castle tiers + emerald-teal curved gables
        {
          geometry: box(0.22, 0.075, 0.2),
          color: "#faf8f2",
          position: [0, 0.13, 0],
        },
        {
          geometry: cone(0.2, 0.048, 4).rotateY(Math.PI / 4),
          color: "#38857a",
          position: [0, 0.185, 0],
        },
        {
          geometry: box(0.16, 0.068, 0.15),
          color: "#faf8f2",
          position: [0, 0.235, 0],
        },
        {
          geometry: cone(0.155, 0.045, 4).rotateY(Math.PI / 4),
          color: "#38857a",
          position: [0, 0.285, 0],
        },
        {
          geometry: box(0.105, 0.062, 0.1),
          color: "#ffffff",
          position: [0, 0.33, 0],
        },
        {
          geometry: cone(0.11, 0.055, 4).rotateY(Math.PI / 4),
          color: "#2d7067",
          position: [0, 0.382, 0],
        },
      ];
      const casMetal: Part[] = [
        // Twin golden Shachihoko roof ornaments
        ...[-0.028, 0.028].map((x) => ({
          geometry: cyl(0.008, 0.012, 0.032, 6),
          color: "#ffcf4a",
          position: [x, 0.422, 0] as Vec3,
        })),
      ];
      const casGlow: Part[] = [
        {
          geometry: box(0.11, 0.018, 0.104),
          color: "#ffe184",
          position: [0, 0.335, 0],
        },
      ];
      addPad(HELIPAD.position, casSolid, casMetal, casGlow);
      break;
    }

    // ── HÀN QUỐC (SOUTH KOREA) ───────────────────────────────────────────────
    // 1. Lotte World Tower (Seoul sleek tapered icon) on FERRIS_WHEEL pad
    // 2. Gyeongbokgung Palace Gate (Gwanghwamun) on CAROUSEL pad
    // 3. Jeju Island Seongsan Peak & Dol Hareubang on POND pad
    // 4. Bukchon Hanok Village Pavilion on HELIPAD pad
    case "kr": {
      // Lotte World Tower: sleek tapered silver-blue calligraphy-brush spire
      const lwSolid: Part[] = [
        {
          geometry: cyl(0.21, 0.24, 0.036, 16),
          color: "#e6dfd2",
          position: [0, 0.018, 0],
        },
      ];
      const lwMetal: Part[] = [
        // Tapered silver-glass skyscraper split at crown
        {
          geometry: cyl(0.062, 0.135, 0.56, 8),
          color: "#b8d7eb",
          position: [0, 0.31, 0],
        },
        // Iconic split V-crown summit fins
        ...[-0.028, 0.028].map((x) => ({
          geometry: box(0.032, 0.24, 0.056),
          color: "#d4ecfa",
          position: [x, 0.71, 0] as Vec3,
          rotation: [0, 0, Math.sign(x) * 0.08] as Vec3,
        })),
      ];
      const lwGlow: Part[] = [
        // Vertical glowing blue-gold LED glass ribs
        ...[0, 1, 2, 3].map((i) => ({
          geometry: box(0.012, 0.62, 0.012),
          color: i % 2 === 0 ? "#8ce0ff" : "#ffe48a",
          position: [
            Math.cos((i * Math.PI) / 2) * 0.09,
            0.35,
            Math.sin((i * Math.PI) / 2) * 0.09,
          ] as Vec3,
        })),
        {
          geometry: sph(0.02, 8, 8),
          color: "#ffffff",
          position: [0, 0.84, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, lwSolid, lwMetal, lwGlow);

      // Gyeongbokgung Gwanghwamun Gate (Triple stone arches + Dancheong roof)
      const gbSolid: Part[] = [
        // Stone wall base with 3 dark arched portals
        {
          geometry: box(0.38, 0.12, 0.16),
          color: "#d8d1c2",
          position: [0, 0.06, 0],
        },
        ...[-0.1, 0, 0.1].map((x) => ({
          geometry: box(0.056, 0.075, 0.166),
          color: "#333840",
          position: [x, 0.038, 0] as Vec3,
        })),
        // Vermilion wooden pavilion columns & jade Dancheong eaves
        {
          geometry: box(0.32, 0.08, 0.13),
          color: "#b83226",
          position: [0, 0.16, 0],
        },
        {
          geometry: box(0.36, 0.022, 0.17),
          color: "#2f8c7a",
          position: [0, 0.205, 0],
        },
        // Sweeping double-tier Giwa charcoal tiled Korean palace roof
        {
          geometry: cone(0.24, 0.07, 4).rotateY(Math.PI / 4),
          color: "#3f464f",
          position: [0, 0.245, 0],
          scale: [1.35, 1, 0.72],
        },
        {
          geometry: cone(0.18, 0.065, 4).rotateY(Math.PI / 4),
          color: "#333942",
          position: [0, 0.305, 0],
          scale: [1.25, 1, 0.65],
        },
      ];
      const gbGlow: Part[] = [
        // Royal plaque & warm palace gate lanterns
        {
          geometry: box(0.068, 0.028, 0.015),
          color: "#ffdf78",
          position: [0, 0.175, 0.072],
        },
      ];
      addPad(CAROUSEL.position, gbSolid, [], gbGlow);

      // Jeju Island: Seongsan Ilchulbong Crater + Basalt Dol Hareubang Statue + Tangerine tree
      const jjSolid: Part[] = [
        // Volcanic basalt island + green crater rim
        {
          geometry: cyl(0.125, 0.165, 0.14, 10),
          color: "#4d5952",
          position: [-0.04, 0.07, -0.04],
        },
        {
          geometry: new THREE.TorusGeometry(0.105, 0.026, 7, 12).rotateX(
            Math.PI / 2,
          ),
          color: "#5ea348",
          position: [-0.04, 0.145, -0.04],
        },
        // Iconic Jeju Dol Hareubang basalt grandfather statue!
        {
          geometry: cyl(0.032, 0.038, 0.11, 8),
          color: "#575a5e",
          position: [0.12, 0.065, 0.06],
        },
        {
          geometry: sph(0.036, 8, 7),
          color: "#63676b",
          position: [0.12, 0.135, 0.06],
        },
        {
          geometry: cyl(0.046, 0.042, 0.018, 8),
          color: "#484c50",
          position: [0.12, 0.162, 0.06],
        },
        // Bright Jeju Hallabong tangerine dots
        ...[
          [-0.08, 0.06],
          [-0.04, 0.09],
        ].map(([x, z]) => ({
          geometry: sph(0.018, 6, 6),
          color: "#ff9224",
          position: [x, 0.12, z] as Vec3,
        })),
      ];
      addPad(POND.position, jjSolid);

      // Bukchon Hanok Village Cluster on HELIPAD pad
      const hnSolid: Part[] = [
        {
          geometry: box(0.38, 0.028, 0.34),
          color: "#dfd5c3",
          position: [0, 0.014, 0],
        },
        // Two stepped curved-roof Hanok houses facing a courtyard
        ...[-0.085, 0.09].flatMap((x, idx) => [
          {
            geometry: box(0.14, 0.085, 0.14),
            color: "#f2e7d2",
            position: [x, 0.07, idx === 0 ? -0.04 : 0.05] as Vec3,
          },
          {
            geometry: cone(0.13, 0.062, 4).rotateY(Math.PI / 4),
            color: "#3f454d",
            position: [x, 0.14, idx === 0 ? -0.04 : 0.05] as Vec3,
            scale: [1.15, 1, 1.05] as Vec3,
          },
        ]),
      ];
      const hnGlow: Part[] = [
        // Traditional red & blue Cheongsachorong Korean silk lanterns
        {
          geometry: sph(0.018, 7, 6),
          color: "#ff5a4f",
          position: [-0.01, 0.115, 0.11],
        },
        {
          geometry: sph(0.018, 7, 6),
          color: "#4ea8ff",
          position: [0.04, 0.115, 0.11],
        },
      ];
      addPad(HELIPAD.position, hnSolid, [], hnGlow);
      break;
    }

    // ── TRUNG QUỐC (CHINA) ───────────────────────────────────────────────────
    // 1. Oriental Pearl Tower (Thượng Hải) on FERRIS_WHEEL pad
    // 2. Forbidden City Hall of Supreme Harmony (Tử Cấm Thành) on CAROUSEL pad
    // 3. Guilin Karst Mountains & Li River Bamboo Raft on POND pad
    // 4. Great Wall of China Watchtower & Ridge on HELIPAD pad
    case "cn": {
      // Oriental Pearl Tower (Tháp Minh Châu Phương Đông, Thượng Hải)
      const opSolid: Part[] = [
        {
          geometry: cyl(0.22, 0.25, 0.036, 18),
          color: "#e6dfd2",
          position: [0, 0.018, 0],
        },
      ];
      const opMetal: Part[] = [
        // 3 diagonal tripod buttress legs + 3 vertical core columns
        ...[0, 1, 2].flatMap((i) => {
          const a = (i / 3) * Math.PI * 2;
          return [
            {
              geometry: cyl(0.016, 0.022, 0.28, 8),
              color: "#cfd8e3",
              position: [
                Math.cos(a) * 0.085,
                0.13,
                Math.sin(a) * 0.085,
              ] as Vec3,
              rotation: [Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42] as Vec3,
            },
            {
              geometry: cyl(0.014, 0.014, 0.56, 8),
              color: "#e4ebf2",
              position: [
                Math.cos(a) * 0.035,
                0.34,
                Math.sin(a) * 0.035,
              ] as Vec3,
            },
          ];
        }),
        // Tall upper needle spire
        {
          geometry: cyl(0.006, 0.016, 0.26, 8),
          color: "#edf3f8",
          position: [0, 0.82, 0],
        },
      ];
      const opGlow: Part[] = [
        // Iconic glowing magenta/rose lower & upper pearl spheres + space pod
        {
          geometry: sph(0.095, 14, 12),
          color: "#eb4c8c",
          position: [0, 0.25, 0],
        },
        {
          geometry: sph(0.068, 12, 10),
          color: "#f75ca0",
          position: [0, 0.57, 0],
        },
        {
          geometry: sph(0.036, 10, 8),
          color: "#ff9ed2",
          position: [0, 0.72, 0],
        },
        {
          geometry: sph(0.018, 8, 8),
          color: "#ffe37a",
          position: [0, 0.95, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, opSolid, opMetal, opGlow);

      // Forbidden City (Tử Cấm Thành - Thái Hòa Điện)
      const fcSolid: Part[] = [
        // Stepped white marble imperial terrace
        {
          geometry: box(0.4, 0.032, 0.3),
          color: "#f5f1e8",
          position: [0, 0.016, 0],
        },
        {
          geometry: box(0.34, 0.028, 0.24),
          color: "#faf7f0",
          position: [0, 0.046, 0],
        },
        // Crimson imperial palace hall
        {
          geometry: box(0.28, 0.1, 0.17),
          color: "#b8241c",
          position: [0, 0.11, 0],
        },
        // Double-tier Imperial Golden-Yellow glazed roofs!
        {
          geometry: cone(0.22, 0.065, 4).rotateY(Math.PI / 4),
          color: "#e6a825",
          position: [0, 0.19, 0],
          scale: [1.38, 1, 0.85],
        },
        {
          geometry: cone(0.16, 0.07, 4).rotateY(Math.PI / 4),
          color: "#f2b82e",
          position: [0, 0.25, 0],
          scale: [1.28, 1, 0.72],
        },
      ];
      const fcMetal: Part[] = [
        {
          geometry: box(0.18, 0.018, 0.018),
          color: "#ffe066",
          position: [0, 0.292, 0],
        },
      ];
      const fcGlow: Part[] = [
        ...[-0.12, 0.12].map((x) => ({
          geometry: sph(0.016, 7, 6),
          color: "#ff4838",
          position: [x, 0.135, 0.095] as Vec3,
        })),
      ];
      addPad(CAROUSEL.position, fcSolid, fcMetal, fcGlow);

      // Guilin Karst Peaks & Li River Bamboo Raft on POND pad
      const glSolid: Part[] = [
        // Dramatic steep sugarloaf Guilin karst spires
        {
          geometry: cone(0.088, 0.26, 8),
          color: "#4c7d65",
          position: [-0.09, 0.13, -0.07],
        },
        {
          geometry: cone(0.074, 0.21, 8),
          color: "#5b8f74",
          position: [0.06, 0.105, -0.09],
        },
        {
          geometry: cone(0.056, 0.15, 7),
          color: "#6b9c80",
          position: [0.14, 0.075, -0.02],
        },
        // Traditional bamboo raft on the Li River
        {
          geometry: box(0.11, 0.014, 0.055),
          color: "#c99f54",
          position: [0.01, 0.015, 0.11],
          rotation: [0, 0.35, 0],
        },
      ];
      const glGlow: Part[] = [
        // Warm fisherman's lantern on bamboo raft
        {
          geometry: sph(0.014, 6, 6),
          color: "#ffcf54",
          position: [0.05, 0.04, 0.11],
        },
      ];
      addPad(POND.position, glSolid, [], glGlow);

      // Great Wall of China Watchtower & Winding Ridge on HELIPAD pad
      const gwSolid: Part[] = [
        // Rocky mountain ridge
        {
          geometry: cyl(0.22, 0.245, 0.04, 14),
          color: "#6d8c52",
          position: [0, 0.02, 0],
        },
        {
          geometry: cone(0.15, 0.12, 7),
          color: "#7e8575",
          position: [0, 0.075, 0],
        },
        // Winding stone wall battlements
        {
          geometry: box(0.32, 0.075, 0.058),
          color: "#c9bfa8",
          position: [-0.02, 0.12, 0.02],
          rotation: [0, 0.32, 0.18],
        },
        {
          geometry: box(0.2, 0.075, 0.058),
          color: "#bfb59e",
          position: [0.1, 0.095, -0.06],
          rotation: [0, -0.5, -0.15],
        },
        // Iconic Beacon Watchtower (Phong Hỏa Đài) with crenellations
        {
          geometry: box(0.125, 0.16, 0.125),
          color: "#d4cab4",
          position: [0, 0.18, 0],
        },
        ...[-0.05, 0.05].flatMap((x) =>
          [-0.05, 0.05].map((z) => ({
            geometry: box(0.028, 0.032, 0.028),
            color: "#e0d7c3",
            position: [x, 0.275, z] as Vec3,
          })),
        ),
      ];
      const gwGlow: Part[] = [
        // Glowing watchtower signal fire brazier
        {
          geometry: sph(0.024, 8, 7),
          color: "#ff9b3d",
          position: [0, 0.28, 0],
        },
      ];
      addPad(HELIPAD.position, gwSolid, [], gwGlow);
      break;
    }

    // ── THẾ GIỚI (WORLD TOUR) ────────────────────────────────────────────────
    // 1. London Eye (kept as animated spinning Ferris Wheel in Downtown.tsx!)
    // 2. Roman Colosseum (Rome) on CAROUSEL pad
    // 3. Sydney Opera House (Australia) on POND pad
    // 4. Great Pyramids of Giza & Sphinx (Egypt) on HELIPAD pad
    case "world": {
      // Roman Colosseum: elliptical travertine amphitheater with arched tiers
      const colSolid: Part[] = [
        {
          geometry: cyl(0.2, 0.215, 0.028, 20),
          color: "#dfd4bc",
          position: [0, 0.014, 0],
          scale: [1.12, 1, 0.9],
        },
        // Outer travertine arena ring
        {
          geometry: new THREE.TorusGeometry(0.145, 0.036, 8, 22).rotateX(
            Math.PI / 2,
          ),
          color: "#e3cfb0",
          position: [0, 0.068, 0],
          scale: [1.12, 2.2, 0.9],
        },
        // Dramatic broken upper outer wall arc (iconic Colosseum silhouette!)
        {
          geometry: new THREE.TorusGeometry(
            0.15,
            0.028,
            8,
            14,
            Math.PI * 1.15,
          ).rotateX(Math.PI / 2),
          color: "#d6be98",
          position: [0, 0.145, 0],
          scale: [1.12, 1.9, 0.9],
        },
        // Inner sandy arena floor
        {
          geometry: cyl(0.115, 0.115, 0.032, 16),
          color: "#cfb88e",
          position: [0, 0.022, 0],
          scale: [1.12, 1, 0.9],
        },
      ];
      const colGlow: Part[] = [
        {
          geometry: new THREE.TorusGeometry(0.145, 0.012, 6, 18).rotateX(
            Math.PI / 2,
          ),
          color: "#ffdc8a",
          position: [0, 0.095, 0],
          scale: [1.12, 1, 0.9],
        },
      ];
      addPad(CAROUSEL.position, colSolid, [], colGlow);

      // Sydney Opera House: gleaming white billowing shells on harbor podium
      const sydSolid: Part[] = [
        // Sandstone harbor podium
        {
          geometry: box(0.36, 0.04, 0.24),
          color: "#d9ccb4",
          position: [0, 0.02, 0],
        },
        // Iconic billowing white concrete sail shells
        ...[-0.1, -0.02, 0.06, 0.12].map((x, idx) => ({
          geometry: cone(0.068 - idx * 0.006, 0.19 - idx * 0.02, 6),
          color: "#ffffff",
          position: [x, 0.115 - idx * 0.01, -0.015] as Vec3,
          rotation: [0.18, 0, -0.32] as Vec3,
          scale: [0.75, 1, 1.35] as Vec3,
        })),
        ...[-0.08, 0.01, 0.08].map((x, idx) => ({
          geometry: cone(0.052, 0.14 - idx * 0.014, 6),
          color: "#f2f6fa",
          position: [x, 0.09, 0.05] as Vec3,
          rotation: [-0.15, 0, -0.28] as Vec3,
          scale: [0.7, 1, 1.15] as Vec3,
        })),
      ];
      const sydGlow: Part[] = [
        {
          geometry: box(0.28, 0.02, 0.02),
          color: "#ffe69e",
          position: [0, 0.052, 0.09],
        },
      ];
      addPad(POND.position, sydSolid, [], sydGlow);

      // Great Pyramids of Giza & Desert Sandstone Terrace on HELIPAD pad
      const gzSolid: Part[] = [
        {
          geometry: cyl(0.22, 0.24, 0.03, 16),
          color: "#e6c78a",
          position: [0, 0.015, 0],
        },
        // Great Pyramid of Khufu
        {
          geometry: cone(0.15, 0.23, 4).rotateY(Math.PI / 4),
          color: "#e0b363",
          position: [-0.05, 0.14, -0.03],
        },
        // Pyramid of Khafre
        {
          geometry: cone(0.105, 0.165, 4).rotateY(Math.PI / 4),
          color: "#d4a453",
          position: [0.11, 0.105, 0.06],
        },
        // Mini Sphinx silhouette in front
        {
          geometry: box(0.045, 0.04, 0.095),
          color: "#cfa050",
          position: [-0.04, 0.048, 0.13],
        },
        {
          geometry: sph(0.024, 8, 7),
          color: "#d9ac5b",
          position: [-0.04, 0.075, 0.16],
        },
      ];
      const gzMetal: Part[] = [
        // Gleaming golden pyramid capstones (Pyramidion)
        {
          geometry: cone(0.032, 0.05, 4).rotateY(Math.PI / 4),
          color: "#ffd654",
          position: [-0.05, 0.245, -0.03],
        },
        {
          geometry: cone(0.022, 0.036, 4).rotateY(Math.PI / 4),
          color: "#ffd654",
          position: [0.11, 0.18, 0.06],
        },
      ];
      addPad(HELIPAD.position, gzSolid, gzMetal);
      break;
    }

    // ── PHÁP (FRANCE) ───────────────────────────────────────────────────────
    // 1. Eiffel Tower on FERRIS_WHEEL pad
    // 2. Notre-Dame Twin Towers on CAROUSEL pad
    // 3. Mont-Saint-Michel Island Abbey on POND pad
    // 4. Provence Lavender Windmill & Château on HELIPAD pad
    case "fr": {
      const efSolid: Part[] = [
        {
          geometry: cyl(0.22, 0.24, 0.035, 12),
          color: "#e8e0cf",
          position: [0, 0.018, 0],
        },
        ...[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          return {
            geometry: cyl(0.018, 0.036, 0.36, 6),
            color: "#877564",
            position: [Math.cos(a) * 0.105, 0.2, Math.sin(a) * 0.105] as Vec3,
            rotation: [-Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34] as Vec3,
          };
        }),
        {
          geometry: box(0.2, 0.03, 0.2),
          color: "#9c8976",
          position: [0, 0.26, 0],
        },
        {
          geometry: cyl(0.014, 0.056, 0.42, 8),
          color: "#8d7a67",
          position: [0, 0.48, 0],
        },
      ];
      const efGlow: Part[] = [
        {
          geometry: sph(0.026, 8, 6),
          color: "#ffe16b",
          position: [0, 0.72, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, efSolid, [], efGlow);

      const ndSolid: Part[] = [
        {
          geometry: box(0.32, 0.24, 0.2),
          color: "#e6dcc8",
          position: [0, 0.12, 0],
        },
        ...[-0.1, 0.1].map((x) => ({
          geometry: box(0.095, 0.38, 0.12),
          color: "#ede4d3",
          position: [x, 0.24, 0.04] as Vec3,
        })),
        {
          geometry: cone(0.045, 0.24, 6),
          color: "#4d5c69",
          position: [0, 0.36, -0.04],
        },
      ];
      const ndGlow: Part[] = [
        {
          geometry: cyl(0.048, 0.048, 0.015, 12).rotateX(Math.PI / 2),
          color: "#9fd4ff",
          position: [0, 0.16, 0.105],
        },
      ];
      addPad(CAROUSEL.position, ndSolid, [], ndGlow);

      const msmSolid: Part[] = [
        {
          geometry: cone(0.22, 0.2, 7),
          color: "#767d7a",
          position: [0, 0.1, 0],
        },
        {
          geometry: box(0.16, 0.14, 0.14),
          color: "#e3d9c5",
          position: [0, 0.22, 0],
        },
        {
          geometry: cone(0.07, 0.22, 6),
          color: "#4c5a69",
          position: [0, 0.38, 0],
        },
      ];
      addPad(POND.position, msmSolid);

      const chSolid: Part[] = [
        {
          geometry: box(0.3, 0.15, 0.18),
          color: "#f2eadb",
          position: [0, 0.08, 0],
        },
        ...[-0.14, 0.14].flatMap((x) => [
          {
            geometry: cyl(0.05, 0.055, 0.2, 8),
            color: "#ede4d2",
            position: [x, 0.11, 0.06] as Vec3,
          },
          {
            geometry: cone(0.068, 0.15, 8),
            color: "#3f536b",
            position: [x, 0.28, 0.06] as Vec3,
          },
        ]),
        ...[-0.18, 0, 0.18].map((x) => ({
          geometry: box(0.11, 0.04, 0.06),
          color: "#8f6ed4",
          position: [x, 0.025, 0.16] as Vec3,
        })),
      ];
      addPad(HELIPAD.position, chSolid);
      break;
    }

    // ── Ý (ITALY) ───────────────────────────────────────────────────────────
    // 1. Leaning Tower of Pisa on FERRIS_WHEEL pad
    // 2. Florence Duomo Dome on CAROUSEL pad
    // 3. Venice Rialto Canal Bridge on POND pad
    // 4. Amalfi Cliff Village on HELIPAD pad
    case "it": {
      const pisaSolid: Part[] = [
        {
          geometry: cyl(0.18, 0.2, 0.03, 14),
          color: "#dfe3d8",
          position: [0, 0.015, 0],
        },
        ...[0, 1, 2, 3, 4].map((tier) => ({
          geometry: cyl(0.092 - tier * 0.004, 0.095 - tier * 0.004, 0.1, 14),
          color: tier % 2 === 0 ? "#f7f3eb" : "#e3dccd",
          position: [tier * 0.014, 0.08 + tier * 0.095, 0] as Vec3,
          rotation: [0, 0, -0.14] as Vec3,
        })),
        {
          geometry: cyl(0.062, 0.068, 0.09, 12),
          color: "#f7f3eb",
          position: [0.075, 0.56, 0],
          rotation: [0, 0, -0.14],
        },
      ];
      addPad(FERRIS_WHEEL.position, pisaSolid);

      const duomoSolid: Part[] = [
        {
          geometry: box(0.3, 0.16, 0.22),
          color: "#f2ece0",
          position: [0, 0.08, 0],
        },
        {
          geometry: cyl(0.13, 0.135, 0.1, 8),
          color: "#ebe2d2",
          position: [0, 0.2, 0],
        },
        {
          geometry: cone(0.145, 0.19, 8),
          color: "#c95a38",
          position: [0, 0.34, 0],
        },
        {
          geometry: cyl(0.035, 0.04, 0.07, 8),
          color: "#ffffff",
          position: [0, 0.45, 0],
        },
      ];
      addPad(CAROUSEL.position, duomoSolid);

      const venSolid: Part[] = [
        {
          geometry: box(0.34, 0.065, 0.11),
          color: "#f0e8d8",
          position: [0, 0.09, 0],
        },
        {
          geometry: box(0.2, 0.09, 0.12),
          color: "#e6dcc8",
          position: [0, 0.15, 0],
        },
        {
          geometry: cone(0.13, 0.07, 4).rotateY(Math.PI / 4),
          color: "#c75d3b",
          position: [0, 0.22, 0],
          scale: [1.3, 1, 0.8],
        },
      ];
      addPad(POND.position, venSolid);

      const amaSolid: Part[] = [
        {
          geometry: cone(0.24, 0.22, 6),
          color: "#8f7a62",
          position: [0, 0.11, -0.03],
        },
        ...[
          [-0.09, 0.12, 0.08, "#f2b866"],
          [0.08, 0.15, 0.06, "#e87861"],
          [0, 0.22, 0.01, "#fff4d9"],
        ].map(([x, y, z, color]) => ({
          geometry: box(0.1, 0.09, 0.09),
          color: color as string,
          position: [x as number, y as number, z as number] as Vec3,
        })),
      ];
      addPad(HELIPAD.position, amaSolid);
      break;
    }

    // ── ANH QUỐC (UNITED KINGDOM) ───────────────────────────────────────────
    // 1. Tower Bridge Twin Towers on FERRIS_WHEEL pad
    // 2. Edinburgh Castle on CAROUSEL pad
    // 3. Loch Ness Highland Pier on POND pad
    // 4. Stonehenge Megalith Ring on HELIPAD pad
    case "gb": {
      const tbSolid: Part[] = [
        ...[-0.14, 0.14].flatMap((x) => [
          {
            geometry: box(0.1, 0.34, 0.1),
            color: "#d9ccb4",
            position: [x, 0.17, 0] as Vec3,
          },
          {
            geometry: cone(0.08, 0.14, 4).rotateY(Math.PI / 4),
            color: "#38526e",
            position: [x, 0.4, 0] as Vec3,
          },
        ]),
        {
          geometry: box(0.42, 0.036, 0.09),
          color: "#3f7ba8",
          position: [0, 0.09, 0],
        },
        {
          geometry: box(0.26, 0.03, 0.07),
          color: "#5da6d6",
          position: [0, 0.27, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, tbSolid);

      const edSolid: Part[] = [
        {
          geometry: cone(0.24, 0.18, 7),
          color: "#575c63",
          position: [0, 0.09, 0],
        },
        {
          geometry: box(0.22, 0.15, 0.16),
          color: "#9a958c",
          position: [0, 0.22, 0],
        },
        {
          geometry: cyl(0.055, 0.06, 0.22, 8),
          color: "#a8a399",
          position: [-0.08, 0.27, 0.03],
        },
        {
          geometry: cone(0.072, 0.11, 8),
          color: "#3a4959",
          position: [-0.08, 0.43, 0.03],
        },
      ];
      addPad(CAROUSEL.position, edSolid);

      const lnSolid: Part[] = [
        {
          geometry: cone(0.14, 0.16, 6),
          color: "#43754a",
          position: [-0.08, 0.08, -0.05],
        },
        {
          geometry: cyl(0.035, 0.045, 0.18, 8),
          color: "#ebe5d8",
          position: [0.1, 0.09, 0.04],
        },
        {
          geometry: cone(0.05, 0.06, 8),
          color: "#c93838",
          position: [0.1, 0.21, 0.04],
        },
      ];
      addPad(POND.position, lnSolid);

      const shSolid: Part[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 0.15;
        shSolid.push({
          geometry: box(0.048, 0.16, 0.038),
          color: i % 2 === 0 ? "#85898f" : "#6f747a",
          position: [Math.cos(a) * r, 0.08, Math.sin(a) * r],
          rotation: [0, -a, 0],
        });
        if (i % 2 === 0) {
          const midA = a + Math.PI / 6;
          shSolid.push({
            geometry: box(0.15, 0.038, 0.045),
            color: "#969aa1",
            position: [Math.cos(midA) * r, 0.175, Math.sin(midA) * r],
            rotation: [0, -midA + Math.PI / 2, 0],
          });
        }
      }
      addPad(HELIPAD.position, shSolid);
      break;
    }

    // ── AI CẬP (EGYPT) ──────────────────────────────────────────────────────
    // 1. Luxor Obelisk & Temple Columns on FERRIS_WHEEL pad
    // 2. Abu Simbel Carved Rock Temple on CAROUSEL pad
    // 3. Nile River Palm Island on POND pad
    // 4. Step Pyramid of Saqqara on HELIPAD pad
    case "eg": {
      const lxSolid: Part[] = [
        {
          geometry: box(0.28, 0.04, 0.28),
          color: "#e3c584",
          position: [0, 0.02, 0],
        },
        {
          geometry: cyl(0.032, 0.055, 0.48, 4).rotateY(Math.PI / 4),
          color: "#d9ab62",
          position: [0, 0.28, 0],
        },
        ...[-0.1, 0.1].map((x) => ({
          geometry: cyl(0.028, 0.032, 0.22, 8),
          color: "#e6c37c",
          position: [x, 0.15, -0.09] as Vec3,
        })),
      ];
      const lxMetal: Part[] = [
        {
          geometry: cone(0.042, 0.075, 4).rotateY(Math.PI / 4),
          color: "#ffd959",
          position: [0, 0.55, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, lxSolid, lxMetal);

      const asSolid: Part[] = [
        {
          geometry: box(0.36, 0.24, 0.2),
          color: "#cf9b54",
          position: [0, 0.12, -0.02],
        },
        {
          geometry: box(0.08, 0.12, 0.04),
          color: "#3d291a",
          position: [0, 0.07, 0.08],
        },
        ...[-0.12, -0.06, 0.06, 0.12].map((x) => ({
          geometry: box(0.042, 0.15, 0.05),
          color: "#e6b86a",
          position: [x, 0.09, 0.09] as Vec3,
        })),
      ];
      addPad(CAROUSEL.position, asSolid);

      const nileSolid: Part[] = [
        {
          geometry: cyl(0.08, 0.11, 0.04, 8),
          color: "#e3c278",
          position: [-0.07, 0.02, -0.05],
        },
        {
          geometry: cyl(0.014, 0.022, 0.18, 6),
          color: "#7a522e",
          position: [-0.07, 0.12, -0.05],
        },
        {
          geometry: cone(0.09, 0.05, 6),
          color: "#4a9944",
          position: [-0.07, 0.22, -0.05],
        },
      ];
      addPad(POND.position, nileSolid);

      const sqSolid: Part[] = [0, 1, 2, 3].map((tier) => {
        const w = 0.34 - tier * 0.075;
        return {
          geometry: box(w, 0.065, w),
          color: tier % 2 === 0 ? "#dfb465" : "#cfa152",
          position: [0, 0.035 + tier * 0.062, 0] as Vec3,
        };
      });
      addPad(HELIPAD.position, sqSolid);
      break;
    }

    // ── SAI GON EVENT MAP (4 Iconic Miniatures inside the Central Plaza!) ────
    case "saigon": {
      // 1. Mini Bitexco Tower with cantilevered helipad on FERRIS_WHEEL pad
      const bxSolid: Part[] = [
        {
          geometry: cyl(0.22, 0.24, 0.04, 16),
          color: "#ebe3d5",
          position: [0, 0.02, 0],
        },
        {
          geometry: cyl(0.11, 0.17, 0.42, 10),
          color: "#4da2d6",
          position: [0.02, 0.25, 0],
          scale: [0.85, 1, 1.15],
        },
        {
          geometry: cyl(0.07, 0.11, 0.28, 10),
          color: "#6ec0eb",
          position: [0.04, 0.58, 0],
          scale: [0.85, 1, 1.15],
        },
        {
          geometry: cyl(0.1, 0.09, 0.024, 14),
          color: "#e8eff5",
          position: [-0.17, 0.48, 0],
        },
      ];
      const bxGlow: Part[] = [
        {
          geometry: cyl(0.065, 0.065, 0.015, 14),
          color: "#ffe169",
          position: [-0.17, 0.495, 0],
        },
        {
          geometry: sph(0.022, 8, 8),
          color: "#ffda6b",
          position: [0.05, 0.74, 0],
        },
      ];
      addPad(FERRIS_WHEEL.position, bxSolid, [], bxGlow);

      // 2. Mini Cho Ben Thanh Clock Pavilion on CAROUSEL pad
      const btSolid: Part[] = [
        {
          geometry: box(0.38, 0.12, 0.24),
          color: "#f5e4b8",
          position: [0, 0.06, 0],
        },
        {
          geometry: box(0.4, 0.03, 0.26),
          color: "#c94e34",
          position: [0, 0.135, 0],
        },
        {
          geometry: box(0.14, 0.22, 0.12),
          color: "#fff0c9",
          position: [0, 0.16, 0.09],
        },
        {
          geometry: cone(0.11, 0.12, 4),
          color: "#bd4228",
          position: [0, 0.33, 0.09],
          rotation: [0, Math.PI / 4, 0],
        },
      ];
      const btGlow: Part[] = [
        {
          geometry: cyl(0.032, 0.032, 0.02, 12),
          color: "#fff4b8",
          position: [0, 0.22, 0.155],
          rotation: [Math.PI / 2, 0, 0],
        },
      ];
      addPad(CAROUSEL.position, btSolid, [], btGlow);

      // 3. Ho Con Rua (Turtle Lake octagonal monument) on POND pad
      const trSolid: Part[] = [
        {
          geometry: cyl(0.2, 0.22, 0.03, 12),
          color: "#e6dfd1",
          position: [0, 0.015, 0],
        },
        {
          geometry: cyl(0.17, 0.17, 0.025, 12),
          color: "#32b4d4",
          position: [0, 0.022, 0],
        },
        {
          geometry: cyl(0.035, 0.055, 0.24, 8),
          color: "#f7f3e8",
          position: [0, 0.14, 0],
        },
        {
          geometry: cyl(0.08, 0.03, 0.04, 8),
          color: "#ffe596",
          position: [0, 0.26, 0],
        },
      ];
      addPad(POND.position, trSolid);

      // 4. Mini Cau Ba Son slanted harp-cable bridge pylon on HELIPAD pad
      const bsSolid: Part[] = [
        {
          geometry: box(0.46, 0.03, 0.12),
          color: "#d6dee3",
          position: [0, 0.04, 0],
        },
        {
          geometry: box(0.045, 0.38, 0.05),
          color: "#fffdf8",
          position: [0.05, 0.21, 0],
          rotation: [0, 0, -0.26],
        },
      ];
      addPad(HELIPAD.position, bsSolid);
      break;
    }
  }

  return {
    solid: solid.length > 0 ? bake(solid) : emptyGeo(),
    metallic: metallic.length > 0 ? bake(metallic) : emptyGeo(),
    glow: glow.length > 0 ? bake(glow) : emptyGeo(),
  };
}

/**
 * Full Country-Specific Central Park Diorama: populates the 4 scenic park pads
 * (front-right, front-left, left bay, right terrace) with iconic national
 * landmarks tailored to each country map (`vn`, `us`, `jp`, `kr`, `cn`, `world`),
 * plus a gentle animated vessel (Vietnamese junk boat / Japanese koi ripple).
 */
export function CountryDioramaLandmarks({
  countryMap,
  atmosphere,
  animated,
}: {
  countryMap: CountryMapId;
  atmosphere: AtmosphereMode;
  animated: boolean;
}) {
  const diorama = useMemo(() => buildCountryDiorama(countryMap), [countryMap]);
  const vesselRef = useRef<THREE.Group>(null);

  useEffect(
    () => () => {
      diorama.solid.dispose();
      diorama.metallic.dispose();
      diorama.glow.dispose();
    },
    [diorama],
  );

  useFrame(({ clock }) => {
    const vessel = vesselRef.current;
    if (!vessel) return;
    const t = animated ? clock.elapsedTime : 0;
    const orbit = t * 0.42;
    vessel.position.set(
      POND.position[0] + Math.cos(orbit) * 0.11 * COUNTRY_LANDMARK_SCALE,
      LAWN_TOP + 0.012 + Math.sin(t * 2.2) * 0.005,
      POND.position[1] +
        (0.06 + Math.sin(orbit) * 0.075) * COUNTRY_LANDMARK_SCALE,
    );
    vessel.rotation.y = -orbit + Math.PI / 2;
  });

  const nightBoost =
    atmosphere === "night" ? 1.55 : atmosphere === "sunset" ? 0.85 : 0.22;

  return (
    <group>
      <mesh
        position={[0, LAWN_TOP, 0]}
        geometry={diorama.solid}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.58} metalness={0.08} />
      </mesh>
      <mesh
        position={[0, LAWN_TOP, 0]}
        geometry={diorama.metallic}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.22} metalness={0.72} />
      </mesh>
      <mesh position={[0, LAWN_TOP, 0]} geometry={diorama.glow}>
        <meshStandardMaterial
          vertexColors
          emissive="#ffffff"
          emissiveIntensity={nightBoost}
          roughness={0.25}
          toneMapped={atmosphere === "day"}
        />
      </mesh>
      {/* Traditional ribbed-sail junk (VN), Venetian gondola (IT), or Nile felucca (EG) */}
      {(countryMap === "vn" || countryMap === "it" || countryMap === "eg") && (
        <group ref={vesselRef} scale={COUNTRY_LANDMARK_SCALE}>
          <mesh position={[0, 0.014, 0]} castShadow>
            <boxGeometry args={[0.044, 0.022, 0.11]} />
            <meshStandardMaterial
              color={countryMap === "it" ? "#26282e" : "#6e3a1f"}
              roughness={0.8}
            />
          </mesh>
          {countryMap !== "it" && (
            <mesh position={[0, 0.072, 0]} rotation={[0, Math.PI / 2, 0]}>
              <coneGeometry args={[0.046, 0.11, 3]} />
              <meshStandardMaterial
                color={countryMap === "eg" ? "#fff6e0" : "#c96b2c"}
                roughness={0.7}
              />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
