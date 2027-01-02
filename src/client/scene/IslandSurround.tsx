import { useFrame } from "@react-three/fiber";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import * as THREE from "three";
import type { CountryMapId } from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { BOARD_BOTTOM, BOARD_HALF, type Vec3 } from "./board-layout.js";
import {
  addAmalfiCliffVillage,
  addArcDeTriomphe,
  addAsianPavilion,
  addBambooGrove,
  addBarrelCrateCluster,
  addBiomeCanopy,
  addCampfireRing,
  addEgyptianPylon,
  addFlowerPlanter,
  addHanokGate,
  addHighlandLighthouse,
  addImperialPaifang,
  addJapanesePagoda,
  addKarstMountain,
  addLantern,
  addLavenderVineyard,
  addLogPileAndStump,
  addNationalParkArch,
  addNationalParkLodge,
  addPharaohColonnade,
  addProvenceWindmill,
  addRedDrumBridge,
  addRomanAqueduct,
  addRusticFence,
  addSculptedBoulders,
  addSculptedTree,
  addShrubCluster,
  addSignpost,
  addStoneFairyArch,
  addStonehengeRing,
  addStoneWall,
  addToadstoolPair,
  addToriiGate,
  addTuscanVillaTower,
  addVietnameseGate,
  addWaterReeds,
  addWaterwheelMill,
  addWoodenBench,
  addWoodenPierAndBoat,
  type DioramaCollector,
  type PropPalette,
  sculptRockGeometry,
  type TreeSpecies,
} from "./island-props.js";
import {
  createCliffStrataTexture,
  createIslandTopTexture,
} from "./island-textures.js";
import { bake } from "./Landmarks.js";
import { releaseBatch, rigidBatch } from "./rigid-batch.js";

/**
 * 10 Bespoke Isometric Floating Island Dioramas surrounding the game board.
 *
 * Each of the 10 country maps has its own distinct terrain formation, custom
 * architectural vignettes, water feature, lush tree groves with cohesive
 * sunlit-to-shaded color ramps, flowering understory shrubs, lived-in micro-props,
 * vertex-displaced angular rocks, hand-painted grass/sand/cliff textures,
 * and 6 orbiting organic satellite islets.
 */

type SurroundPalette = PropPalette & {
  surfaceMode: "grass" | "sand";
  grassLight: string;
  grassShade: string;
  grassLowRim: string;
  soilLight: string;
  /** Cohesive [sunlitCrown, midFoliage, shadedBase] ramps for varied realistic trees. */
  treeRamps: readonly (readonly [string, string, string])[];
  primarySpecies: TreeSpecies;
  secondarySpecies: TreeSpecies;
};

/** Exact Y of the main grassy plateau top, just below BOARD_BOTTOM to prevent z-fighting. */
export const ISLAND_TOP = BOARD_BOTTOM - 0.004;

/** All 8 reserve anchors sit at v = BOARD_HALF + 1.2 (6.25), u = 0 or 2.35. */
export const RESERVE_CLEAR_ZONES: readonly {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
}[] = [
  // Side 0 (+Z)
  { x: 0, z: BOARD_HALF + 1.2, rx: 1.5, rz: 0.95 },
  { x: -2.35, z: BOARD_HALF + 1.2, rx: 1.35, rz: 0.95 },
  // Side 1 (-X)
  { x: -(BOARD_HALF + 1.2), z: 0, rx: 0.95, rz: 1.5 },
  { x: -(BOARD_HALF + 1.2), z: -2.35, rx: 0.95, rz: 1.35 },
  // Side 2 (-Z)
  { x: 0, z: -(BOARD_HALF + 1.2), rx: 1.5, rz: 0.95 },
  { x: 2.35, z: -(BOARD_HALF + 1.2), rx: 1.35, rz: 0.95 },
  // Side 3 (+X)
  { x: BOARD_HALF + 1.2, z: 0, rx: 0.95, rz: 1.5 },
  { x: BOARD_HALF + 1.2, z: 2.35, rx: 0.95, rz: 1.35 },
];

/** True when a world (x, z) point stays clear of the board and all 8 reserve stacks. */
export function isSurroundPropClear(x: number, z: number): boolean {
  const boardEdge = BOARD_HALF + 0.35;
  if (Math.abs(x) < boardEdge && Math.abs(z) < boardEdge) return false;
  for (const zone of RESERVE_CLEAR_ZONES) {
    if (Math.abs(x - zone.x) < zone.rx && Math.abs(z - zone.z) < zone.rz)
      return false;
  }
  return true;
}

function paletteFor(countryMap: CountryMapId): SurroundPalette {
  switch (countryMap) {
    case "vn":
      return {
        surfaceMode: "grass",
        grassLight: "#86db54",
        grassTop: "#6ac443",
        grassShade: "#4b9e33",
        grassHill: "#78cf4c",
        grassRim: "#3e8c2d",
        grassLow: "#1c6e3f",
        grassLowRim: "#124d2d",
        soilLight: "#b56f42",
        soil: "#92502e",
        soilDark: "#69361e",
        rockMid: "#7d6b5c",
        rockDeep: "#57483e",
        rockAccent: "#8fa18e",
        wood: "#9e6034",
        woodDark: "#693b1d",
        stone: "#aab3bc",
        stoneLight: "#d5dce0",
        water: "#26c4b8",
        foam: "#ecfdfb",
        vine: "#36993d",
        lanternGlow: "#ffbe4f",
        trunk: "#734627",
        flowerColors: ["#ff82a9", "#ffd84d", "#ff6852", "#fff4d9"],
        accentColors: ["#cc4626", "#f4c245"],
        treeRamps: [
          ["#78d149", "#46a63d", "#247036"],
          ["#64bf48", "#358f3c", "#1d5c32"],
          ["#8cd652", "#52b342", "#2b7838"],
        ],
        primarySpecies: "oak",
        secondarySpecies: "palm",
      };
    case "us":
      return {
        surfaceMode: "grass",
        grassLight: "#92d45a",
        grassTop: "#76b848",
        grassShade: "#549134",
        grassHill: "#84c450",
        grassRim: "#49822e",
        grassLow: "#2b6938",
        grassLowRim: "#1c4a28",
        soilLight: "#cc7548",
        soil: "#ab5a34",
        soilDark: "#7a3b20",
        rockMid: "#b56945",
        rockDeep: "#7d452c",
        rockAccent: "#d48a5f",
        wood: "#995c34",
        woodDark: "#63381e",
        stone: "#aeb1b8",
        stoneLight: "#d4d7de",
        water: "#32addb",
        foam: "#eefaff",
        vine: "#498f3a",
        lanternGlow: "#ffd470",
        trunk: "#693f24",
        flowerColors: ["#eb5b4b", "#fffaf0", "#ffd159", "#e88a38"],
        accentColors: ["#356648", "#d96b2b"],
        // Cohesive realistic species ramps: deep Douglas Fir pine + Crimson Maple + Golden Aspen!
        treeRamps: [
          ["#4e9952", "#2f733e", "#1b4a2c"],
          ["#f28c38", "#cf4f28", "#8c2b1e"],
          ["#f5c542", "#d98b26", "#96511c"],
        ],
        primarySpecies: "spruce",
        secondarySpecies: "maple",
      };
    case "jp":
      return {
        surfaceMode: "grass",
        grassLight: "#96db68",
        grassTop: "#79c452",
        grassShade: "#569c3d",
        grassHill: "#86cf5d",
        grassRim: "#4a8f36",
        grassLow: "#257044",
        grassLowRim: "#184f30",
        soilLight: "#a86b48",
        soil: "#8a5235",
        soilDark: "#613622",
        rockMid: "#7d7b87",
        rockDeep: "#565563",
        rockAccent: "#9e9cad",
        wood: "#995036",
        woodDark: "#633221",
        stone: "#b0aeb8",
        stoneLight: "#d9d7e0",
        water: "#3ec1e6",
        foam: "#f0fbff",
        vine: "#3f9446",
        lanternGlow: "#ffd470",
        trunk: "#5c3b2a",
        flowerColors: ["#ffd6e5", "#fffaf5", "#f78cae", "#ffe38c"],
        accentColors: ["#de3829", "#2c2b33"],
        treeRamps: [
          ["#ffd9e6", "#f79eb9", "#cf6388"],
          ["#ffe8f0", "#fab4ca", "#d97598"],
          ["#58ad4e", "#36853c", "#1e592f"],
        ],
        primarySpecies: "sakura",
        secondarySpecies: "spruce",
      };
    case "kr":
      return {
        surfaceMode: "grass",
        grassLight: "#8ed660",
        grassTop: "#72bd4d",
        grassShade: "#509638",
        grassHill: "#80c958",
        grassRim: "#498a34",
        grassLow: "#226b40",
        grassLowRim: "#164c2e",
        soilLight: "#ad704a",
        soil: "#8f5736",
        soilDark: "#663b24",
        rockMid: "#827e7d",
        rockDeep: "#5b5859",
        rockAccent: "#a39f9d",
        wood: "#965e39",
        woodDark: "#633b23",
        stone: "#b5b3ba",
        stoneLight: "#dcdbe0",
        water: "#3abae0",
        foam: "#eefbff",
        vine: "#428f40",
        lanternGlow: "#ffcf66",
        trunk: "#634129",
        flowerColors: ["#f59cb8", "#ffe269", "#8ec9fa", "#fffaf0"],
        accentColors: ["#267d6e", "#d43d37"],
        // Golden Ginkgo + Crimson Korean Maple + Deep Mountain Pine!
        treeRamps: [
          ["#ffe261", "#e8b024", "#ab7016"],
          ["#f2744b", "#c93b2b", "#85201c"],
          ["#4b994c", "#2d703b", "#1a4a2c"],
        ],
        primarySpecies: "maple",
        secondarySpecies: "spruce",
      };
    case "cn":
      return {
        surfaceMode: "grass",
        grassLight: "#80d154",
        grassTop: "#63b843",
        grassShade: "#449132",
        grassHill: "#72c44d",
        grassRim: "#3d852e",
        grassLow: "#1c6338",
        grassLowRim: "#114527",
        soilLight: "#b0683c",
        soil: "#8f4e2b",
        soilDark: "#66351c",
        rockMid: "#7d7268",
        rockDeep: "#574e47",
        rockAccent: "#8fa18e",
        wood: "#9c432b",
        woodDark: "#662818",
        stone: "#bab3a8",
        stoneLight: "#e0d9ce",
        water: "#2eb5c7",
        foam: "#ecfcfd",
        vine: "#368a3e",
        lanternGlow: "#ff6b3d",
        trunk: "#633d24",
        flowerColors: ["#e8433c", "#ffd64f", "#ff8d63", "#fff3d6"],
        accentColors: ["#cf2418", "#f2bc36"],
        treeRamps: [
          ["#80d158", "#4ca346", "#276e36"],
          ["#58ab50", "#34803e", "#1b542f"],
          ["#70c250", "#3e9140", "#216132"],
        ],
        primarySpecies: "willow",
        secondarySpecies: "spruce",
      };
    case "fr":
      return {
        surfaceMode: "grass",
        grassLight: "#92d45e",
        grassTop: "#75bd4a",
        grassShade: "#549938",
        grassHill: "#82c954",
        grassRim: "#498c32",
        grassLow: "#276e43",
        grassLowRim: "#194f30",
        soilLight: "#ba8961",
        soil: "#9c6d4a",
        soilDark: "#704b31",
        rockMid: "#ada394",
        rockDeep: "#7d7468",
        rockAccent: "#ccc3b4",
        wood: "#94643e",
        woodDark: "#634025",
        stone: "#d1c9b6",
        stoneLight: "#efe8d9",
        water: "#3ab0dc",
        foam: "#f0fbff",
        vine: "#4a9144",
        lanternGlow: "#ffd972",
        trunk: "#6b492f",
        flowerColors: ["#9d7ce6", "#b89bf5", "#fff4d4", "#f28aa0"],
        accentColors: ["#2960ad", "#e6ba3e"],
        treeRamps: [
          ["#5ba84d", "#377d3b", "#1e522c"],
          ["#84cf54", "#4ea33e", "#296e32"],
          ["#4e9444", "#2f6e36", "#1a4728"],
        ],
        primarySpecies: "cypress",
        secondarySpecies: "oak",
      };
    case "it":
      return {
        surfaceMode: "grass",
        grassLight: "#a8d158",
        grassTop: "#89bd46",
        grassShade: "#669934",
        grassHill: "#98c94e",
        grassRim: "#598c2e",
        grassLow: "#2e6d34",
        grassLowRim: "#1e4d24",
        soilLight: "#c98052",
        soil: "#aa663d",
        soilDark: "#7a4426",
        rockMid: "#bf9d78",
        rockDeep: "#8a6b50",
        rockAccent: "#d9bc96",
        wood: "#9c613a",
        woodDark: "#663c22",
        stone: "#d9caa6",
        stoneLight: "#f2e6cc",
        water: "#2eb0cc",
        foam: "#effdff",
        vine: "#4d913b",
        lanternGlow: "#ffd26b",
        trunk: "#6e472c",
        flowerColors: ["#e8684a", "#f5c84c", "#fff8e8", "#d95b7a"],
        accentColors: ["#cf5a36", "#edd058"],
        treeRamps: [
          ["#528f42", "#316b34", "#1c4726"],
          ["#9ec252", "#6c993c", "#40692b"],
          ["#4a823c", "#2d5e30", "#193e22"],
        ],
        primarySpecies: "cypress",
        secondarySpecies: "oak",
      };
    case "gb":
      return {
        surfaceMode: "grass",
        grassLight: "#72c254",
        grassTop: "#58ab44",
        grassShade: "#3d8732",
        grassHill: "#67b84d",
        grassRim: "#34782e",
        grassLow: "#1b5e35",
        grassLowRim: "#114024",
        soilLight: "#966c50",
        soil: "#7a543b",
        soilDark: "#543827",
        rockMid: "#757d8a",
        rockDeep: "#4f5663",
        rockAccent: "#98a1b0",
        wood: "#855736",
        woodDark: "#573620",
        stone: "#979eab",
        stoneLight: "#c4cbd6",
        water: "#3090b8",
        foam: "#ebf8ff",
        vine: "#2e7d36",
        lanternGlow: "#ffcf66",
        trunk: "#5c3c26",
        flowerColors: ["#a972c7", "#d94352", "#f5d76e", "#fffaf0"],
        accentColors: ["#cf2935", "#1f4994"],
        treeRamps: [
          ["#4d994e", "#2d703c", "#18472a"],
          ["#6bb352", "#3e853c", "#21572d"],
          ["#448a46", "#276134", "#153d24"],
        ],
        primarySpecies: "spruce",
        secondarySpecies: "oak",
      };
    case "eg":
      return {
        surfaceMode: "sand",
        grassLight: "#f5d88e",
        grassTop: "#e6c272",
        grassShade: "#cca152",
        grassHill: "#f0cf80",
        grassRim: "#bd9146",
        grassLow: "#b07d3c",
        grassLowRim: "#855a28",
        soilLight: "#d68d4a",
        soil: "#ba7236",
        soilDark: "#874c22",
        rockMid: "#b37242",
        rockDeep: "#7d4c2a",
        rockAccent: "#dba05e",
        wood: "#9c6536",
        woodDark: "#663f1f",
        stone: "#dbc07d",
        stoneLight: "#f5daa0",
        water: "#1fb5c7",
        foam: "#ebfeff",
        vine: "#469940",
        lanternGlow: "#ffa338",
        trunk: "#7d502b",
        flowerColors: ["#f2a93b", "#3cc4d1", "#e65c45", "#fff3cf"],
        accentColors: ["#20aebf", "#edc03b"],
        treeRamps: [
          ["#78c952", "#479e3e", "#276b30"],
          ["#68ba4c", "#3b8c38", "#205c2a"],
          ["#87d459", "#52a842", "#2e7532"],
        ],
        primarySpecies: "palm",
        secondarySpecies: "palm",
      };
    default:
      return {
        surfaceMode: "grass",
        grassLight: "#8ee04e",
        grassTop: "#71ca3e",
        grassShade: "#52aa32",
        grassHill: "#82d446",
        grassRim: "#46992c",
        grassLow: "#1d7340",
        grassLowRim: "#12502e",
        soilLight: "#b56940",
        soil: "#924d2c",
        soilDark: "#69341d",
        rockMid: "#82492d",
        rockDeep: "#5c311f",
        rockAccent: "#a36c4e",
        wood: "#ad693b",
        woodDark: "#704022",
        stone: "#9ca5b5",
        stoneLight: "#cad2e0",
        water: "#32c4e6",
        foam: "#eefdff",
        vine: "#389c3f",
        lanternGlow: "#ffd66b",
        trunk: "#734627",
        flowerColors: ["#f26486", "#ffd452", "#fffaf0", "#ff8c5a"],
        accentColors: ["#e64438", "#f4c245"],
        treeRamps: [
          ["#87de4c", "#47b03d", "#227337"],
          ["#6ec94b", "#39963a", "#1c5e31"],
          ["#9ae354", "#55ba42", "#2a7d39"],
        ],
        primarySpecies: "oak",
        secondarySpecies: "spruce",
      };
  }
}

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function smoothIslandShape(
  radius: number,
  cornerNotch: number,
  rand: () => number,
) {
  const shape = new THREE.Shape();
  const pts: [number, number][] = [];
  const perSide = 5;
  const total = perSide * 4;
  for (let i = 0; i < total; i++) {
    const side = Math.floor(i / perSide);
    const t = (i % perSide) / perSide;
    const u = -1 + t * 2;
    const wave = (rand() - 0.5) * 0.16;
    const r = radius + wave;
    let x = 0;
    let y = 0;
    if (side === 0) {
      x = u * radius;
      y = r;
    } else if (side === 1) {
      x = r;
      y = -u * radius;
    } else if (side === 2) {
      x = -u * radius;
      y = -r;
    } else {
      x = -r;
      y = u * radius;
    }
    const cornerCut = Math.max(
      0,
      Math.abs(x) + Math.abs(y) - radius * cornerNotch,
    );
    if (cornerCut > 0) {
      x -= Math.sign(x) * cornerCut * 0.48;
      y -= Math.sign(y) * cornerCut * 0.48;
    }
    pts.push([x, y]);
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % n];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    if (i === 0) shape.moveTo(mx, my);
    else shape.quadraticCurveTo(x0, y0, mx, my);
  }
  const [fx, fy] = pts[0];
  const [lx, ly] = pts[n - 1];
  shape.quadraticCurveTo(fx, fy, (fx + lx) / 2, (fy + ly) / 2);
  shape.closePath();
  return shape;
}

function organicLobeShape(
  rx: number,
  rz: number,
  seedVal: number,
  pointsCount = 9,
) {
  const rand = seeded(seedVal);
  const shape = new THREE.Shape();
  const pts: [number, number][] = [];
  for (let i = 0; i < pointsCount; i++) {
    const a = (i / pointsCount) * Math.PI * 2;
    const bulge = 0.86 + rand() * 0.28 + Math.sin(a * 2 + seedVal) * 0.08;
    pts.push([Math.cos(a) * rx * bulge, Math.sin(a) * rz * bulge]);
  }
  for (let i = 0; i < pointsCount; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pointsCount];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    if (i === 0) shape.moveTo(mx, my);
    else shape.quadraticCurveTo(x0, y0, mx, my);
  }
  const [fx, fy] = pts[0];
  const [lx, ly] = pts[pointsCount - 1];
  shape.quadraticCurveTo(fx, fy, (fx + lx) / 2, (fy + ly) / 2);
  shape.closePath();
  return shape;
}

function applyPlanarTopUVs(geo: THREE.BufferGeometry, halfExtent: number) {
  const pos = geo.getAttribute("position");
  const uvs = new Float32Array(pos.count * 2);
  const span = halfExtent * 2;
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + halfExtent) / span;
    uvs[i * 2 + 1] = (pos.getZ(i) + halfExtent) / span;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

function applyCliffWallUVs(
  geo: THREE.BufferGeometry,
  topY: number,
  heightSpan: number,
) {
  const pos = geo.getAttribute("position");
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    uvs[i * 2] = (angle / (Math.PI * 2) + 0.5) * 6;
    uvs[i * 2 + 1] = 1 - Math.max(0, Math.min(1, (topY - y) / heightSpan));
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

/** Smooth organic beveled grass/sand hill fused seamlessly into the main island. */
function addOrganicHill(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  rx: number,
  rz: number,
  height: number,
  p: SurroundPalette,
  seedVal: number,
  topColor = p.grassHill,
): number {
  const topY = baseY + height;
  const capThick = Math.min(0.2, Math.max(0.12, height * 0.36));
  const wallDepth = Math.max(0.28, height - capThick + 0.24);

  const capGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(rx, rz, seedVal, 9),
    {
      depth: capThick,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.075,
      bevelSegments: 2,
      curveSegments: 5,
    },
  );
  capGeo.rotateX(Math.PI / 2);
  out.terrain.push({
    geometry: capGeo,
    color: topColor,
    position: [x, topY - 0.055, z],
  });

  const rimGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(rx * 0.94, rz * 0.94, seedVal, 9),
    { depth: 0.1, bevelEnabled: false, curveSegments: 5 },
  );
  rimGeo.rotateX(Math.PI / 2);
  out.terrain.push({
    geometry: rimGeo,
    color: p.grassRim,
    position: [x, topY - capThick - 0.05, z],
  });

  const wallGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(rx * 0.9, rz * 0.9, seedVal, 9),
    {
      depth: wallDepth,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.05,
      bevelSegments: 1,
      curveSegments: 4,
    },
  );
  wallGeo.rotateX(Math.PI / 2);
  out.rocks.push({
    geometry: wallGeo,
    color: p.soil,
    position: [x, topY - capThick - 0.11, z],
  });
  return topY;
}

/** US-exclusive flat-topped layered Red-Rock Canyon Mesa Butte! */
function addSandstoneMesa(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  rx: number,
  rz: number,
  height: number,
  p: SurroundPalette,
  seedVal: number,
): number {
  const topY = baseY + height;
  const layers = [
    { scale: 1.0, h: height * 0.42, y: baseY + height * 0.21, col: p.soilDark },
    { scale: 0.88, h: height * 0.36, y: baseY + height * 0.56, col: p.soil },
    {
      scale: 0.78,
      h: height * 0.26,
      y: baseY + height * 0.87,
      col: p.rockAccent,
    },
  ];
  for (const l of layers) {
    out.rocks.push({
      geometry: new THREE.CylinderGeometry(
        0.92 * l.scale,
        1.04 * l.scale,
        l.h,
        7,
      ),
      color: l.col,
      position: [x, l.y, z],
      rotation: [0, seedVal * 0.3, 0],
      scale: [rx, 1, rz],
    });
  }
  // Thin sun-warmed scrub grass plateau top on the canyon mesa
  out.terrain.push({
    geometry: new THREE.CylinderGeometry(0.75, 0.78, 0.06, 7),
    color: p.grassHill,
    position: [x, topY + 0.02, z],
    rotation: [0, seedVal * 0.3, 0],
    scale: [rx, 1, rz],
  });
  return topY + 0.05;
}

/** VN-exclusive 3-tier Flooded Stepped Jade Rice Terraces! */
function addRiceTerraceHill(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  p: SurroundPalette,
  seedVal: number,
): { topY: number; tier0Y: number } {
  let y = baseY;
  const tiers = [
    { rx: 2.15, rz: 1.9, h: 0.26, grass: "#68c744", water: "#36c9ba" },
    { rx: 1.55, rz: 1.38, h: 0.26, grass: "#7cd44e", water: "#48d4c6" },
    { rx: 1.02, rz: 0.92, h: 0.28, grass: "#8ee058", water: "#5ce0d2" },
  ];
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    y = addOrganicHill(
      out,
      x + i * 0.2,
      y,
      z - i * 0.14,
      t.rx,
      t.rz,
      t.h,
      p,
      seedVal + i * 11,
      t.grass,
    );
    // Shimmering shallow rice-paddy water mirror on the lower two terrace rims
    if (i < 2) {
      out.water.push({
        geometry: new THREE.CylinderGeometry(
          t.rx * 0.84,
          t.rx * 0.84,
          0.025,
          14,
        ),
        color: t.water,
        position: [x + i * 0.2 - 0.12, y + 0.012, z - i * 0.14 + 0.12],
        scale: [1, 1, t.rz / t.rx],
      });
    }
  }
  return { topY: y, tier0Y: baseY + tiers[0].h };
}

/** Smooth organic lowered dark-emerald/desert cliff balcony fused into main cliffs. */
function addOrganicLowerShelf(
  out: DioramaCollector,
  x: number,
  topY: number,
  z: number,
  rx: number,
  rz: number,
  cliffDrop: number,
  p: SurroundPalette,
  seedVal: number,
) {
  const capGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(rx, rz, seedVal, 9),
    {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.07,
      bevelSegments: 2,
      curveSegments: 5,
    },
  );
  capGeo.rotateX(Math.PI / 2);
  out.terrain.push({
    geometry: capGeo,
    color: p.grassLow,
    position: [x, topY - 0.05, z],
  });

  const rimGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(rx * 0.94, rz * 0.94, seedVal, 9),
    { depth: 0.11, bevelEnabled: false, curveSegments: 4 },
  );
  rimGeo.rotateX(Math.PI / 2);
  out.terrain.push({
    geometry: rimGeo,
    color: p.grassLowRim,
    position: [x, topY - 0.22, z],
  });

  const cliffGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(rx * 0.88, rz * 0.88, seedVal, 8),
    {
      depth: cliffDrop * 0.56,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 1,
      curveSegments: 4,
    },
  );
  cliffGeo.rotateX(Math.PI / 2);
  out.rocks.push(
    {
      geometry: cliffGeo,
      color: p.soilDark,
      position: [x, topY - 0.31, z],
    },
    {
      geometry: new THREE.ConeGeometry(
        Math.min(rx, rz) * 0.78,
        cliffDrop * 0.65,
        7,
      ).rotateX(Math.PI),
      color: p.rockDeep,
      position: [x, topY - 0.32 - cliffDrop * 0.56 - cliffDrop * 0.28, z],
      scale: [rx / Math.min(rx, rz), 1, rz / Math.min(rx, rz)],
    },
  );
}

/** Smooth hanging ivy/moss curtains draped over cliff edges. */
function addCliffVine(
  out: DioramaCollector,
  x: number,
  topY: number,
  z: number,
  length: number,
  p: SurroundPalette,
) {
  const segs = Math.max(3, Math.round(length / 0.2));
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const r = 0.12 * (1 - t * 0.45);
    out.props.push({
      geometry: new THREE.SphereGeometry(r, 8, 6),
      color: i % 2 === 0 ? p.vine : p.grassTop,
      position: [
        x + Math.sin(i * 1.2) * 0.035,
        topY - 0.06 - i * (length / segs),
        z + Math.cos(i * 1.1) * 0.035,
      ],
      scale: [1.1, 1.3, 0.8],
    });
  }
}

/** Cascading turquoise waterfall plunging from right headland into lower basin. */
function addCliffWaterfall(
  out: DioramaCollector,
  p: SurroundPalette,
  upperY: number,
  basinY: number,
  bx = 7.18,
  bz = -3.15,
) {
  out.water.push({
    geometry: new THREE.CylinderGeometry(0.48, 0.5, 0.06, 12),
    color: p.water,
    position: [bx - 0.92, upperY - 0.01, bz - 1.05],
  });
  const drop = Math.max(0.42, upperY - basinY);
  out.water.push(
    {
      geometry: new THREE.BoxGeometry(0.46, drop, 0.14),
      color: p.water,
      position: [bx - 0.44, basinY + drop / 2, bz - 0.55],
      rotation: [0.32, -0.65, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.76, 0.72, 0.08, 14),
      color: p.water,
      position: [bx, basinY + 0.04, bz],
    },
    {
      geometry: new THREE.BoxGeometry(0.56, 2.05, 0.14),
      color: p.water,
      position: [bx + 0.54, basinY - 0.98, bz + 0.22],
      rotation: [0, 0.24, 0],
    },
  );
  const foams: readonly [number, number, number, number][] = [
    [bx - 0.36, basinY + 0.09, bz - 0.4, 0.16],
    [bx + 0.46, basinY + 0.06, bz + 0.08, 0.17],
    [bx + 0.56, basinY - 1.95, bz + 0.24, 0.26],
    [bx + 0.72, basinY - 1.82, bz + 0.38, 0.2],
  ];
  for (const [fx, fy, fz, r] of foams) {
    out.props.push({
      geometry: new THREE.SphereGeometry(r, 9, 7),
      color: p.foam,
      position: [fx, fy, fz],
    });
  }
  addSculptedBoulders(out, bx - 0.46, basinY, bz + 0.48, 0.85, p, 0.4, 801);
  addSculptedBoulders(out, bx + 0.24, basinY, bz - 0.5, 0.8, p, 2.1, 809);
}

/** Hand-painted main floating island deck + stratified cliff walls + hanging vines. */
function buildMainIslandBase(
  p: SurroundPalette,
  rand: () => number,
  out: DioramaCollector,
): { deck: THREE.BufferGeometry; cliffs: THREE.BufferGeometry } {
  const deckGeo = new THREE.ExtrudeGeometry(
    smoothIslandShape(BOARD_HALF + 1.56, 1.82, rand),
    {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.095,
      bevelSegments: 3,
      curveSegments: 8,
    },
  );
  deckGeo.rotateX(Math.PI / 2);
  deckGeo.translate(0, ISLAND_TOP - 0.065, 0);
  applyPlanarTopUVs(deckGeo, BOARD_HALF + 1.8);

  const rimGeo = new THREE.ExtrudeGeometry(
    smoothIslandShape(BOARD_HALF + 1.46, 1.8, rand),
    { depth: 0.14, bevelEnabled: false, curveSegments: 6 },
  );
  rimGeo.rotateX(Math.PI / 2);
  out.terrain.push({
    geometry: rimGeo,
    color: p.grassRim,
    position: [0, ISLAND_TOP - 0.27, 0],
  });

  const cliffWallGeo = new THREE.ExtrudeGeometry(
    smoothIslandShape(BOARD_HALF + 1.38, 1.78, rand),
    {
      depth: 1.12,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
      curveSegments: 7,
    },
  );
  cliffWallGeo.rotateX(Math.PI / 2);
  cliffWallGeo.translate(0, ISLAND_TOP - 0.39, 0);
  applyCliffWallUVs(cliffWallGeo, ISLAND_TOP - 0.34, 1.24);

  const midRock = new THREE.CylinderGeometry(
    BOARD_HALF + 1.24,
    BOARD_HALF + 0.12,
    1.0,
    10,
  );
  midRock.rotateY(Math.PI / 10);
  out.rocks.push({
    geometry: midRock,
    color: p.rockMid,
    position: [0, ISLAND_TOP - 1.98, 0],
  });

  const deepCore = new THREE.ConeGeometry(BOARD_HALF + 0.18, 1.48, 10);
  deepCore.rotateX(Math.PI);
  deepCore.rotateY(Math.PI / 10);
  out.rocks.push({
    geometry: deepCore,
    color: p.rockDeep,
    position: [0, ISLAND_TOP - 3.12, 0],
  });

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.2;
    const dist = BOARD_HALF + 0.96 + (i % 3) * 0.22;
    const h = 0.8 + rand() * 0.85;
    const w = 0.65 + rand() * 0.4;
    out.rocks.push({
      geometry: new THREE.ConeGeometry(w, h, 6).rotateX(Math.PI),
      color: i % 3 === 0 ? p.rockAccent : i % 2 === 0 ? p.soil : p.rockMid,
      position: [
        Math.cos(angle) * dist,
        ISLAND_TOP - 0.88 - h / 2,
        Math.sin(angle) * dist,
      ],
      rotation: [
        (rand() - 0.5) * 0.12,
        rand() * Math.PI,
        (rand() - 0.5) * 0.12,
      ],
    });
  }

  const vineSpots: readonly [number, number, number][] = [
    [6.48, 1.55, 0.72],
    [6.44, 3.65, 0.85],
    [6.46, -1.85, 0.76],
    [3.85, 6.46, 0.82],
    [1.45, 6.5, 0.7],
    [-1.35, 6.48, 0.78],
    [-3.75, 6.42, 0.76],
  ];
  for (const [vx, vz, len] of vineSpots) {
    addCliffVine(out, vx, ISLAND_TOP - 0.08, vz, len, p);
  }
  return { deck: deckGeo, cliffs: cliffWallGeo };
}

/** Adds delicate scattered wildflower blossoms & stepping stones around plateau corners. */
function addBaseGroundDetails(
  out: DioramaCollector,
  p: SurroundPalette,
  track: (x: number, z: number) => void,
) {
  const stones: readonly [number, number, number][] = [
    [-5.45, -0.95, 0.2],
    [-5.82, -0.75, 0.18],
    [-5.45, -4.05, 0.2],
    [-3.55, -5.55, 0.2],
    [1.75, -5.55, 0.19],
    [4.45, -5.45, 0.19],
  ];
  stones.forEach(([sx, sz, r], i) => {
    if (!isSurroundPropClear(sx, sz)) return;
    out.rocks.push({
      geometry: new THREE.CylinderGeometry(r * 0.86, r, 0.032, 9),
      color: i % 2 === 0 ? p.stoneLight : p.stone,
      position: [sx, ISLAND_TOP + 0.012, sz],
      scale: [1.15, 1, 0.88],
      rotation: [0, i * 0.8, 0],
    });
  });

  const flowers: readonly [number, number][] = [
    [-5.65, -4.4],
    [-4.55, -5.65],
    [4.55, -5.65],
    [5.65, -4.25],
    [-5.65, 4.15],
    [4.95, 5.55],
    [4.05, 5.75],
  ];
  flowers.forEach(([fx, fz], i) => {
    for (let k = 0; k < 3; k++) {
      const a = i * 1.4 + k * 2.1;
      out.props.push({
        geometry: new THREE.SphereGeometry(0.064, 7, 5),
        color: p.flowerColors[(i + k) % p.flowerColors.length],
        position: [
          fx + Math.cos(a) * 0.18,
          ISLAND_TOP + 0.05,
          fz + Math.sin(a) * 0.18,
        ],
      });
    }
    track(fx, fz);
  });
}

type HillHeights = {
  arch: number;
  lf: number;
  rf: number;
  mainLow: number;
  head: number;
};

type ShelfMap = Record<string, { x: number; y: number; z: number }>;

/**
 * Fills open hill flanks, bright turf apron corners, and all 7 lower dark-emerald
 * shelves with lush multi-height tree groves, layered flowering shrubs, benches,
 * signposts, planters, barrels, log piles, water reeds, and a biome canopy.
 * Every coordinate is strictly clear of the board and all 8 reserve bays.
 */
function addLushPerimeterDressing(
  out: DioramaCollector,
  p: SurroundPalette,
  countryMap: CountryMapId,
  hills: HillHeights,
  shelves: ShelfMap,
  plant: (
    x: number,
    y: number,
    z: number,
    scale: number,
    species: TreeSpecies,
    rampIdx: number,
    yaw: number,
    s: number,
  ) => void,
  track: (x: number, z: number) => void,
  seedVal: number,
) {
  const shrubRamp: readonly [string, string, string] =
    countryMap === "eg"
      ? p.treeRamps[0]
      : [p.grassLight, p.grassTop, p.grassRim];
  const sp = (i: number): TreeSpecies =>
    i % 2 === 0 ? p.primarySpecies : p.secondarySpecies;
  const terracotta =
    countryMap === "it" || countryMap === "fr" || countryMap === "eg";
  const woodland =
    countryMap === "world" ||
    countryMap === "us" ||
    countryMap === "gb" ||
    countryMap === "kr";
  const hasLowerLagoon =
    countryMap === "vn" ||
    countryMap === "jp" ||
    countryMap === "gb" ||
    countryMap === "eg";

  const shrub = (
    x: number,
    y: number,
    z: number,
    scale: number,
    idx: number,
    withFlowers = true,
  ) => {
    const flower = withFlowers
      ? p.flowerColors[(idx + seedVal) % p.flowerColors.length]
      : null;
    addShrubCluster(out, x, y, z, scale, shrubRamp, flower, seedVal + idx * 17);
    track(x, z);
  };

  // A. Lush multi-height companion trees & understory shrubs on all 5 upper hills
  plant(-8.15, hills.arch, -0.5, 0.94, sp(1), 1, 0.8, 501);
  shrub(-7.35, hills.arch, -1.45, 0.95, 1);
  shrub(-7.75, hills.arch, 0.72, 0.92, 2);
  shrub(-8.15, hills.arch, 0.15, 0.88, 22);
  shrub(-8.15, hills.arch, -1.1, 0.86, 23);

  plant(-7.3, hills.lf, -3.65, 0.94, sp(0), 2, 1.3, 502);
  plant(-5.8, hills.lf, -4.6, 0.86, sp(1), 0, 2.2, 503);
  shrub(-6.45, hills.lf, -4.75, 1.0, 3);
  shrub(-7.4, hills.lf, -3.05, 0.9, 24);
  if (woodland) {
    addLogPileAndStump(out, -7.25, hills.lf, -4.55, 0.6, p);
    track(-7.25, -4.55);
  }

  plant(-4.45, hills.rf, -6.7, 0.96, sp(0), 1, 2.6, 504);
  plant(-1.95, hills.rf, -6.85, 0.88, sp(1), 2, 0.5, 505);
  shrub(-3.35, hills.rf, -7.2, 1.05, 4);

  plant(0.52, hills.mainLow, -7.45, 0.95, sp(0), 0, 1.7, 506);
  shrub(1.35, hills.mainLow, -8.05, 0.95, 5);
  if (countryMap !== "vn") {
    plant(3.1, hills.mainLow, -7.65, 0.9, sp(1), 2, 2.9, 507);
    shrub(1.55, hills.mainLow, -7.28, 0.88, 25);
    shrub(3.15, hills.mainLow, -7.28, 0.86, 26);
  }

  plant(4.8, hills.head, -5.65, 0.96, sp(0), 1, 0.4, 508);
  plant(6.55, hills.head, -4.65, 0.88, sp(1), 0, 1.9, 509);
  shrub(5.4, hills.head, -5.95, 1.0, 6);
  shrub(3.85, ISLAND_TOP, -5.75, 0.88, 27);

  // B. Bright main grass/sand apron corners around the board (low-profile near Start)
  // Left corner (-X, +Z)
  plant(-5.9, ISLAND_TOP, 3.65, 0.9, sp(1), 2, 1.1, 510);
  shrub(-5.65, ISLAND_TOP, 2.85, 0.92, 7);
  addSignpost(out, -5.85, ISLAND_TOP, 1.9, 0.55, p);
  track(-5.85, 1.9);
  addFlowerPlanter(out, -5.75, ISLAND_TOP, 4.7, 0.78, p, terracotta);
  track(-5.75, 4.7);
  shrub(-5.45, ISLAND_TOP, 5.15, 0.88, 8);
  addWoodenBench(out, -4.45, ISLAND_TOP, 5.75, -0.2, p);
  track(-4.45, 5.75);
  shrub(-3.95, ISLAND_TOP, 5.85, 0.86, 9);

  // Top corner (-X, -Z)
  plant(-4.75, ISLAND_TOP, -5.65, 0.86, sp(0), 1, 2.4, 511);
  addSignpost(out, -1.95, ISLAND_TOP, -5.85, -0.45, p);
  track(-1.95, -5.85);
  shrub(-2.55, ISLAND_TOP, -5.75, 0.88, 10);

  // Right corner (+X, -Z)
  plant(4.25, ISLAND_TOP, -5.8, 0.84, sp(1), 0, 0.9, 512);
  shrub(4.85, ISLAND_TOP, -5.6, 0.86, 11);
  addBarrelCrateCluster(out, 5.85, ISLAND_TOP, -3.55, -0.4, p);
  track(5.85, -3.55);
  shrub(5.8, ISLAND_TOP, -2.75, 0.88, 12);
  addFlowerPlanter(out, 5.85, ISLAND_TOP, -1.95, Math.PI / 2, p, terracotta);
  track(5.85, -1.95);

  // Front Start corner (+X, +Z) - strictly low-profile benches, planters & blooms
  addWoodenBench(out, 2.15, ISLAND_TOP, 5.85, 0.15, p);
  track(2.15, 5.85);
  addFlowerPlanter(out, 3.35, ISLAND_TOP, 5.85, 0.05, p, terracotta);
  track(3.35, 5.85);
  shrub(4.35, ISLAND_TOP, 5.7, 0.85, 13);
  addFlowerPlanter(out, 5.7, ISLAND_TOP, 4.65, Math.PI / 2, p, terracotta);
  track(5.7, 4.65);
  shrub(5.75, ISLAND_TOP, 3.95, 0.84, 14);

  // C. All 7 lowered dark-emerald cliff balconies: lush groves, reeds & biome canopy
  // 1) leftMid shelf: signature Biome Canopy + companion tree + crates + shrub
  plant(-7.95, shelves.leftMid.y, 4.05, 0.88, sp(1), 1, 1.5, 513);
  shrub(-6.75, shelves.leftMid.y, 4.25, 1.0, 15);
  addBarrelCrateCluster(out, -7.15, shelves.leftMid.y, 2.3, 0.4, p);
  track(-7.15, 2.3);
  const canopyByMap: Record<
    CountryMapId,
    readonly ["parasol" | "stall" | "tent", string, string]
  > = {
    world: ["stall", "#e64438", "#fff8e8"],
    vn: ["stall", "#cc4626", "#f4c245"],
    us: ["stall", "#356648", "#e8d8b5"],
    jp: ["parasol", "#d93829", "#f5ebd6"],
    kr: ["parasol", "#267d6e", "#fff4d9"],
    cn: ["parasol", "#cf2418", "#f2bc36"],
    fr: ["stall", "#2960ad", "#fffaf0"],
    it: ["stall", "#cf5a36", "#fff8e8"],
    gb: ["stall", "#1f4994", "#f5f0e6"],
    eg: ["tent", "#f5e6c8", "#c94632"],
  };
  const [canopyStyle, canopyA, canopyB] = canopyByMap[countryMap];
  addBiomeCanopy(
    out,
    -7.95,
    shelves.leftMid.y,
    2.35,
    0.55,
    canopyStyle,
    canopyA,
    canopyB,
    p,
  );
  track(-7.95, 2.35);

  // 2) farBotLeft shelf
  plant(-5.8, shelves.farBotLeft.y, 6.2, 0.94, sp(0), 2, 0.7, 514);
  plant(-4.75, shelves.farBotLeft.y, 6.55, 0.78, sp(1), 0, 2.1, 515);
  shrub(-4.35, shelves.farBotLeft.y, 6.25, 0.95, 16);

  // 3) botLeft shelf (z >= 7.35 clears Side 0 reserve)
  plant(-3.05, shelves.botLeft.y, 7.75, 0.92, sp(0), 1, 1.2, 516);
  plant(-1.05, shelves.botLeft.y, 7.8, 0.84, sp(1), 2, 2.6, 517);
  shrub(-2.05, shelves.botLeft.y, 8.2, 0.96, 17);
  if (countryMap === "jp") {
    addWaterReeds(out, -2.85, shelves.botLeft.y, 7.35, 0.95, seedVal + 61);
    addWaterReeds(out, -1.25, shelves.botLeft.y, 7.35, 0.9, seedVal + 63);
    track(-2.85, 7.35);
    track(-1.25, 7.35);
  } else if (countryMap === "us") {
    addLogPileAndStump(out, -1.3, shelves.botLeft.y, 7.35, 0.8, p);
    track(-1.3, 7.35);
  }

  // 4) frontLeft shelf
  plant(2.35, shelves.frontLeft.y, 6.95, 0.86, sp(1), 0, 0.6, 518);
  plant(3.95, shelves.frontLeft.y, 6.85, 0.8, sp(0), 2, 2.3, 519);
  shrub(3.15, shelves.frontLeft.y, 7.25, 0.96, 18);

  // 5) frontRight shelf (z >= 3.85 clears Side 3 reserve)
  plant(6.8, shelves.frontRight.y, 4.45, 0.9, sp(0), 1, 1.8, 520);
  shrub(6.1, shelves.frontRight.y, 5.05, 0.96, 19);
  if (countryMap === "world") {
    addToadstoolPair(out, 6.65, shelves.frontRight.y, 3.85, 0.72, 0.8);
  } else {
    addBarrelCrateCluster(out, 6.65, shelves.frontRight.y, 3.85, 0.7, p);
  }
  track(6.65, 3.85);

  // 6) botRight shelf (x >= 7.45 clears Side 3 reserve)
  plant(8.1, shelves.botRight.y, 1.15, 0.92, sp(0), 2, 0.5, 521);
  plant(8.15, shelves.botRight.y, -0.35, 0.86, sp(1), 0, 2.0, 522);
  shrub(7.45, shelves.botRight.y, 1.4, 0.95, 20);
  if (hasLowerLagoon) {
    addWaterReeds(out, 7.75, shelves.botRight.y, 0.88, 0.95, seedVal + 71);
    addWaterReeds(out, 7.75, shelves.botRight.y, -0.15, 0.9, seedVal + 73);
    track(7.75, 0.88);
    track(7.75, -0.15);
  }

  // 7) rightCove waterfall basin shelf (present on all 10 maps)
  plant(8.05, shelves.rightCove.y, -2.5, 0.94, sp(1), 1, 1.4, 523);
  addWaterReeds(out, 6.55, shelves.rightCove.y, -2.55, 1.0, seedVal + 81);
  addWaterReeds(out, 7.8, shelves.rightCove.y, -3.75, 0.95, seedVal + 83);
  track(6.55, -2.55);
  track(7.8, -3.75);
  shrub(6.55, shelves.rightCove.y, -3.75, 0.95, 21);
}

/**
 * Pure builder creating 10 GENUINELY UNIQUE 3D island diorama compositions
 * ("10 kiểu khác nhau hẳn"), verified by unit tests for finite bounds, high/low
 * relief, and zero overlap with the board or all 8 reserve bays.
 */
export function buildMainSurround(countryMap: CountryMapId): {
  deck: THREE.BufferGeometry;
  cliffs: THREE.BufferGeometry;
  rocks: THREE.BufferGeometry;
  terrain: THREE.BufferGeometry;
  props: THREE.BufferGeometry;
  water: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  propPositions: readonly [number, number][];
} {
  const p = paletteFor(countryMap);
  const seedVal =
    20261228 +
    countryMap.charCodeAt(0) * 131 +
    (countryMap.charCodeAt(1) ?? 0) * 37;
  const rand = seeded(seedVal);
  const out: DioramaCollector = {
    terrain: [],
    rocks: [],
    props: [],
    water: [],
    glow: [],
  };
  const propPositions: [number, number][] = [];
  const track = (x: number, z: number) => {
    propPositions.push([x, z]);
  };
  const plant = (
    x: number,
    y: number,
    z: number,
    scale: number,
    species: TreeSpecies,
    rampIdx: number,
    yaw: number,
    s: number,
  ) => {
    const ramp = p.treeRamps[rampIdx % p.treeRamps.length];
    addSculptedTree(out, x, y, z, scale, species, ramp, p.trunk, yaw, s);
    track(x, z);
  };

  // Shared hand-painted floating island base + stepping stones + wildflowers
  const { deck, cliffs } = buildMainIslandBase(p, rand, out);
  addBaseGroundDetails(out, p, track);

  // Shared helper to place the 7 lower cliff shelves with map-specific heights
  const lowerSpecs = [
    {
      key: "leftMid",
      x: -7.26,
      z: 3.35,
      rx: 1.92,
      rz: 1.65,
      drop: 0.52,
      cliff: 1.55,
      s: 71,
    },
    {
      key: "botLeft",
      x: -2.05,
      z: 7.26,
      rx: 1.9,
      rz: 1.66,
      drop: 0.56,
      cliff: 1.55,
      s: 72,
    },
    {
      key: "farBotLeft",
      x: -5.05,
      z: 5.75,
      rx: 1.68,
      rz: 1.52,
      drop: 0.62,
      cliff: 1.48,
      s: 73,
    },
    {
      key: "rightCove",
      x: 7.18,
      z: -3.15,
      rx: 1.78,
      rz: 1.6,
      drop: 0.48,
      cliff: 1.55,
      s: 74,
    },
    {
      key: "botRight",
      x: 7.26,
      z: 0.4,
      rx: 1.84,
      rz: 1.62,
      drop: 0.56,
      cliff: 1.55,
      s: 75,
    },
    {
      key: "frontRight",
      x: 6.0,
      z: 4.25,
      rx: 1.68,
      rz: 1.46,
      drop: 0.6,
      cliff: 1.45,
      s: 76,
    },
    {
      key: "frontLeft",
      x: 3.15,
      z: 6.6,
      rx: 1.56,
      rz: 1.24,
      drop: 0.66,
      cliff: 1.38,
      s: 77,
    },
  ] as const;

  const shelves: Record<string, { x: number; y: number; z: number }> = {};
  for (const sh of lowerSpecs) {
    const sy = ISLAND_TOP - sh.drop;
    addOrganicLowerShelf(
      out,
      sh.x,
      sy,
      sh.z,
      sh.rx,
      sh.rz,
      sh.cliff,
      p,
      seedVal + sh.s,
    );
    shelves[sh.key] = { x: sh.x, y: sy, z: sh.z };
  }

  const hills: HillHeights = {
    arch: ISLAND_TOP + 0.32,
    lf: ISLAND_TOP + 0.3,
    rf: ISLAND_TOP + 0.32,
    mainLow: ISLAND_TOP + 0.34,
    head: ISLAND_TOP + 0.36,
  };

  // ── 10 GENUINELY UNIQUE MAP DIORAMA COMPOSITIONS ──────────────────────────
  switch (countryMap) {
    // 1. WORLD: Enchanted Fairy Valley - Stone Arch, Timber Waterwheel Mill, Toadstool Groves & Oak Forest
    case "world": {
      const hArch = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.85,
        1.8,
        0.32,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.55,
        0.3,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.6,
        0.32,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hMillLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.05,
        1.8,
        0.34,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hMillTop = addOrganicHill(
        out,
        2.35,
        hMillLow,
        -7.35,
        1.22,
        1.14,
        0.32,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.36,
        p,
        seedVal + 66,
      );
      hills.arch = hArch;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hMillLow;
      hills.head = hHead;

      addStoneFairyArch(out, -7.35, hArch, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addWaterwheelMill(out, 2.35, hMillTop, -7.35, Math.PI / 4, p);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      addRusticFence(out, -6.35, hLF, -4.05, 1.55, Math.PI / 2 - 0.12, p);
      addRusticFence(out, -3.15, hRF, -6.45, 1.65, 0.08, p);
      addRusticFence(out, 5.65, hHead, -5.15, 1.25, -Math.PI / 4, p);
      track(-6.35, -4.05);
      track(-3.15, -6.45);

      // Lush branching Oaks & Spruces
      plant(-8.0, hArch, 0.5, 1.08, "oak", 0, 0.4, 101);
      plant(-7.75, hArch, -1.25, 0.94, "spruce", 1, 1.2, 102);
      plant(-6.05, ISLAND_TOP, 2.55, 0.92, "oak", 2, 2.1, 103);
      plant(-6.85, hLF, -4.35, 1.05, "oak", 0, 2.9, 104);
      plant(-2.55, hRF, -6.85, 1.1, "oak", 2, 0.7, 105);
      plant(-4.15, hRF, -6.25, 0.92, "spruce", 1, 1.8, 106);
      plant(0.95, hMillLow, -7.35, 1.08, "oak", 0, 2.4, 107);
      plant(6.05, hHead, -5.65, 1.06, "spruce", 1, 3.1, 108);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z - 0.1,
        1.05,
        "oak",
        2,
        0.9,
        109,
      );

      // Storybook coral-red spotted toadstool pairs on lower dark-emerald shelves!
      addToadstoolPair(
        out,
        shelves.botLeft.x,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.05,
        0.6,
      );
      addToadstoolPair(
        out,
        shelves.botRight.x,
        shelves.botRight.y,
        shelves.botRight.z,
        1.08,
        2.1,
      );
      addToadstoolPair(out, 1.55, hMillLow, -7.8, 0.96, 0.9);
      addToadstoolPair(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        0.9,
        1.5,
      );
      track(shelves.botLeft.x, shelves.botLeft.z);
      track(shelves.botRight.x, shelves.botRight.z);

      addSculptedBoulders(out, -7.35, hArch, 0.45, 0.95, p, 0.5, 201);
      addSculptedBoulders(out, -6.75, hLF, -3.85, 1.05, p, 1.4, 202);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        0.95,
        p,
        0.8,
        203,
      );
      addSculptedBoulders(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        0.92,
        p,
        1.9,
        204,
      );
      addLantern(out, -7.35, hArch, 0.85, p, "wood", 1.0);
      addLantern(out, -3.95, hRF, -6.15, p, "wood", 1.0);
      addLantern(
        out,
        shelves.frontRight.x - 0.4,
        shelves.frontRight.y,
        shelves.frontRight.z + 0.3,
        p,
        "wood",
        0.95,
      );
      break;
    }

    // 2. VIETNAM: 3-Tier Flooded Rice Terraces, Cổng Làng, Chòi Vọng Cảnh, Hạ Long Karst Cove & Sampan Pier!
    case "vn": {
      const hGate = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.85,
        1.8,
        0.32,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.65,
        1.52,
        0.28,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.85,
        1.58,
        0.32,
        p,
        seedVal + 33,
        p.grassTop,
      );
      // Signature 3-tier flooded stepped jade rice terraces on the upper-right!
      const { topY: hRiceTop, tier0Y: hRiceBase } = addRiceTerraceHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.05,
        p,
        seedVal + 44,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.74,
        1.62,
        0.36,
        p,
        seedVal + 66,
      );
      hills.arch = hGate;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hRiceBase;
      hills.head = hHead;

      addVietnameseGate(out, -7.35, hGate, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addAsianPavilion(out, 2.25, hRiceTop, -7.35, Math.PI / 4, p, false);
      track(2.25, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Hạ Long Bay karst limestone spires + turquoise lagoon + wooden pier & sampan boat!
      out.water.push({
        geometry: new THREE.CylinderGeometry(1.15, 1.1, 0.08, 14),
        color: p.water,
        position: [
          shelves.botRight.x,
          shelves.botRight.y + 0.03,
          shelves.botRight.z,
        ],
      });
      addKarstMountain(
        out,
        shelves.botRight.x + 0.45,
        shelves.botRight.y,
        shelves.botRight.z - 0.35,
        0.52,
        1.35,
        p,
        301,
      );
      addWoodenPierAndBoat(
        out,
        shelves.botRight.x - 0.35,
        shelves.botRight.y + 0.04,
        shelves.botRight.z + 0.35,
        -0.5,
        "#d6702b",
      );
      addKarstMountain(out, 6.25, hHead, -5.4, 0.56, 1.48, p, 302);
      track(shelves.botRight.x, shelves.botRight.z);

      // Lush Bamboo Groves + Tropical Palms & Banyan Oaks
      addBambooGrove(
        out,
        shelves.botLeft.x,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.15,
        0.6,
      );
      addBambooGrove(out, -7.85, hGate, -1.25, 1.05, 1.4);
      addBambooGrove(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        1.0,
        2.1,
      );
      plant(-8.0, hGate, 0.55, 1.05, "oak", 0, 0.5, 111);
      plant(-6.85, hLF, -4.3, 1.0, "palm", 1, 1.2, 112);
      plant(-2.6, hRF, -6.85, 1.08, "oak", 2, 2.0, 113);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.02,
        "palm",
        0,
        0.8,
        114,
      );
      plant(-6.05, ISLAND_TOP, 2.55, 0.9, "oak", 1, 1.7, 115);

      addRusticFence(out, -6.35, hLF, -4.05, 1.5, Math.PI / 2 - 0.12, p);
      addRusticFence(out, -3.15, hRF, -6.45, 1.6, 0.08, p);
      addSculptedBoulders(out, -7.35, hGate, 0.45, 0.92, p, 0.4, 211);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        0.95,
        p,
        1.1,
        212,
      );
      addLantern(out, -7.35, hGate, 0.85, p, "wood", 1.05);
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "wood",
        1.0,
      );
      break;
    }

    // 3. UNITED STATES: Layered Red-Rock Sandstone Mesas, Timber Ranger Lodge, Autumn Maples & Spruces, Campfire!
    case "us": {
      // Flat-topped striated Grand Canyon sandstone mesas replace rounded green hills!
      const hArch = addSandstoneMesa(
        out,
        -7.05,
        ISLAND_TOP,
        -0.35,
        1.85,
        1.78,
        0.42,
        p,
        seedVal + 11,
      );
      const hLF = addSandstoneMesa(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.62,
        1.48,
        0.34,
        p,
        seedVal + 22,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.6,
        0.32,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hLodgeLow = addSandstoneMesa(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.05,
        1.8,
        0.38,
        p,
        seedVal + 44,
      );
      const hLodgeTop = addSandstoneMesa(
        out,
        2.35,
        hLodgeLow,
        -7.35,
        1.25,
        1.15,
        0.32,
        p,
        seedVal + 55,
      );
      const hHead = addSandstoneMesa(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.62,
        0.42,
        p,
        seedVal + 66,
      );
      hills.arch = hArch;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hLodgeLow;
      hills.head = hHead;

      addNationalParkArch(out, -7.35, hArch, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addNationalParkLodge(out, 2.35, hLodgeTop, -7.35, Math.PI / 4, p);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Authentic Douglas Fir Spruces (deep green ramp 0) + Crimson Maples (ramp 1) + Golden Aspens (ramp 2)!
      plant(-8.0, hArch, 0.5, 1.12, "spruce", 0, 0.3, 121);
      plant(-7.75, hArch, -1.25, 0.96, "maple", 1, 1.2, 122);
      plant(-6.05, ISLAND_TOP, 2.55, 0.95, "spruce", 0, 2.1, 123);
      plant(-6.85, hLF, -4.3, 1.08, "maple", 2, 2.8, 124);
      plant(-2.55, hRF, -6.85, 1.14, "spruce", 0, 0.6, 125);
      plant(-4.15, hRF, -6.25, 0.96, "maple", 1, 1.7, 126);
      plant(0.85, hLodgeLow, -7.35, 1.1, "maple", 2, 2.3, 127);
      plant(6.05, hHead, -5.65, 1.1, "spruce", 0, 3.0, 128);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.1,
        "spruce",
        0,
        0.8,
        129,
      );
      plant(
        shelves.botRight.x + 0.1,
        shelves.botRight.y,
        shelves.botRight.z,
        0.98,
        "maple",
        1,
        1.4,
        130,
      );

      // Glowing National Park Campfire Ring on bottom-left canyon shelf!
      addCampfireRing(
        out,
        shelves.botLeft.x,
        shelves.botLeft.y,
        shelves.botLeft.z,
      );
      addSculptedBoulders(
        out,
        shelves.botLeft.x - 0.55,
        shelves.botLeft.y,
        shelves.botLeft.z - 0.2,
        0.85,
        p,
        0.6,
        221,
      );
      track(shelves.botLeft.x, shelves.botLeft.z);

      addRusticFence(out, -6.35, hLF, -4.05, 1.55, Math.PI / 2 - 0.12, p);
      addRusticFence(out, -3.15, hRF, -6.45, 1.65, 0.08, p);
      addSculptedBoulders(out, -7.35, hArch, 0.45, 1.0, p, 0.4, 222);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        1.0,
        p,
        1.1,
        223,
      );
      addSculptedBoulders(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        1.02,
        p,
        2.2,
        224,
      );
      addLantern(out, -7.35, hArch, 0.85, p, "wood", 1.0);
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "wood",
        0.95,
      );
      break;
    }

    // 4. JAPAN: Sakura Shrine, Upturned Torii, 3-Tier Pagoda, Zen Koi Pond + Red Drum Bridge & Steaming Onsen!
    case "jp": {
      const hTorii = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.85,
        1.8,
        0.32,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.52,
        0.28,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.6,
        0.3,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hPagLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.05,
        1.8,
        0.32,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hPagTop = addOrganicHill(
        out,
        2.35,
        hPagLow,
        -7.35,
        1.18,
        1.12,
        0.32,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.36,
        p,
        seedVal + 66,
      );
      hills.arch = hTorii;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hPagLow;
      hills.head = hHead;

      addToriiGate(out, -7.35, hTorii, -0.35, Math.PI / 4);
      track(-7.35, -0.35);
      addJapanesePagoda(out, 2.35, hPagTop, -7.35, Math.PI / 4, p);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Zen Koi Pond + Red Arched Drum Footbridge on bottom-left lower terrace!
      out.water.push({
        geometry: new THREE.CylinderGeometry(1.05, 1.0, 0.08, 14),
        color: p.water,
        position: [
          shelves.botLeft.x,
          shelves.botLeft.y + 0.03,
          shelves.botLeft.z,
        ],
      });
      addRedDrumBridge(
        out,
        shelves.botLeft.x,
        shelves.botLeft.y + 0.05,
        shelves.botLeft.z,
        0.45,
      );
      track(shelves.botLeft.x, shelves.botLeft.z);

      // Steaming Turquoise Onsen Rock Bath on bottom-right terrace!
      out.water.push({
        geometry: new THREE.CylinderGeometry(0.95, 0.9, 0.08, 14),
        color: "#6ee0f0",
        position: [
          shelves.botRight.x,
          shelves.botRight.y + 0.03,
          shelves.botRight.z,
        ],
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        out.rocks.push({
          geometry: sculptRockGeometry(0.24, 0.18, 0.22, 400 + i * 7),
          color: i % 2 === 0 ? p.stone : p.rockMid,
          position: [
            shelves.botRight.x + Math.cos(a) * 0.95,
            shelves.botRight.y + 0.08,
            shelves.botRight.z + Math.sin(a) * 0.95,
          ],
        });
      }
      addLantern(
        out,
        shelves.botRight.x - 0.55,
        shelves.botRight.y,
        shelves.botRight.z + 0.55,
        p,
        "stone",
        1.05,
      );
      track(shelves.botRight.x, shelves.botRight.z);

      // Multi-branch Sakura Cherry Blossoms + Zen Pines + Bamboo
      plant(-8.0, hTorii, 0.5, 1.1, "sakura", 0, 0.4, 141);
      plant(-7.75, hTorii, -1.25, 0.96, "sakura", 1, 1.3, 142);
      plant(-6.05, ISLAND_TOP, 2.55, 0.95, "sakura", 0, 2.1, 143);
      plant(-6.85, hLF, -4.3, 1.06, "spruce", 2, 2.7, 144);
      plant(-2.55, hRF, -6.85, 1.12, "sakura", 1, 0.6, 145);
      plant(0.95, hPagLow, -7.35, 1.08, "sakura", 0, 2.2, 146);
      plant(6.05, hHead, -5.65, 1.04, "spruce", 2, 3.0, 147);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.05,
        "sakura",
        1,
        0.9,
        148,
      );
      addBambooGrove(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        1.02,
        1.5,
      );

      addLantern(out, -7.35, hTorii, 0.85, p, "stone", 1.05);
      addLantern(out, -3.95, hRF, -6.15, p, "stone", 1.0);
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "stone",
        1.0,
      );
      addRusticFence(out, -6.35, hLF, -4.05, 1.5, Math.PI / 2 - 0.12, p);
      addRusticFence(out, -3.15, hRF, -6.45, 1.6, 0.08, p);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        0.95,
        p,
        0.7,
        241,
      );
      break;
    }

    // 5. SOUTH KOREA: Stone Fortress Wall (Seonggwak), Dancheong Hanok Gate, Jeongja Pavilion & Golden Ginkgo Groves!
    case "kr": {
      const hGate = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.85,
        1.8,
        0.32,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.55,
        0.32,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.62,
        0.34,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hPavLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.05,
        1.8,
        0.34,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hPavTop = addOrganicHill(
        out,
        2.35,
        hPavLow,
        -7.35,
        1.2,
        1.12,
        0.34,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.38,
        p,
        seedVal + 66,
      );
      hills.arch = hGate;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hPavLow;
      hills.head = hHead;

      addHanokGate(out, -7.35, hGate, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addAsianPavilion(out, 2.35, hPavTop, -7.35, Math.PI / 4, p, false);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Authentic Crenelated Stone Mountain Fortress Walls (Seonggwak) instead of wood fences!
      addStoneWall(out, -6.35, hLF, -4.05, 1.75, Math.PI / 2 - 0.12, p, true);
      addStoneWall(out, -3.15, hRF, -6.45, 1.9, 0.08, p, true);
      addStoneWall(out, 5.65, hHead, -5.15, 1.35, -Math.PI / 4, p, true);
      track(-6.35, -4.05);
      track(-3.15, -6.45);

      // Golden Ginkgo (ramp 0) + Crimson Maple (ramp 1) + Mountain Pines (ramp 2)
      plant(-8.0, hGate, 0.5, 1.12, "maple", 0, 0.5, 151);
      plant(-7.75, hGate, -1.25, 0.98, "maple", 1, 1.4, 152);
      plant(-6.05, ISLAND_TOP, 2.55, 0.95, "maple", 0, 2.1, 153);
      plant(-6.85, hLF, -4.35, 1.06, "spruce", 2, 2.9, 154);
      plant(-2.55, hRF, -6.85, 1.14, "maple", 0, 0.7, 155);
      plant(0.95, hPavLow, -7.35, 1.1, "maple", 1, 2.2, 156);
      plant(6.05, hHead, -5.65, 1.08, "spruce", 2, 3.0, 157);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.08,
        "maple",
        0,
        0.9,
        158,
      );
      plant(
        shelves.botLeft.x + 0.1,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.0,
        "maple",
        1,
        1.7,
        159,
      );
      plant(
        shelves.botRight.x + 0.1,
        shelves.botRight.y,
        shelves.botRight.z,
        0.96,
        "maple",
        0,
        2.4,
        160,
      );

      // Bukhansan granite crag rocks & stone lanterns
      addSculptedBoulders(out, -7.35, hGate, 0.45, 1.05, p, 0.6, 251);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        1.05,
        p,
        1.2,
        252,
      );
      addSculptedBoulders(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        1.02,
        p,
        2.0,
        253,
      );
      addLantern(out, -7.35, hGate, 0.85, p, "stone", 1.08);
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "stone",
        1.05,
      );
      addLantern(
        out,
        shelves.botRight.x - 0.48,
        shelves.botRight.y,
        shelves.botRight.z + 0.35,
        p,
        "stone",
        1.0,
      );
      break;
    }

    // 6. CHINA: Towering Guilin Karst Spires, 3-Bay Imperial Paifang, Golden Ting Pavilion & Weeping Willows!
    case "cn": {
      const hGate = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.88,
        1.82,
        0.34,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.55,
        0.34,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.62,
        0.34,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hPavLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.05,
        1.8,
        0.36,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hPavTop = addOrganicHill(
        out,
        2.35,
        hPavLow,
        -7.35,
        1.2,
        1.12,
        0.36,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.4,
        p,
        seedVal + 66,
      );
      hills.arch = hGate;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hPavLow;
      hills.head = hHead;

      addImperialPaifang(out, -7.35, hGate, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addAsianPavilion(out, 2.35, hPavTop, -7.35, Math.PI / 4, p, true);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Dramatic Tall Misty Guilin Karst Mountain Spires defining a bold vertical skyline!
      addKarstMountain(out, -6.85, hLF, -4.25, 0.72, 1.72, p, 361);
      addKarstMountain(out, 6.25, hHead, -5.55, 0.74, 1.82, p, 362);
      addKarstMountain(
        out,
        shelves.botRight.x + 0.3,
        shelves.botRight.y,
        shelves.botRight.z - 0.2,
        0.56,
        1.38,
        p,
        363,
      );
      addKarstMountain(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        0.5,
        1.22,
        p,
        364,
      );
      track(shelves.botRight.x, shelves.botRight.z);

      // Graceful Weeping Willows, Bamboo Groves & Bonsai Pines
      plant(-8.05, hGate, 0.65, 1.06, "willow", 0, 0.5, 161);
      plant(-6.05, ISLAND_TOP, 2.55, 0.96, "willow", 2, 1.4, 162);
      plant(-2.55, hRF, -6.85, 1.08, "spruce", 1, 2.1, 163);
      plant(0.95, hPavLow, -7.35, 1.06, "willow", 0, 2.6, 164);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.05,
        "willow",
        2,
        0.9,
        165,
      );
      addBambooGrove(
        out,
        shelves.botLeft.x,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.18,
        0.8,
      );
      addBambooGrove(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        1.05,
        1.9,
      );

      addStoneWall(out, -3.15, hRF, -6.45, 1.75, 0.08, p, true);
      addLantern(out, -7.35, hGate, 0.85, p, "wood", 1.08);
      addLantern(
        out,
        shelves.botLeft.x + 0.5,
        shelves.botLeft.y,
        shelves.botLeft.z - 0.25,
        p,
        "wood",
        1.0,
      );
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        0.98,
        p,
        0.8,
        261,
      );
      break;
    }

    // 7. FRANCE: Provence Lavender Vineyard Terraces, Arc de Triomphe, Stone Windmill & Cypresses!
    case "fr": {
      const hArch = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.85,
        1.8,
        0.32,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.55,
        0.3,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.62,
        0.32,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hMillLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.08,
        1.82,
        0.34,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hMillTop = addOrganicHill(
        out,
        2.35,
        hMillLow,
        -7.35,
        1.18,
        1.12,
        0.34,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.36,
        p,
        seedVal + 66,
      );
      hills.arch = hArch;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hMillLow;
      hills.head = hHead;

      addArcDeTriomphe(out, -7.35, hArch, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addProvenceWindmill(out, 2.35, hMillTop, -7.35, Math.PI / 4, p);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Lush sculpted violet Provence lavender rows across sunlit green hills & balconies!
      addLavenderVineyard(out, 1.15, hMillLow, -7.4, 0.3, 1.05);
      addLavenderVineyard(
        out,
        shelves.botLeft.x,
        shelves.botLeft.y,
        shelves.botLeft.z,
        0.5,
        1.08,
      );
      addLavenderVineyard(
        out,
        shelves.botRight.x,
        shelves.botRight.y,
        shelves.botRight.z,
        -0.4,
        1.02,
      );
      addLavenderVineyard(out, -3.15, hRF, -6.45, 0.1, 0.95);
      track(shelves.botLeft.x, shelves.botLeft.z);
      track(shelves.botRight.x, shelves.botRight.z);

      // Sculpted Ribbed Cypresses & Sunlit Provence Oaks
      plant(-8.05, hArch, 0.55, 1.12, "cypress", 0, 0.4, 171);
      plant(-7.75, hArch, -1.25, 0.96, "cypress", 2, 1.2, 172);
      plant(-6.05, ISLAND_TOP, 2.55, 0.96, "oak", 1, 2.1, 173);
      plant(-6.85, hLF, -4.3, 1.06, "cypress", 0, 2.8, 174);
      plant(-2.45, hRF, -6.9, 1.12, "oak", 1, 0.6, 175);
      plant(6.05, hHead, -5.65, 1.08, "cypress", 0, 3.0, 176);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.08,
        "cypress",
        2,
        0.8,
        177,
      );
      plant(
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        0.98,
        "cypress",
        0,
        1.6,
        178,
      );

      addStoneWall(out, -6.35, hLF, -4.05, 1.55, Math.PI / 2 - 0.12, p, false);
      addRusticFence(out, 5.65, hHead, -5.15, 1.2, -Math.PI / 4, p);
      addSculptedBoulders(out, -7.35, hArch, 0.5, 0.92, p, 0.5, 271);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        0.95,
        p,
        1.1,
        272,
      );
      addLantern(out, -7.35, hArch, 0.85, p, "wood", 1.05);
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "wood",
        1.0,
      );
      break;
    }

    // 8. ITALY: FLIPPED LAYOUT! Tuscan Bell-Tower Villa (Upper-Left), 3-Arch Aqueduct (Upper-Right), Amalfi Village (Lower-Right)!
    case "it": {
      const hVilla = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.88,
        1.82,
        0.34,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.55,
        0.3,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.62,
        0.32,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hAqueLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.08,
        1.82,
        0.34,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.36,
        p,
        seedVal + 66,
      );
      hills.arch = hVilla;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hAqueLow;
      hills.head = hHead;

      // Unique layout: Tuscan Bell-Tower Villa on Upper-Left + 3-Arch Aqueduct on Upper-Right!
      addTuscanVillaTower(out, -7.35, hVilla, -0.35, Math.PI / 4, p);
      track(-7.35, -0.35);
      addRomanAqueduct(out, 2.15, hAqueLow, -7.35, Math.PI / 4, p);
      track(2.15, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Colorful Stacked Amalfi Cliffside Village perched right on the Lower-Right coastal shelf!
      addAmalfiCliffVillage(
        out,
        shelves.botRight.x,
        shelves.botRight.y,
        shelves.botRight.z,
        -Math.PI / 4,
      );
      track(shelves.botRight.x, shelves.botRight.z);

      // Classic Italian Cypress Alleys + Sunlit Olive Oaks
      plant(-8.1, hVilla, 0.65, 1.15, "cypress", 0, 0.3, 181);
      plant(-7.8, hVilla, -1.35, 1.05, "cypress", 2, 1.1, 182);
      plant(-6.05, ISLAND_TOP, 2.55, 1.0, "cypress", 0, 2.0, 183);
      plant(-6.85, hLF, -4.3, 1.02, "oak", 1, 2.7, 184);
      plant(-2.55, hRF, -6.85, 1.12, "cypress", 0, 0.6, 185);
      plant(-3.95, hRF, -6.2, 0.96, "oak", 1, 1.7, 186);
      plant(0.85, hAqueLow, -7.35, 1.08, "cypress", 2, 2.3, 187);
      plant(6.05, hHead, -5.65, 1.1, "cypress", 0, 3.0, 188);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.05,
        "oak",
        1,
        0.8,
        189,
      );
      plant(
        shelves.botLeft.x + 0.15,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.05,
        "cypress",
        0,
        1.5,
        190,
      );

      // Weathered travertine dry-stone terrace walls & ancient marble rubble
      addStoneWall(out, -6.35, hLF, -4.05, 1.55, Math.PI / 2 - 0.12, p, false);
      addStoneWall(out, -3.15, hRF, -6.45, 1.65, 0.08, p, false);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        0.95,
        p,
        0.7,
        281,
      );
      addSculptedBoulders(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        0.96,
        p,
        1.8,
        282,
      );
      addLantern(out, -7.35, hVilla, 0.85, p, "wood", 1.0);
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "stone",
        1.0,
      );
      break;
    }

    // 9. UNITED KINGDOM: Full Stonehenge Megalith Ring (Upper-Left), Striped Coastal Lighthouse (Right Headland), Loch Pier!
    case "gb": {
      const hStone = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.92,
        1.86,
        0.34,
        p,
        seedVal + 11,
      );
      const hLF = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.68,
        1.55,
        0.32,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hRF = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.88,
        1.62,
        0.34,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hMoorLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.08,
        1.82,
        0.34,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hLightTop = addOrganicHill(
        out,
        2.35,
        hMoorLow,
        -7.35,
        1.24,
        1.16,
        0.34,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.78,
        1.65,
        0.4,
        p,
        seedVal + 66,
      );
      hills.arch = hStone;
      hills.lf = hLF;
      hills.rf = hRF;
      hills.mainLow = hMoorLow;
      hills.head = hHead;

      // Unique UK layout: Full 8-stone Stonehenge Ring on Upper-Left + Red-White Striped Lighthouse on Upper-Right Summit!
      addStonehengeRing(out, -7.35, hStone, -0.35, p);
      track(-7.35, -0.35);
      addHighlandLighthouse(out, 2.35, hLightTop, -7.35, Math.PI / 4, p);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Scottish Loch Cove + Wooden Boathouse Pier on Lower-Right!
      out.water.push({
        geometry: new THREE.CylinderGeometry(1.12, 1.06, 0.08, 14),
        color: p.water,
        position: [
          shelves.botRight.x,
          shelves.botRight.y + 0.03,
          shelves.botRight.z,
        ],
      });
      addWoodenPierAndBoat(
        out,
        shelves.botRight.x - 0.25,
        shelves.botRight.y + 0.04,
        shelves.botRight.z + 0.2,
        -0.4,
        null,
      );
      track(shelves.botRight.x, shelves.botRight.z);

      // Dry-stone Scottish Highland moorland walls!
      addStoneWall(out, -6.35, hLF, -4.05, 1.65, Math.PI / 2 - 0.12, p, false);
      addStoneWall(out, -3.15, hRF, -6.45, 1.75, 0.08, p, false);
      addStoneWall(out, 5.65, hHead, -5.15, 1.35, -Math.PI / 4, p, true);

      // Rugged Highland Spruces & Ancient Oaks + Dramatic Slate Crags
      plant(-8.1, hStone, 0.75, 1.12, "spruce", 0, 0.4, 191);
      plant(-6.05, ISLAND_TOP, 2.55, 0.96, "spruce", 2, 1.3, 192);
      plant(-6.85, hLF, -4.3, 1.08, "oak", 1, 2.1, 193);
      plant(-2.55, hRF, -6.85, 1.14, "spruce", 0, 2.8, 194);
      plant(0.95, hMoorLow, -7.35, 1.1, "spruce", 2, 0.7, 195);
      plant(6.05, hHead, -5.65, 1.06, "oak", 1, 1.8, 196);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.08,
        "spruce",
        0,
        0.9,
        197,
      );
      plant(
        shelves.botLeft.x + 0.1,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.0,
        "spruce",
        2,
        2.3,
        198,
      );

      addSculptedBoulders(out, 5.55, hHead, -5.55, 1.12, p, 0.5, 291);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        1.05,
        p,
        1.2,
        292,
      );
      addSculptedBoulders(
        out,
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        1.05,
        p,
        2.1,
        293,
      );
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "stone",
        1.05,
      );
      break;
    }

    // 10. EGYPT: Golden Sahara Dunes, Monumental Temple Pylon, Hypostyle Colonnade & Nile Felucca Oasis Lagoon!
    case "eg": {
      const hPylon = addOrganicHill(
        out,
        -7.0,
        ISLAND_TOP,
        -0.35,
        1.9,
        1.85,
        0.34,
        p,
        seedVal + 11,
      );
      const hDuneL = addOrganicHill(
        out,
        -6.35,
        ISLAND_TOP,
        -3.85,
        1.72,
        1.56,
        0.32,
        p,
        seedVal + 22,
        p.grassTop,
      );
      const hDuneR = addOrganicHill(
        out,
        -3.15,
        ISLAND_TOP,
        -6.35,
        1.9,
        1.62,
        0.32,
        p,
        seedVal + 33,
        p.grassTop,
      );
      const hTempleLow = addOrganicHill(
        out,
        1.85,
        ISLAND_TOP,
        -7.0,
        2.08,
        1.82,
        0.34,
        p,
        seedVal + 44,
        p.grassTop,
      );
      const hTempleTop = addOrganicHill(
        out,
        2.35,
        hTempleLow,
        -7.35,
        1.24,
        1.16,
        0.32,
        p,
        seedVal + 55,
      );
      const hHead = addOrganicHill(
        out,
        5.65,
        ISLAND_TOP,
        -5.05,
        1.76,
        1.65,
        0.36,
        p,
        seedVal + 66,
      );
      hills.arch = hPylon;
      hills.lf = hDuneL;
      hills.rf = hDuneR;
      hills.mainLow = hTempleLow;
      hills.head = hHead;

      addEgyptianPylon(out, -7.35, hPylon, -0.35, Math.PI / 4);
      track(-7.35, -0.35);
      addPharaohColonnade(out, 2.35, hTempleTop, -7.35, Math.PI / 4);
      track(2.35, -7.35);
      addCliffWaterfall(out, p, hHead, shelves.rightCove.y);

      // Lush Nile Oasis Lagoon + Wooden Pier + White-Sailed Felucca Sailboat on Lower-Right!
      out.water.push({
        geometry: new THREE.CylinderGeometry(1.16, 1.1, 0.08, 14),
        color: p.water,
        position: [
          shelves.botRight.x,
          shelves.botRight.y + 0.03,
          shelves.botRight.z,
        ],
      });
      addWoodenPierAndBoat(
        out,
        shelves.botRight.x - 0.3,
        shelves.botRight.y + 0.04,
        shelves.botRight.z + 0.25,
        -0.45,
        "#fff8e8",
      );
      track(shelves.botRight.x, shelves.botRight.z);

      // Ringed Curving Date Palms with Coconuts & 9 Arched Fronds framing the Oasis & Temples!
      plant(-8.1, hPylon, 0.65, 1.15, "palm", 0, 0.4, 201);
      plant(-7.75, hPylon, -1.35, 0.98, "palm", 1, 1.4, 202);
      plant(-6.05, ISLAND_TOP, 2.55, 0.96, "palm", 2, 2.1, 203);
      plant(-6.85, hDuneL, -4.3, 1.05, "palm", 0, 2.9, 204);
      plant(-2.55, hDuneR, -6.85, 1.12, "palm", 1, 0.7, 205);
      plant(0.95, hTempleLow, -7.35, 1.08, "palm", 2, 2.2, 206);
      plant(6.05, hHead, -5.65, 1.1, "palm", 0, 3.0, 207);
      plant(
        shelves.leftMid.x - 0.15,
        shelves.leftMid.y,
        shelves.leftMid.z,
        1.08,
        "palm",
        1,
        0.8,
        208,
      );
      plant(
        shelves.botLeft.x + 0.25,
        shelves.botLeft.y,
        shelves.botLeft.z,
        1.02,
        "palm",
        0,
        1.6,
        209,
      );
      plant(
        shelves.frontRight.x,
        shelves.frontRight.y,
        shelves.frontRight.z,
        0.98,
        "palm",
        2,
        2.4,
        210,
      );

      // Flaming Temple Braziers + Carved Sandstone Desert Ruins
      addLantern(out, -7.35, hPylon, 0.85, p, "brazier", 1.1);
      addLantern(
        out,
        shelves.botLeft.x - 0.4,
        shelves.botLeft.y,
        shelves.botLeft.z - 0.15,
        p,
        "brazier",
        1.05,
      );
      addLantern(
        out,
        shelves.farBotLeft.x,
        shelves.farBotLeft.y,
        shelves.farBotLeft.z,
        p,
        "brazier",
        1.0,
      );
      addStoneWall(
        out,
        -6.35,
        hDuneL,
        -4.05,
        1.5,
        Math.PI / 2 - 0.12,
        p,
        false,
      );
      addStoneWall(out, -3.15, hDuneR, -6.45, 1.65, 0.08, p, false);
      addSculptedBoulders(
        out,
        shelves.frontLeft.x,
        shelves.frontLeft.y,
        shelves.frontLeft.z,
        1.02,
        p,
        0.9,
        301,
      );
      break;
    }
  }

  // Layer dense companion trees, flowering shrubs, benches, signposts, planters & biome canopies
  addLushPerimeterDressing(
    out,
    p,
    countryMap,
    hills,
    shelves,
    plant,
    track,
    seedVal,
  );

  return {
    deck,
    cliffs,
    rocks: bake(out.rocks),
    terrain: bake(out.terrain),
    props: bake(out.props),
    water: bake(out.water),
    glow: bake(out.glow),
    propPositions,
  };
}

/** Builds one smooth organic floating satellite islet matching the map's tree species. */
function buildSatelliteIslet(
  radius: number,
  depth: number,
  seedVal: number,
  p: SurroundPalette,
  countryMap: CountryMapId,
  variant: "tree" | "accent" | "lantern",
): {
  smooth: THREE.BufferGeometry;
  rocks: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
} {
  const rand = seeded(seedVal);
  const out: DioramaCollector = {
    terrain: [],
    rocks: [],
    props: [],
    water: [],
    glow: [],
  };

  const capGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(radius, radius * 0.92, seedVal, 8),
    {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.065,
      bevelSegments: 2,
      curveSegments: 5,
    },
  );
  capGeo.rotateX(Math.PI / 2);
  out.terrain.push({
    geometry: capGeo,
    color: p.grassTop,
    position: [0, -0.05, 0],
  });

  const wallGeo = new THREE.ExtrudeGeometry(
    organicLobeShape(radius * 0.88, radius * 0.82, seedVal, 8),
    { depth: depth * 0.36, bevelEnabled: false, curveSegments: 4 },
  );
  wallGeo.rotateX(Math.PI / 2);
  out.rocks.push(
    { geometry: wallGeo, color: p.soil, position: [0, -0.22, 0] },
    {
      geometry: new THREE.ConeGeometry(radius * 0.72, depth * 0.74, 7).rotateX(
        Math.PI,
      ),
      color: p.rockDeep,
      position: [0, -0.22 - depth * 0.36 - depth * 0.34, 0],
      rotation: [0, rand() * Math.PI, 0],
    },
  );
  addCliffVine(out, radius * 0.76, -0.1, radius * 0.24, depth * 0.48, p);

  const ramp = p.treeRamps[seedVal % p.treeRamps.length];
  const shrubRamp: readonly [string, string, string] =
    countryMap === "eg"
      ? p.treeRamps[0]
      : [p.grassLight, p.grassTop, p.grassRim];
  const flowerCol = p.flowerColors[seedVal % p.flowerColors.length];
  if (variant === "tree") {
    addSculptedTree(
      out,
      0.16,
      0,
      0.06,
      0.95,
      p.primarySpecies,
      ramp,
      p.trunk,
      rand() * Math.PI,
      seedVal,
    );
    addSculptedTree(
      out,
      -0.34,
      0,
      -0.24,
      0.66,
      p.secondarySpecies,
      p.treeRamps[(seedVal + 1) % p.treeRamps.length],
      p.trunk,
      rand() * Math.PI,
      seedVal + 3,
    );
    addShrubCluster(
      out,
      0.24,
      0,
      -0.34,
      0.78,
      shrubRamp,
      flowerCol,
      seedVal + 7,
    );
    addSculptedBoulders(out, -0.26, 0, 0.3, 0.68, p, 1.2, seedVal + 5);
  } else if (variant === "accent") {
    if (countryMap === "world") {
      addToadstoolPair(out, 0.14, 0, 0.08, 0.85, 0.6);
      addSculptedTree(
        out,
        -0.32,
        0,
        -0.22,
        0.72,
        p.primarySpecies,
        ramp,
        p.trunk,
        0.4,
        seedVal + 13,
      );
    } else if (countryMap === "fr") {
      addLavenderVineyard(out, 0, 0, 0, 0.4, 0.85);
      addSculptedTree(
        out,
        -0.36,
        0,
        -0.24,
        0.76,
        "cypress",
        ramp,
        p.trunk,
        0.7,
        seedVal + 13,
      );
    } else if (countryMap === "vn" || countryMap === "cn") {
      addKarstMountain(out, 0.12, 0, -0.05, 0.42, 0.95, p, seedVal + 9);
      addShrubCluster(
        out,
        -0.3,
        0,
        0.2,
        0.8,
        shrubRamp,
        flowerCol,
        seedVal + 17,
      );
    } else {
      addSculptedTree(
        out,
        0.14,
        0,
        0.06,
        0.88,
        p.secondarySpecies,
        ramp,
        p.trunk,
        0.8,
        seedVal + 11,
      );
      addShrubCluster(
        out,
        -0.28,
        0,
        -0.26,
        0.78,
        shrubRamp,
        flowerCol,
        seedVal + 17,
      );
    }
    addSculptedBoulders(out, -0.28, 0, 0.24, 0.64, p, 1.9, seedVal + 15);
  } else {
    addLantern(
      out,
      0.28,
      0,
      0.18,
      p,
      countryMap === "eg"
        ? "brazier"
        : countryMap === "jp" || countryMap === "kr"
          ? "stone"
          : "wood",
      1.0,
    );
    addSculptedTree(
      out,
      -0.22,
      0,
      -0.14,
      0.9,
      p.primarySpecies,
      ramp,
      p.trunk,
      0.9,
      seedVal + 21,
    );
    addShrubCluster(
      out,
      0.22,
      0,
      -0.28,
      0.78,
      shrubRamp,
      flowerCol,
      seedVal + 29,
    );
  }

  return {
    smooth: bake([...out.terrain, ...out.props]),
    rocks: bake(out.rocks),
    glow:
      out.glow.length > 0
        ? bake(out.glow)
        : bake([
            {
              geometry: new THREE.BoxGeometry(0.001, 0.001, 0.001),
              color: "#000000",
            },
          ]),
  };
}

function buildShardGeometry(p: SurroundPalette): THREE.BufferGeometry {
  return bake([
    { geometry: sculptRockGeometry(0.28, 0.2, 0.24, 91), color: p.soil },
    {
      geometry: new THREE.ConeGeometry(0.2, 0.36, 6).rotateX(Math.PI),
      color: p.rockDeep,
      position: [0, -0.18, 0],
    },
  ]);
}

type SatelliteSpec = {
  readonly pos: Vec3;
  readonly radius: number;
  readonly depth: number;
  readonly seed: number;
  readonly variant: "tree" | "accent" | "lantern";
  readonly phase: number;
  readonly bobAmp: number;
};

const SATELLITES: readonly SatelliteSpec[] = [
  {
    pos: [-9.9, ISLAND_TOP + 0.25, 2.8],
    radius: 1.08,
    depth: 1.48,
    seed: 101,
    variant: "tree",
    phase: 0.2,
    bobAmp: 0.075,
  },
  {
    pos: [-10.55, ISLAND_TOP - 0.32, 5.45],
    radius: 0.92,
    depth: 1.32,
    seed: 151,
    variant: "lantern",
    phase: 1.0,
    bobAmp: 0.068,
  },
  {
    pos: [-6.5, ISLAND_TOP - 0.42, 7.65],
    radius: 0.98,
    depth: 1.38,
    seed: 202,
    variant: "accent",
    phase: 1.7,
    bobAmp: 0.07,
  },
  {
    pos: [4.4, ISLAND_TOP + 0.22, -8.8],
    radius: 1.06,
    depth: 1.45,
    seed: 303,
    variant: "lantern",
    phase: 3.1,
    bobAmp: 0.075,
  },
  {
    pos: [8.95, ISLAND_TOP + 0.05, -6.45],
    radius: 0.95,
    depth: 1.36,
    seed: 353,
    variant: "tree",
    phase: 3.8,
    bobAmp: 0.07,
  },
  {
    pos: [9.35, ISLAND_TOP - 0.56, -2.1],
    radius: 0.96,
    depth: 1.35,
    seed: 404,
    variant: "accent",
    phase: 4.5,
    bobAmp: 0.068,
  },
];

const SHARDS: readonly { pos: Vec3; scale: number; phase: number }[] = [
  { pos: [7.6, ISLAND_TOP - 1.55, 2.6], scale: 1.0, phase: 0.5 },
  { pos: [2.4, ISLAND_TOP - 1.85, 7.8], scale: 0.9, phase: 1.9 },
  { pos: [-7.8, ISLAND_TOP - 1.62, 1.4], scale: 1.05, phase: 3.3 },
  { pos: [7.4, ISLAND_TOP - 1.9, -6.2], scale: 0.92, phase: 5.8 },
];

export const IslandSurround = memo(function IslandSurround({
  countryMap,
  atmosphere,
  animated = true,
  lowGraphics = false,
}: {
  countryMap: CountryMapId;
  atmosphere: AtmosphereMode;
  animated?: boolean;
  lowGraphics?: boolean;
}) {
  const palette = useMemo(() => paletteFor(countryMap), [countryMap]);
  const main = useMemo(() => buildMainSurround(countryMap), [countryMap]);
  const topTex = useMemo(
    () =>
      createIslandTopTexture(
        palette.grassLight,
        palette.grassTop,
        palette.grassShade,
        palette.surfaceMode,
      ),
    [palette],
  );
  const cliffTex = useMemo(
    () =>
      createCliffStrataTexture(
        palette.soilLight,
        palette.soil,
        palette.soilDark,
      ),
    [palette],
  );
  // All islets share three materials, so each material is one draw call.
  const satellites = useMemo(() => {
    const islets = SATELLITES.map((s) =>
      buildSatelliteIslet(
        s.radius,
        s.depth,
        s.seed + countryMap.charCodeAt(0) * 19,
        palette,
        countryMap,
        s.variant,
      ),
    );
    const layer = (name: "smooth" | "rocks" | "glow") => {
      const pieces = islets.map((islet) => islet[name]);
      const batch = rigidBatch(pieces);
      for (const piece of pieces) piece.dispose();
      batch.castShadow = batch.receiveShadow = name !== "glow";
      return batch;
    };
    return {
      smooth: layer("smooth"),
      rocks: layer("rocks"),
      glow: layer("glow"),
    };
  }, [palette, countryMap]);
  const shardGeo = useMemo(() => buildShardGeometry(palette), [palette]);

  const shardsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(
    () => () => {
      main.deck.dispose();
      main.cliffs.dispose();
      main.rocks.dispose();
      main.terrain.dispose();
      main.props.dispose();
      main.water.dispose();
      main.glow.dispose();
    },
    [main],
  );
  useEffect(() => () => topTex?.dispose(), [topTex]);
  useEffect(() => () => cliffTex?.dispose(), [cliffTex]);
  useEffect(
    () => () => {
      releaseBatch(satellites.smooth);
      releaseBatch(satellites.rocks);
      releaseBatch(satellites.glow);
    },
    [satellites],
  );
  useEffect(() => () => shardGeo.dispose(), [shardGeo]);

  // `t` null is the resting pose.
  const pose = useCallback(
    (t: number | null) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      for (let i = 0; i < SATELLITES.length; i++) {
        const spec = SATELLITES[i];
        const bob =
          t === null ? 0 : Math.sin(t * 0.8 + spec.phase) * spec.bobAmp;
        dummy.position.set(spec.pos[0], spec.pos[1] + bob, spec.pos[2]);
        dummy.updateMatrix();
        satellites.smooth.setMatrixAt(i, dummy.matrix);
        satellites.rocks.setMatrixAt(i, dummy.matrix);
        satellites.glow.setMatrixAt(i, dummy.matrix);
      }
      const shards = shardsRef.current;
      if (!shards) return;
      for (let i = 0; i < SHARDS.length; i++) {
        const sh = SHARDS[i];
        const bob = t === null ? 0 : Math.sin(t * 1.1 + sh.phase) * 0.09;
        dummy.position.set(sh.pos[0], sh.pos[1] + bob, sh.pos[2]);
        dummy.rotation.y = t === null ? 0 : sh.phase + t * 0.12;
        dummy.scale.setScalar(sh.scale);
        dummy.updateMatrix();
        shards.setMatrixAt(i, dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    },
    [dummy, satellites],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: low graphics decides whether the shards are mounted and need a first pose.
  useLayoutEffect(() => pose(null), [pose, lowGraphics]);

  useFrame(({ clock }) => {
    if (animated && !lowGraphics) pose(clock.elapsedTime);
  });

  const nightBoost =
    atmosphere === "night" ? 1.85 : atmosphere === "sunset" ? 1.15 : 0.48;

  return (
    <group name={`island-surround-${countryMap}`}>
      {/* 1. Hand-painted main grass/sand deck */}
      <mesh geometry={main.deck} castShadow receiveShadow>
        <meshStandardMaterial
          map={topTex ?? undefined}
          color={topTex ? "#ffffff" : palette.grassTop}
          roughness={0.88}
          metalness={0.01}
        />
      </mesh>
      {/* 2. Hand-painted stratified main cliff walls */}
      <mesh geometry={main.cliffs} castShadow receiveShadow>
        <meshStandardMaterial
          map={cliffTex ?? undefined}
          color={cliffTex ? "#ffffff" : palette.soil}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>
      {/* 3. Crisp angular vertex-displaced boulders, karst peaks, mesas & stonework */}
      <mesh geometry={main.rocks} castShadow receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.92}
          metalness={0.02}
          flatShading
        />
      </mesh>
      {/* 4. Smooth organic hills, rice terraces, sand dunes & lowered balconies */}
      <mesh geometry={main.terrain} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.84} metalness={0.02} />
      </mesh>
      {/* 5. Sculpted branching trees, detailed cottages/lodges/pagodas/lighthouses & bridges */}
      <mesh geometry={main.props} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.66} metalness={0.04} />
      </mesh>
      {/* 6. Shimmering turquoise waterfalls, flooded rice paddies, onsen & oasis lagoons */}
      <mesh geometry={main.water} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.1}
          metalness={0.22}
          transparent
          opacity={0.88}
        />
      </mesh>
      {/* 7. Warm glowing windows, campfire embers, lighthouse lantern & temple braziers */}
      <mesh geometry={main.glow}>
        <meshStandardMaterial
          vertexColors
          emissive={palette.lanternGlow}
          emissiveIntensity={nightBoost}
          roughness={0.22}
          toneMapped={atmosphere === "day"}
        />
      </mesh>

      {/* Six lush organic floating satellite islets, one batch per material */}
      <primitive object={satellites.smooth} dispose={null}>
        <meshStandardMaterial vertexColors roughness={0.72} metalness={0.03} />
      </primitive>
      <primitive object={satellites.rocks} dispose={null}>
        <meshStandardMaterial
          vertexColors
          roughness={0.92}
          metalness={0.02}
          flatShading
        />
      </primitive>
      <primitive object={satellites.glow} dispose={null}>
        <meshStandardMaterial
          vertexColors
          emissive={palette.lanternGlow}
          emissiveIntensity={nightBoost}
          roughness={0.24}
          toneMapped={atmosphere === "day"}
        />
      </primitive>

      {/* Suspended cliff rock shards */}
      {!lowGraphics && (
        <instancedMesh
          ref={shardsRef}
          args={[undefined, undefined, SHARDS.length]}
          geometry={shardGeo}
          frustumCulled={false}
        >
          <meshStandardMaterial
            vertexColors
            roughness={0.92}
            metalness={0.02}
            flatShading
          />
        </instancedMesh>
      )}
    </group>
  );
});
