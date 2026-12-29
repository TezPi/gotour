import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "./board-layout.js";

/**
 * High-craft botanical, geological, and architectural 3D geometry builders for
 * the 10 distinct floating-island dioramas.
 *
 * Designed to match the sculpted miniature fidelity of the board houses:
 * - Organic branching trees in 7 distinct realistic species (no traffic cones
 *   or mismatched bi-color stacks).
 * - Vertex-displaced angular sculpted rocks rendered with crisp stone shading
 *   and nestled grass/moss collars (no smooth clay eggs).
 * - Detailed multi-part architecture with foundations, roof eaves, framed
 *   windows, timber bracing, stone stairs, railings, waterwheels and bridges.
 */

export type Part = {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
};

export type TreeSpecies =
  | "spruce"
  | "maple"
  | "oak"
  | "sakura"
  | "cypress"
  | "palm"
  | "willow";

export type DioramaCollector = {
  terrain: Part[];
  rocks: Part[];
  props: Part[];
  water: Part[];
  glow: Part[];
};

export type PropPalette = {
  grassTop: string;
  grassHill: string;
  grassRim: string;
  grassLow: string;
  soil: string;
  soilDark: string;
  rockMid: string;
  rockDeep: string;
  rockAccent: string;
  wood: string;
  woodDark: string;
  stone: string;
  stoneLight: string;
  water: string;
  foam: string;
  vine: string;
  lanternGlow: string;
  trunk: string;
  flowerColors: readonly string[];
  accentColors: readonly [string, string];
};

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/** Welding is slow and a map has hundreds of puffs, so each ball is welded once. */
const UNIT_BALLS = new Map<number, THREE.BufferGeometry>();

/** Shared vertices, so normals computed after displacement come out smooth:
    molded plastic instead of cut facets. */
function roundIcosahedron(radius: number, detail: number) {
  let unit = UNIT_BALLS.get(detail);
  if (!unit) {
    const geo = new THREE.IcosahedronGeometry(1, detail);
    geo.deleteAttribute("normal");
    geo.deleteAttribute("uv");
    unit = mergeVertices(geo);
    UNIT_BALLS.set(detail, unit);
  }
  return unit.clone().scale(radius, radius, radius);
}

/**
 * Creates a vertex-displaced angular sculpted boulder with a grounded flat base
 * and natural faceted stone planes (replaces smooth clay-egg spheres!).
 */
export function sculptRockGeometry(
  rx: number,
  ry: number,
  rz: number,
  seedVal: number,
): THREE.BufferGeometry {
  const geo = roundIcosahedron(1, 2);
  const pos = geo.getAttribute("position");
  const p1 = (seedVal % 97) * 0.13;
  const p2 = (seedVal % 53) * 0.21;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Deterministic 3D harmonic + stepped strata displacement
    const ridge =
      0.86 +
      0.16 * Math.sin(x * 3.1 + p1) * Math.cos(z * 2.9 + p2) +
      0.11 * Math.cos(y * 4.2 + x * 2.1 - p1);
    x *= rx * ridge;
    y *= ry * ridge;
    z *= rz * ridge;
    // Flatten underside cleanly so every boulder seats firmly into the ground
    if (y < -ry * 0.28) y = -ry * 0.28 + (y + ry * 0.28) * 0.2;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a softly rippled organic foliage puff (smooth vertex normals on
 * detail-1 icosahedron keep dense 25-tree forests lush AND 60fps fast).
 */
function leafyPuffGeometry(r: number, seedVal: number): THREE.BufferGeometry {
  const geo = roundIcosahedron(r, 1);
  const pos = geo.getAttribute("position");
  const phase = (seedVal % 89) * 0.17;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      1 +
      0.095 *
        Math.sin((x * 7.5) / r + phase) *
        Math.cos((z * 7.2) / r - phase) +
      0.065 * Math.sin((y * 8.1) / r + phase * 1.4);
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates one scalloped drooping evergreen spruce bough skirt (star-fluted
 * organic branches instead of smooth geometric traffic cones!).
 */
function spruceBoughGeometry(
  radius: number,
  height: number,
  lobes: number,
  seedVal: number,
): THREE.BufferGeometry {
  const radialSegs = lobes * 3;
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 3, false);
  const pos = geo.getAttribute("position");
  const phase = (seedVal % 71) * 0.19;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const a = Math.atan2(z, x);
      const t = Math.max(0, Math.min(1, (height / 2 - y) / height));
      // Scalloped bough lobes widening near skirt bottom + slight downward branch droop
      const flute = 1 + 0.18 * t * Math.sin(a * lobes + phase);
      const droop =
        -0.075 * height * t * t * (0.5 + 0.5 * Math.sin(a * lobes + phase));
      x *= flute;
      z *= flute;
      y += droop;
      pos.setXYZ(i, x, y, z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Adds an organic flared trunk with 4 surface root buttresses & optional branches. */
function addBranchingTrunk(
  props: Part[],
  x: number,
  baseY: number,
  z: number,
  height: number,
  radius: number,
  trunkColor: string,
  yaw: number,
  branches: number,
) {
  const leanX = Math.cos(yaw) * height * 0.06;
  const leanZ = Math.sin(yaw) * height * 0.06;
  // Flared root base + main tapered bark trunk
  props.push(
    {
      geometry: new THREE.CylinderGeometry(
        radius * 0.72,
        radius * 1.18,
        height * 0.55,
        8,
      ),
      color: trunkColor,
      position: [x + leanX * 0.25, baseY + height * 0.27, z + leanZ * 0.25],
      rotation: [leanZ * 0.55, yaw, -leanX * 0.55],
    },
    {
      geometry: new THREE.CylinderGeometry(
        radius * 0.48,
        radius * 0.75,
        height * 0.52,
        8,
      ),
      color: trunkColor,
      position: [x + leanX * 0.72, baseY + height * 0.72, z + leanZ * 0.72],
      rotation: [leanZ * 0.8, yaw, -leanX * 0.8],
    },
  );
  // 4 surface root spurs anchoring trunk visibly into the turf
  for (let i = 0; i < 4; i++) {
    const a = yaw + (i / 4) * Math.PI * 2 + 0.3;
    props.push({
      geometry: new THREE.CylinderGeometry(
        radius * 0.22,
        radius * 0.44,
        radius * 2.1,
        6,
      ),
      color: trunkColor,
      position: [
        x + Math.cos(a) * radius * 0.9,
        baseY + radius * 0.35,
        z + Math.sin(a) * radius * 0.9,
      ],
      rotation: [Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95],
    });
  }
  // Angled wooden limbs splitting upward into the foliage crown
  for (let b = 0; b < branches; b++) {
    const a = yaw + (b / branches) * Math.PI * 2 + 0.55;
    const len = height * 0.48;
    props.push({
      geometry: new THREE.CylinderGeometry(
        radius * 0.22,
        radius * 0.42,
        len,
        6,
      ),
      color: trunkColor,
      position: [
        x + leanX * 0.85 + Math.cos(a) * len * 0.36,
        baseY + height * 0.84 + len * 0.24,
        z + leanZ * 0.85 + Math.sin(a) * len * 0.36,
      ],
      rotation: [Math.sin(a) * 0.68, 0, -Math.cos(a) * 0.68],
    });
  }
}

/**
 * Adds a high-craft botanical tree in one of 7 cohesive species with a natural
 * sunlit-to-shaded ramp (`[sunlitTop, midBody, shadedBase]`) per individual tree.
 */
export function addSculptedTree(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  species: TreeSpecies,
  canopyRamp: readonly [string, string, string],
  trunkColor: string,
  yaw: number,
  seedVal: number,
) {
  const [lightCol, midCol, darkCol] = canopyRamp;
  const rand = seeded(seedVal);

  if (species === "spruce") {
    // Realistic 5-tier ruffled evergreen spruce/fir (zero smooth traffic cones!)
    const trunkH = 0.34 * scale;
    addBranchingTrunk(
      out.props,
      x,
      baseY,
      z,
      trunkH,
      0.068 * scale,
      trunkColor,
      yaw,
      0,
    );
    const tiers = [
      { y: 0.34, r: 0.4, h: 0.34, col: darkCol, lobes: 7 },
      { y: 0.56, r: 0.34, h: 0.32, col: darkCol, lobes: 7 },
      { y: 0.77, r: 0.28, h: 0.3, col: midCol, lobes: 6 },
      { y: 0.96, r: 0.21, h: 0.28, col: midCol, lobes: 6 },
      { y: 1.13, r: 0.14, h: 0.25, col: lightCol, lobes: 5 },
    ];
    tiers.forEach((t, idx) => {
      out.props.push({
        geometry: spruceBoughGeometry(
          t.r * scale,
          t.h * scale,
          t.lobes,
          seedVal + idx * 17,
        ),
        color: t.col,
        position: [x, baseY + t.y * scale, z],
        rotation: [0, yaw + idx * 0.55, 0],
      });
    });
    return;
  }

  if (species === "cypress") {
    // Tapered Mediterranean cypress with fluted organic vertical foliage tufts
    addBranchingTrunk(
      out.props,
      x,
      baseY,
      z,
      0.26 * scale,
      0.055 * scale,
      trunkColor,
      yaw,
      0,
    );
    const tufts = [
      { y: 0.42, r: 0.19, sy: 1.55, col: darkCol },
      { y: 0.66, r: 0.18, sy: 1.65, col: midCol },
      { y: 0.9, r: 0.15, sy: 1.6, col: midCol },
      { y: 1.12, r: 0.11, sy: 1.5, col: lightCol },
      { y: 1.3, r: 0.07, sy: 1.45, col: lightCol },
    ];
    tufts.forEach((t, i) => {
      out.props.push({
        geometry: leafyPuffGeometry(t.r * scale, seedVal + i * 19),
        color: t.col,
        position: [
          x + Math.sin(i * 1.1 + yaw) * 0.018 * scale,
          baseY + t.y * scale,
          z + Math.cos(i * 1.1 + yaw) * 0.018 * scale,
        ],
        scale: [0.92, t.sy, 0.92],
      });
    });
    return;
  }

  if (species === "palm") {
    // Ringed 6-segment curving desert/tropical palm + coconuts + 9 arched V-blade fronds
    const segs = 6;
    let cy = baseY;
    const dx = Math.cos(yaw) * 0.052 * scale;
    const dz = Math.sin(yaw) * 0.052 * scale;
    for (let i = 0; i < segs; i++) {
      const sh = 0.175 * scale;
      const rBot = (0.085 - i * 0.0085) * scale;
      const rTop = (0.072 - i * 0.0075) * scale;
      out.props.push({
        geometry: new THREE.CylinderGeometry(rTop, rBot, sh, 8),
        color: i % 2 === 0 ? trunkColor : "#96663d",
        position: [x + dx * i, cy + sh / 2, z + dz * i],
        rotation: [dz * 1.7, 0, -dx * 1.7],
      });
      cy += sh * 0.92;
    }
    const crownX = x + dx * (segs - 0.6);
    const crownZ = z + dz * (segs - 0.6);
    // 3 coconuts nestled directly beneath the fronds
    for (let c = 0; c < 3; c++) {
      const ca = yaw + (c / 3) * Math.PI * 2;
      out.props.push({
        geometry: new THREE.SphereGeometry(0.048 * scale, 7, 6),
        color: "#5e3a1f",
        position: [
          crownX + Math.cos(ca) * 0.065 * scale,
          cy - 0.03 * scale,
          crownZ + Math.sin(ca) * 0.065 * scale,
        ],
      });
    }
    // 9 gracefully arched tapered palm fronds
    for (let i = 0; i < 9; i++) {
      const a = yaw + (i / 9) * Math.PI * 2 + (i % 2) * 0.14;
      const rise = i % 2 === 0 ? 0.32 : 0.12;
      const col1 = i % 2 === 0 ? lightCol : midCol;
      const col2 = i % 2 === 0 ? midCol : darkCol;
      out.props.push(
        {
          geometry: new THREE.ConeGeometry(0.085 * scale, 0.34 * scale, 5),
          color: col1,
          position: [
            crownX + Math.cos(a) * 0.16 * scale,
            cy + 0.06 * scale,
            crownZ + Math.sin(a) * 0.16 * scale,
          ],
          rotation: [0, -a, -Math.PI / 2 + rise],
          scale: [0.35, 1, 1.35],
        },
        {
          geometry: new THREE.ConeGeometry(0.072 * scale, 0.32 * scale, 5),
          color: col2,
          position: [
            crownX + Math.cos(a) * 0.38 * scale,
            cy - 0.04 * scale,
            crownZ + Math.sin(a) * 0.38 * scale,
          ],
          rotation: [0, -a, -Math.PI / 2 - 0.58],
          scale: [0.3, 1, 1.15],
        },
      );
    }
    return;
  }

  if (species === "willow") {
    // Graceful weeping willow with branching trunk & cascading leafy curtains
    const trunkH = 0.44 * scale;
    addBranchingTrunk(
      out.props,
      x,
      baseY,
      z,
      trunkH,
      0.075 * scale,
      trunkColor,
      yaw,
      3,
    );
    out.props.push(
      {
        geometry: leafyPuffGeometry(0.32 * scale, seedVal + 1),
        color: midCol,
        position: [x, baseY + trunkH + 0.24 * scale, z],
        scale: [1.3, 0.78, 1.3],
      },
      {
        geometry: leafyPuffGeometry(0.24 * scale, seedVal + 2),
        color: lightCol,
        position: [
          x - 0.08 * scale,
          baseY + trunkH + 0.38 * scale,
          z - 0.06 * scale,
        ],
        scale: [1.2, 0.72, 1.2],
      },
    );
    // 10 drooping willow frond curtains
    for (let i = 0; i < 10; i++) {
      const a = yaw + (i / 10) * Math.PI * 2;
      const dist = (0.28 + (i % 2) * 0.1) * scale;
      const len = (0.44 + (i % 3) * 0.12) * scale;
      out.props.push({
        geometry: new THREE.ConeGeometry(0.075 * scale, len, 6).rotateX(
          Math.PI,
        ),
        color: i % 2 === 0 ? midCol : darkCol,
        position: [
          x + Math.cos(a) * dist,
          baseY + trunkH + 0.12 * scale - len * 0.36,
          z + Math.sin(a) * dist,
        ],
        rotation: [Math.sin(a) * 0.18, a, -Math.cos(a) * 0.18],
      });
    }
    return;
  }

  // Deciduous broadleaf oak, autumn maple, or cherry blossom sakura:
  // Visible gnarled branching trunk + 9 organic rippled leaf puffs + ground leaf/petal scatter!
  const trunkH = 0.42 * scale;
  addBranchingTrunk(
    out.props,
    x,
    baseY,
    z,
    trunkH,
    0.078 * scale,
    trunkColor,
    yaw,
    3,
  );
  const baseR = (species === "sakura" ? 0.24 : 0.22) * scale;
  const puffs: readonly [number, number, number, number, string][] = [
    // Lower shaded canopy clusters
    [0, 0.06, 0, 1.12, darkCol],
    [0.24, 0.04, 0.14, 0.92, darkCol],
    [-0.22, 0.05, 0.18, 0.88, darkCol],
    // Lush mid-level clusters
    [-0.25, 0.19, -0.14, 1.0, midCol],
    [0.22, 0.21, -0.18, 0.96, midCol],
    [0.05, 0.18, 0.25, 0.9, midCol],
    [0, 0.24, -0.02, 1.05, midCol],
    // Sunlit crown highlights (upper-left toward sun)
    [-0.14, 0.36, -0.1, 0.86, lightCol],
    [0.12, 0.34, 0.04, 0.74, lightCol],
  ];
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  puffs.forEach(([px, py, pz, sr, col], idx) => {
    out.props.push({
      geometry: leafyPuffGeometry(baseR * sr, seedVal + idx * 13),
      color: col,
      position: [
        x + (px * cos + pz * sin) * scale,
        baseY + trunkH + py * scale,
        z + (-px * sin + pz * cos) * scale,
      ],
      scale: [1.14, 0.88, 1.14],
    });
  });

  // Fallen blossoms or autumn leaves gently scattered around the roots
  if (species === "sakura" || species === "maple") {
    for (let k = 0; k < 6; k++) {
      const a = rand() * Math.PI * 2;
      const dist = (0.18 + rand() * 0.34) * scale;
      out.props.push({
        geometry: new THREE.CylinderGeometry(
          0.036 * scale,
          0.036 * scale,
          0.012,
          5,
        ),
        color: k % 2 === 0 ? lightCol : midCol,
        position: [
          x + Math.cos(a) * dist,
          baseY + 0.012,
          z + Math.sin(a) * dist,
        ],
      });
    }
  }
}

/**
 * Adds a sculpted angular rocky crag cluster (displaced stone mesh + nestled
 * rubble chips + soft mossy grass cushions - NEVER smooth plastic clay eggs!).
 */
export function addSculptedBoulders(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  p: PropPalette,
  yaw: number,
  seedVal: number,
) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // Main angular chiseled boulder + secondary flanking rock + small rubble stone
  out.rocks.push(
    {
      geometry: sculptRockGeometry(
        0.36 * scale,
        0.28 * scale,
        0.3 * scale,
        seedVal,
      ),
      color: p.stone,
      position: [x, baseY + 0.14 * scale, z],
      rotation: [0, yaw, 0],
    },
    {
      geometry: sculptRockGeometry(
        0.24 * scale,
        0.18 * scale,
        0.22 * scale,
        seedVal + 7,
      ),
      color: p.stoneLight,
      position: [
        x + cos * 0.32 * scale,
        baseY + 0.09 * scale,
        z + sin * 0.32 * scale,
      ],
      rotation: [0, yaw + 1.2, 0],
    },
    {
      geometry: sculptRockGeometry(
        0.14 * scale,
        0.11 * scale,
        0.13 * scale,
        seedVal + 19,
      ),
      color: p.rockAccent,
      position: [
        x - sin * 0.26 * scale,
        baseY + 0.05 * scale,
        z + cos * 0.26 * scale,
      ],
      rotation: [0, yaw + 2.3, 0],
    },
  );
  // Lush moss & fern shrubs tucked tightly around the stone base
  out.props.push(
    {
      geometry: leafyPuffGeometry(0.17 * scale, seedVal + 31),
      color: p.grassHill,
      position: [
        x - cos * 0.26 * scale,
        baseY + 0.1 * scale,
        z - sin * 0.26 * scale,
      ],
      scale: [1.25, 0.72, 1.1],
    },
    {
      geometry: leafyPuffGeometry(0.11 * scale, seedVal + 43),
      color: p.grassRim,
      position: [
        x - cos * 0.14 * scale,
        baseY + 0.16 * scale,
        z - sin * 0.14 * scale,
      ],
      scale: [1.1, 0.7, 1.1],
    },
  );
}

/** Detailed split-rail timber fence with weathered posts, stones & grass tufts. */
export function addRusticFence(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  length: number,
  yaw: number,
  p: PropPalette,
) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const posts = Math.max(3, Math.round(length / 0.48) + 1);
  for (let i = 0; i < posts; i++) {
    const t = -length / 2 + (i / (posts - 1)) * length;
    const px = x + cos * t;
    const pz = z - sin * t;
    out.props.push({
      geometry: new THREE.BoxGeometry(0.072, 0.4, 0.072),
      color: i % 2 === 0 ? p.wood : p.woodDark,
      position: [px, baseY + 0.19, pz],
      rotation: [0, yaw, (i % 2 === 0 ? 1 : -1) * 0.04],
    });
    if (i === 0 || i === posts - 1) {
      out.rocks.push({
        geometry: sculptRockGeometry(0.1, 0.07, 0.09, i * 19 + 5),
        color: p.stone,
        position: [px + sin * 0.08, baseY + 0.03, pz + cos * 0.08],
      });
    }
  }
  for (const [ry, tilt] of [
    [0.14, 0.015],
    [0.3, -0.012],
  ] as const) {
    out.props.push({
      geometry: new THREE.BoxGeometry(length + 0.1, 0.052, 0.038),
      color: p.wood,
      position: [x, baseY + ry, z],
      rotation: [0, yaw, tilt],
    });
  }
}

/** Dry-stone highland / fortress wall segment with crenelated stone blocks. */
export function addStoneWall(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  length: number,
  yaw: number,
  p: PropPalette,
  crenelated = false,
) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(length, 0.34, 0.22),
      color: p.stone,
      position: [x, baseY + 0.17, z],
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(length + 0.06, 0.07, 0.26),
      color: p.stoneLight,
      position: [x, baseY + 0.36, z],
      rotation: [0, yaw, 0],
    },
  );
  if (crenelated) {
    const count = Math.max(3, Math.round(length / 0.42));
    for (let i = 0; i < count; i++) {
      const t = -length / 2 + 0.18 + (i / (count - 1)) * (length - 0.36);
      out.rocks.push({
        geometry: new THREE.BoxGeometry(0.19, 0.14, 0.24),
        color: i % 2 === 0 ? p.stoneLight : p.stone,
        position: [x + cos * t, baseY + 0.45, z - sin * t],
        rotation: [0, yaw, 0],
      });
    }
  }
}

/** Storybook smooth-dome coral-red spotted toadstool pair (large + baby). */
export function addToadstoolPair(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  yaw: number,
) {
  const buildOne = (ox: number, oz: number, s: number, rot: number) => {
    const stemH = 0.4 * s;
    const capR = 0.38 * s;
    out.props.push(
      {
        geometry: new THREE.CylinderGeometry(0.068 * s, 0.13 * s, stemH, 10),
        color: "#f7ecd4",
        position: [ox, baseY + stemH / 2, oz],
        rotation: [0.06, rot, -0.05],
      },
      {
        geometry: new THREE.CylinderGeometry(
          capR * 0.94,
          capR * 0.42,
          0.065 * s,
          14,
        ),
        color: "#ebd9b7",
        position: [ox, baseY + stemH - 0.01 * s, oz],
        rotation: [0.06, rot, -0.05],
      },
      {
        geometry: new THREE.SphereGeometry(
          capR,
          14,
          10,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.56,
        ),
        color: "#e64438",
        position: [ox, baseY + stemH - 0.02 * s, oz],
        rotation: [0.06, rot, -0.05],
        scale: [1.05, 0.82, 1.05],
      },
      ...[
        [0, 0.29, 0, 0.078],
        [0.22, 0.18, 0.13, 0.064],
        [-0.21, 0.19, 0.15, 0.06],
        [0.13, 0.2, -0.21, 0.058],
        [-0.22, 0.16, -0.14, 0.055],
      ].map(([dx, dy, dz, sr]) => {
        const c = Math.cos(rot);
        const sn = Math.sin(rot);
        return {
          geometry: new THREE.SphereGeometry(sr * s, 8, 6),
          color: "#fff8e8",
          position: [
            ox + (dx * c + dz * sn) * s,
            baseY + stemH + (dy - 0.03) * s,
            oz + (-dx * sn + dz * c) * s,
          ] as Vec3,
          scale: [1.05, 0.62, 1.05] as Vec3,
        };
      }),
    );
  };
  buildOne(x, z, scale, yaw);
  buildOne(
    x + Math.cos(yaw) * 0.38 * scale,
    z + Math.sin(yaw) * 0.38 * scale,
    scale * 0.52,
    yaw + 1.4,
  );
}

/** Warm garden post lantern or stone Tōrō lantern. */
export function addLantern(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  p: PropPalette,
  style: "wood" | "stone" | "brazier" = "wood",
  scale = 1,
) {
  if (style === "stone") {
    out.rocks.push(
      {
        geometry: new THREE.CylinderGeometry(
          0.11 * scale,
          0.16 * scale,
          0.1 * scale,
          6,
        ),
        color: p.stone,
        position: [x, baseY + 0.05 * scale, z],
      },
      {
        geometry: new THREE.CylinderGeometry(
          0.06 * scale,
          0.075 * scale,
          0.32 * scale,
          6,
        ),
        color: p.stoneLight,
        position: [x, baseY + 0.25 * scale, z],
      },
      {
        geometry: new THREE.ConeGeometry(0.24 * scale, 0.15 * scale, 6),
        color: p.stone,
        position: [x, baseY + 0.56 * scale, z],
      },
    );
    out.glow.push({
      geometry: new THREE.BoxGeometry(0.12 * scale, 0.14 * scale, 0.12 * scale),
      color: p.lanternGlow,
      position: [x, baseY + 0.44 * scale, z],
    });
    return;
  }
  if (style === "brazier") {
    out.rocks.push(
      {
        geometry: new THREE.CylinderGeometry(
          0.12 * scale,
          0.18 * scale,
          0.26 * scale,
          6,
        ),
        color: p.stone,
        position: [x, baseY + 0.13 * scale, z],
      },
      {
        geometry: new THREE.CylinderGeometry(
          0.2 * scale,
          0.12 * scale,
          0.12 * scale,
          8,
        ),
        color: "#6b472c",
        position: [x, baseY + 0.3 * scale, z],
      },
    );
    out.glow.push({
      geometry: new THREE.ConeGeometry(0.12 * scale, 0.22 * scale, 7),
      color: "#ff9e36",
      position: [x, baseY + 0.44 * scale, z],
    });
    return;
  }
  out.props.push(
    {
      geometry: new THREE.CylinderGeometry(
        0.055 * scale,
        0.085 * scale,
        0.06 * scale,
        8,
      ),
      color: p.stone,
      position: [x, baseY + 0.03 * scale, z],
    },
    {
      geometry: new THREE.CylinderGeometry(
        0.025 * scale,
        0.034 * scale,
        0.38 * scale,
        8,
      ),
      color: p.woodDark,
      position: [x, baseY + 0.24 * scale, z],
    },
    {
      geometry: new THREE.ConeGeometry(0.13 * scale, 0.095 * scale, 8),
      color: p.accentColors[0],
      position: [x, baseY + 0.54 * scale, z],
    },
  );
  out.glow.push({
    geometry: new THREE.SphereGeometry(0.062 * scale, 8, 6),
    color: p.lanternGlow,
    position: [x, baseY + 0.44 * scale, z],
  });
}

/** True smooth beveled semicircular extruded stone arch geometry. */
export function buildExtrudedArch(
  outerR: number,
  innerR: number,
  legH: number,
  depth: number,
) {
  const shape = new THREE.Shape();
  shape.moveTo(-outerR, 0);
  shape.lineTo(-outerR, legH);
  shape.absarc(0, legH, outerR, Math.PI, 0, true);
  shape.lineTo(outerR, 0);
  shape.lineTo(innerR, 0);
  shape.lineTo(innerR, legH);
  shape.absarc(0, legH, innerR, 0, Math.PI, false);
  shape.lineTo(-innerR, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function localPlacer(ax: number, baseY: number, az: number, yaw: number) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return (lx: number, ly: number, lz: number): Vec3 => [
    ax + lx * cos + lz * sin,
    baseY + ly,
    az - lx * sin + lz * cos,
  ];
}

// ── 10 DETAILED BESPOKE ARCHITECTURAL LANDMARKS ─────────────────────────────

/** WORLD: Carved Stone Fairy Arch + Ivy + Hanging Lantern. */
export function addStoneFairyArch(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(1.82, 0.1, 0.72),
      color: p.stone,
      position: at(0, 0.05, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: buildExtrudedArch(0.76, 0.44, 0.82, 0.32),
      color: p.stoneLight,
      position: at(0, 0.09, 0),
      rotation: [0, yaw, 0],
    },
    ...[-0.6, 0.6].map((sx) => ({
      geometry: new THREE.BoxGeometry(0.4, 0.24, 0.42),
      color: p.stone,
      position: at(sx, 0.2, 0),
      rotation: [0, yaw, 0] as Vec3,
    })),
    {
      geometry: new THREE.BoxGeometry(0.24, 0.36, 0.38),
      color: p.stone,
      position: at(0, 1.5, 0),
      rotation: [0, yaw, 0],
    },
  );
  // Creeping ivy vines on arch shoulder
  out.props.push(
    {
      geometry: leafyPuffGeometry(0.16, 11),
      color: "#43a63b",
      position: at(-0.62, 1.15, 0.16),
      scale: [1.1, 0.85, 0.9],
    },
    {
      geometry: leafyPuffGeometry(0.12, 19),
      color: "#7ad44c",
      position: at(-0.46, 1.34, 0.14),
    },
  );
  out.glow.push({
    geometry: new THREE.SphereGeometry(0.085, 10, 8),
    color: p.lanternGlow,
    position: at(0, 1.16, 0),
  });
}

/** WORLD: Detailed Storybook Timber Waterwheel Mill Cottage. */
export function addWaterwheelMill(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  // Stone masonry base + timber cottage walls + half-timber framing
  out.rocks.push({
    geometry: new THREE.BoxGeometry(0.96, 0.28, 0.78),
    color: p.stone,
    position: at(0, 0.14, 0),
    rotation: [0, yaw, 0],
  });
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(0.86, 0.56, 0.7),
      color: "#f5ebd6",
      position: at(0, 0.54, 0),
      rotation: [0, yaw, 0],
    },
    // Dark wooden corner beams
    ...[
      [-0.43, -0.35],
      [0.43, -0.35],
      [-0.43, 0.35],
      [0.43, 0.35],
    ].map(([bx, bz]) => ({
      geometry: new THREE.BoxGeometry(0.065, 0.58, 0.065),
      color: p.woodDark,
      position: at(bx, 0.54, bz),
      rotation: [0, yaw, 0] as Vec3,
    })),
    // Steep overhanging coral-terracotta shingled roof + ridge cap
    {
      geometry: new THREE.ConeGeometry(0.76, 0.52, 4).rotateY(Math.PI / 4),
      color: "#d94e38",
      position: at(0, 1.06, 0),
      rotation: [0, yaw, 0],
      scale: [1.14, 1, 0.94],
    },
    // Stone chimney on roof flank
    {
      geometry: new THREE.BoxGeometry(0.16, 0.44, 0.16),
      color: p.stoneLight,
      position: at(-0.28, 1.14, -0.16),
      rotation: [0, yaw, 0],
    },
    // Arched oak front door
    {
      geometry: new THREE.BoxGeometry(0.2, 0.34, 0.05),
      color: p.woodDark,
      position: at(0, 0.38, 0.36),
      rotation: [0, yaw, 0],
    },
    // Multi-spoked wooden waterwheel mounted on the right side!
    {
      geometry: new THREE.TorusGeometry(0.32, 0.045, 7, 16),
      color: p.wood,
      position: at(0.5, 0.36, 0),
      rotation: [0, yaw + Math.PI / 2, 0],
    },
    ...[0, 1, 2, 3].map((k) => ({
      geometry: new THREE.BoxGeometry(0.64, 0.04, 0.06),
      color: p.woodDark,
      position: at(0.5, 0.36, 0),
      rotation: [(k * Math.PI) / 4, yaw + Math.PI / 2, 0] as Vec3,
    })),
  );
  // Warm glowing cottage windows
  out.glow.push(
    {
      geometry: new THREE.BoxGeometry(0.18, 0.18, 0.05),
      color: "#ffd972",
      position: at(-0.24, 0.58, 0.36),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.18, 0.18, 0.05),
      color: "#ffd972",
      position: at(0.24, 0.58, 0.36),
      rotation: [0, yaw, 0],
    },
  );
}

/** US: Detailed National Park Timber Lodge & Stone Fireplace Chimney (replaces crude sticks!). */
export function addNationalParkLodge(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  // Cobblestone foundation terrace + front steps
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(1.18, 0.24, 0.96),
      color: p.stone,
      position: at(0, 0.12, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.44, 0.12, 0.24),
      color: p.stoneLight,
      position: at(0, 0.06, 0.56),
      rotation: [0, yaw, 0],
    },
    // Tall tapered exterior stone fireplace chimney
    {
      geometry: new THREE.BoxGeometry(0.26, 1.05, 0.24),
      color: p.stone,
      position: at(-0.56, 0.64, -0.05),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.3, 0.08, 0.28),
      color: p.stoneLight,
      position: at(-0.56, 1.18, -0.05),
      rotation: [0, yaw, 0],
    },
  );
  // Log cabin main body + front veranda porch + timber roof overhang + cross braces
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(0.92, 0.54, 0.64),
      color: "#8f542d",
      position: at(0, 0.5, -0.08),
      rotation: [0, yaw, 0],
    },
    // Horizontal log-trim moldings
    ...[0.32, 0.46, 0.6, 0.72].map((ly) => ({
      geometry: new THREE.BoxGeometry(0.98, 0.035, 0.68),
      color: "#6e3d1e",
      position: at(0, ly, -0.08),
      rotation: [0, yaw, 0] as Vec3,
    })),
    // Front veranda porch posts & timber railings
    ...[-0.44, -0.18, 0.18, 0.44].map((px) => ({
      geometry: new THREE.CylinderGeometry(0.032, 0.038, 0.5, 7),
      color: p.woodDark,
      position: at(px, 0.48, 0.4),
    })),
    {
      geometry: new THREE.BoxGeometry(0.96, 0.045, 0.04),
      color: p.wood,
      position: at(0, 0.4, 0.4),
      rotation: [0, yaw, 0],
    },
    // Deep overhanging alpine cedar roof + green-slate ridge
    {
      geometry: new THREE.ConeGeometry(0.88, 0.46, 4).rotateY(Math.PI / 4),
      color: "#356648",
      position: at(0, 0.99, 0.04),
      rotation: [0, yaw, 0],
      scale: [1.18, 1, 1.05],
    },
    {
      geometry: new THREE.BoxGeometry(1.06, 0.06, 0.92),
      color: p.woodDark,
      position: at(0, 0.78, 0.04),
      rotation: [0, yaw, 0],
    },
  );
  // Warm cozy lodge windows + porch entry lamp
  out.glow.push(
    {
      geometry: new THREE.BoxGeometry(0.22, 0.2, 0.05),
      color: "#ffd670",
      position: at(-0.26, 0.54, 0.26),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.22, 0.2, 0.05),
      color: "#ffd670",
      position: at(0.26, 0.54, 0.26),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.SphereGeometry(0.055, 8, 6),
      color: "#ffbe4f",
      position: at(0, 0.68, 0.42),
    },
  );
}

/** US: Crafted Stone & Timber National Park Gateway Arch with Gabled Roof. */
export function addNationalParkArch(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  for (const sx of [-0.62, 0.62]) {
    out.rocks.push(
      {
        geometry: new THREE.BoxGeometry(0.38, 0.56, 0.38),
        color: p.stone,
        position: at(sx, 0.28, 0),
        rotation: [0, yaw, 0],
      },
      {
        geometry: new THREE.BoxGeometry(0.44, 0.08, 0.44),
        color: p.stoneLight,
        position: at(sx, 0.58, 0),
        rotation: [0, yaw, 0],
      },
    );
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.085, 0.1, 0.72, 10),
      color: p.wood,
      position: at(sx, 0.94, 0),
    });
  }
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(1.78, 0.12, 0.24),
      color: p.woodDark,
      position: at(0, 1.32, 0),
      rotation: [0, yaw, 0],
    },
    // Overhanging shingled park gable roof
    {
      geometry: new THREE.ConeGeometry(1.22, 0.34, 4).rotateY(Math.PI / 4),
      color: "#356648",
      position: at(0, 1.54, 0),
      rotation: [0, yaw, 0],
      scale: [1.18, 0.9, 0.38],
    },
    {
      geometry: new THREE.BoxGeometry(1.12, 0.24, 0.08),
      color: "#4d301d",
      position: at(0, 1.12, 0),
      rotation: [0, yaw, 0],
    },
  );
  out.glow.push({
    geometry: new THREE.BoxGeometry(0.84, 0.09, 0.1),
    color: "#ffd972",
    position: at(0, 1.12, 0),
    rotation: [0, yaw, 0],
  });
}

/** US: Campfire Ring with Stacked Logs & Glowing Embers. */
export function addCampfireRing(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    out.rocks.push({
      geometry: sculptRockGeometry(0.085, 0.06, 0.08, i * 13 + 7),
      color: "#9aa1ad",
      position: [x + Math.cos(a) * 0.24, baseY + 0.03, z + Math.sin(a) * 0.24],
    });
  }
  for (const ang of [0.3, 1.8]) {
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.032, 0.036, 0.34, 6),
      color: "#5c341a",
      position: [x, baseY + 0.05, z],
      rotation: [Math.PI / 2, ang, 0],
    });
  }
  out.glow.push(
    {
      geometry: new THREE.ConeGeometry(0.11, 0.26, 7),
      color: "#ff8c29",
      position: [x, baseY + 0.15, z],
    },
    {
      geometry: new THREE.ConeGeometry(0.065, 0.18, 6),
      color: "#ffe266",
      position: [x + 0.02, baseY + 0.14, z - 0.02],
    },
  );
}

/** VN: Traditional Vietnamese Village Gate (Cổng Làng) + Curved Roof. */
export function addVietnameseGate(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(1.9, 0.12, 0.72),
    color: p.stone,
    position: at(0, 0.06, 0),
    rotation: [0, yaw, 0],
  });
  out.props.push(
    // Main vaulted cream-plaster portal wall
    {
      geometry: buildExtrudedArch(0.76, 0.42, 0.74, 0.34),
      color: "#efe2c8",
      position: at(0, 0.1, 0),
      rotation: [0, yaw, 0],
    },
    // Side pillar wings with red plaques
    ...[-0.78, 0.78].map((sx) => ({
      geometry: new THREE.BoxGeometry(0.24, 0.88, 0.36),
      color: "#e6d6b8",
      position: at(sx, 0.54, 0),
      rotation: [0, yaw, 0] as Vec3,
    })),
    // Double-tiered terracotta curved tile roof
    {
      geometry: new THREE.ConeGeometry(1.32, 0.32, 4).rotateY(Math.PI / 4),
      color: "#cc4626",
      position: at(0, 1.34, 0),
      rotation: [0, yaw, 0],
      scale: [1.15, 0.88, 0.48],
    },
    {
      geometry: new THREE.ConeGeometry(0.84, 0.28, 4).rotateY(Math.PI / 4),
      color: "#d95532",
      position: at(0, 1.58, 0),
      rotation: [0, yaw, 0],
      scale: [1.12, 0.88, 0.46],
    },
  );
  for (const lx of [-0.36, 0.36]) {
    out.glow.push({
      geometry: new THREE.SphereGeometry(0.085, 8, 6),
      color: "#ffbe4f",
      position: at(lx, 0.96, 0.22),
      scale: [0.88, 1.2, 0.88],
    });
  }
}

/** VN/CN: Detailed Hexagonal / Octagonal Curved-Eave Pavilion (Chòi Vọng Cảnh / Ting). */
export function addAsianPavilion(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
  imperial = false,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  const roofCol = imperial ? "#f2bc36" : "#cc4626";
  const colCol = imperial ? "#cf2418" : "#874b28";
  // Two-tier carved stone podium
  out.rocks.push(
    {
      geometry: new THREE.CylinderGeometry(0.66, 0.74, 0.12, 6),
      color: p.stone,
      position: at(0, 0.06, 0),
    },
    {
      geometry: new THREE.CylinderGeometry(0.54, 0.58, 0.08, 6),
      color: p.stoneLight,
      position: at(0, 0.16, 0),
    },
  );
  // 6 columns + carved wooden balcony railing
  for (let i = 0; i < 6; i++) {
    const a = yaw + (i / 6) * Math.PI * 2;
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.036, 0.044, 0.62, 8),
      color: colCol,
      position: at(Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4),
    });
  }
  out.props.push(
    {
      geometry: new THREE.TorusGeometry(0.4, 0.035, 6, 12).rotateX(Math.PI / 2),
      color: imperial ? "#b81d13" : p.wood,
      position: at(0, 0.34, 0),
    },
    // Double-tiered hexagonal curved roof
    {
      geometry: new THREE.ConeGeometry(0.76, 0.28, 6),
      color: roofCol,
      position: at(0, 0.9, 0),
    },
    {
      geometry: new THREE.CylinderGeometry(0.32, 0.34, 0.14, 6),
      color: colCol,
      position: at(0, 1.04, 0),
    },
    {
      geometry: new THREE.ConeGeometry(0.48, 0.28, 6),
      color: roofCol,
      position: at(0, 1.22, 0),
    },
  );
  out.glow.push({
    geometry: new THREE.SphereGeometry(0.09, 9, 7),
    color: imperial ? "#ff5b36" : "#ffcf66",
    position: at(0, 0.62, 0),
  });
}

/** JP: Grand Vermilion Myojin Torii Gate with Curved Kasagi & Stone Pedestals. */
export function addToriiGate(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  for (const sx of [-0.58, 0.58]) {
    out.rocks.push({
      geometry: new THREE.CylinderGeometry(0.11, 0.145, 0.18, 10),
      color: "#2c2b33",
      position: at(sx, 0.09, 0),
    });
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.075, 0.092, 1.24, 12),
      color: "#de3829",
      position: at(sx, 0.78, 0),
    });
  }
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(1.76, 0.1, 0.16),
      color: "#de3829",
      position: at(0, 1.1, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(2.04, 0.13, 0.24),
      color: "#de3829",
      position: at(0, 1.38, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.94, 0.08, 0.28),
      color: "#26252c",
      position: at(0, 1.47, 0),
      rotation: [0, yaw, 0],
    },
    ...[-0.98, 0.98].map((wx) => ({
      geometry: new THREE.BoxGeometry(0.3, 0.1, 0.24),
      color: "#26252c",
      position: at(wx, 1.49, 0),
      rotation: [0, yaw, wx < 0 ? -0.26 : 0.26] as Vec3,
    })),
    {
      geometry: new THREE.BoxGeometry(0.18, 0.26, 0.08),
      color: "#26252c",
      position: at(0, 1.24, 0),
      rotation: [0, yaw, 0],
    },
  );
  out.glow.push({
    geometry: new THREE.BoxGeometry(0.1, 0.16, 0.09),
    color: "#ffd966",
    position: at(0, 1.24, 0),
    rotation: [0, yaw, 0],
  });
}

/** JP: Detailed 3-Tier Gojunoto Pagoda with Balcony Railings & Bronze Spire. */
export function addJapanesePagoda(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(0.88, 0.16, 0.88),
    color: p.stone,
    position: at(0, 0.08, 0),
    rotation: [0, yaw, 0],
  });
  for (let tier = 0; tier < 3; tier++) {
    const s = 1 - tier * 0.22;
    const y = 0.28 + tier * 0.34;
    out.props.push(
      {
        geometry: new THREE.BoxGeometry(0.56 * s, 0.24, 0.56 * s),
        color: "#f5efe3",
        position: at(0, y, 0),
        rotation: [0, yaw, 0],
      },
      {
        geometry: new THREE.BoxGeometry(0.6 * s, 0.06, 0.6 * s),
        color: "#d93829",
        position: at(0, y - 0.1, 0),
        rotation: [0, yaw, 0],
      },
      {
        geometry: new THREE.ConeGeometry(0.68 * s, 0.18, 4),
        color: "#363b45",
        position: at(0, y + 0.19, 0),
        rotation: [0, yaw + Math.PI / 4, 0],
      },
    );
  }
  out.props.push({
    geometry: new THREE.CylinderGeometry(0.015, 0.032, 0.34, 8),
    color: "#d4a843",
    position: at(0, 1.38, 0),
  });
  out.glow.push({
    geometry: new THREE.BoxGeometry(0.24, 0.14, 0.58),
    color: "#ffd972",
    position: at(0, 0.28, 0),
    rotation: [0, yaw, 0],
  });
}

/** JP: Red Arched Drum Footbridge over Zen Koi Pond. */
export function addRedDrumBridge(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
) {
  const at = localPlacer(x, baseY, z, yaw);
  out.props.push(
    {
      geometry: new THREE.TorusGeometry(0.46, 0.085, 6, 14, Math.PI),
      color: "#8f5230",
      position: at(0, -0.14, 0),
      rotation: [0, yaw, 0],
      scale: [1.1, 0.65, 2.2],
    },
    ...[-0.18, 0.18].map((rz) => ({
      geometry: new THREE.TorusGeometry(0.48, 0.032, 6, 14, Math.PI),
      color: "#d93829",
      position: at(0, -0.02, rz),
      rotation: [0, yaw, 0] as Vec3,
      scale: [1.1, 0.68, 1] as Vec3,
    })),
  );
}

/** KR: Korean Hanok Iljumun Gate with Teal & Crimson Dancheong Brackets. */
export function addHanokGate(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(1.86, 0.12, 0.68),
    color: p.stone,
    position: at(0, 0.06, 0),
    rotation: [0, yaw, 0],
  });
  for (const sx of [-0.6, 0.6]) {
    out.rocks.push({
      geometry: new THREE.CylinderGeometry(0.11, 0.14, 0.16, 8),
      color: p.stoneLight,
      position: at(sx, 0.18, 0),
    });
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.085, 0.095, 1.06, 10),
      color: "#873828",
      position: at(sx, 0.76, 0),
    });
  }
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(1.66, 0.16, 0.24),
      color: "#267d6e",
      position: at(0, 1.24, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.92, 0.09, 0.36),
      color: "#d43d37",
      position: at(0, 1.35, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.ConeGeometry(1.24, 0.38, 4).rotateY(Math.PI / 4),
      color: "#3f4954",
      position: at(0, 1.56, 0),
      rotation: [0, yaw, 0],
      scale: [1.16, 0.84, 0.44],
    },
  );
  out.glow.push({
    geometry: new THREE.SphereGeometry(0.085, 8, 6),
    color: "#ffd166",
    position: at(0, 1.04, 0),
  });
}

/** CN: 3-Bay Imperial Crimson & Gold Paifang Archway. */
export function addImperialPaifang(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(2.2, 0.12, 0.64),
    color: p.stoneLight,
    position: at(0, 0.06, 0),
    rotation: [0, yaw, 0],
  });
  for (const sx of [-0.9, -0.38, 0.38, 0.9]) {
    out.rocks.push({
      geometry: new THREE.BoxGeometry(0.18, 0.2, 0.22),
      color: p.stoneLight,
      position: at(sx, 0.18, 0),
      rotation: [0, yaw, 0],
    });
    const h = Math.abs(sx) < 0.5 ? 1.18 : 0.94;
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.06, 0.072, h, 8),
      color: "#cf2418",
      position: at(sx, 0.24 + h / 2, 0),
    });
  }
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(1.94, 0.16, 0.18),
      color: "#1e5aa8",
      position: at(0, 1.12, 0),
      rotation: [0, yaw, 0],
    },
    // Center tall imperial golden roof + 2 flanking wing roofs
    {
      geometry: new THREE.ConeGeometry(0.76, 0.28, 4).rotateY(Math.PI / 4),
      color: "#f2bc36",
      position: at(0, 1.54, 0),
      rotation: [0, yaw, 0],
      scale: [1.18, 0.9, 0.45],
    },
    ...[-0.66, 0.66].map((wx) => ({
      geometry: new THREE.ConeGeometry(0.48, 0.22, 4).rotateY(Math.PI / 4),
      color: "#f2bc36",
      position: at(wx, 1.28, 0),
      rotation: [0, yaw, 0] as Vec3,
      scale: [1.12, 0.85, 0.45] as Vec3,
    })),
  );
  for (const lx of [-0.64, 0, 0.64]) {
    out.glow.push({
      geometry: new THREE.SphereGeometry(0.078, 8, 6),
      color: "#ff5330",
      position: at(lx, lx === 0 ? 0.98 : 0.86, 0.14),
      scale: [0.88, 1.22, 0.88],
    });
  }
}

/** FR: Detailed Provence Stone Windmill with Latticed Wooden Sails & Oak Door. */
export function addProvenceWindmill(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  out.rocks.push({
    geometry: new THREE.CylinderGeometry(0.5, 0.58, 0.14, 12),
    color: p.stone,
    position: at(0, 0.07, 0),
  });
  out.props.push(
    {
      geometry: new THREE.CylinderGeometry(0.28, 0.4, 0.92, 12),
      color: "#f5ede0",
      position: at(0, 0.56, 0),
    },
    {
      geometry: new THREE.ConeGeometry(0.36, 0.36, 12),
      color: "#435870",
      position: at(0, 1.18, 0),
    },
    // Oak arched entrance door
    {
      geometry: new THREE.BoxGeometry(0.18, 0.3, 0.08),
      color: p.woodDark,
      position: at(0, 0.28, 0.38),
      rotation: [0, yaw, 0],
    },
    // Sail hub + 4 latticed wooden sails with cream canvas blades!
    {
      geometry: new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8).rotateX(
        Math.PI / 2,
      ),
      color: p.woodDark,
      position: at(0, 0.82, 0.34),
      rotation: [0, yaw, 0],
    },
    ...[0, 1, 2, 3].flatMap((k) => {
      const a = 0.42 + (k * Math.PI) / 2;
      const dx = Math.cos(a) * 0.34;
      const dy = Math.sin(a) * 0.34;
      return [
        {
          geometry: new THREE.BoxGeometry(0.64, 0.045, 0.04),
          color: p.woodDark,
          position: at(dx, 0.82 + dy, 0.38),
          rotation: [0, yaw, a] as Vec3,
        },
        {
          geometry: new THREE.BoxGeometry(0.46, 0.13, 0.02),
          color: "#fff7e6",
          position: at(dx * 1.15, 0.82 + dy * 1.15, 0.39),
          rotation: [0, yaw, a] as Vec3,
        },
      ];
    }),
  );
  out.glow.push({
    geometry: new THREE.BoxGeometry(0.12, 0.16, 0.06),
    color: "#ffd972",
    position: at(0, 0.58, 0.33),
    rotation: [0, yaw, 0],
  });
}

/** FR: Parisian Arc de Triomphe with Carved Cornice & Relief Vault. */
export function addArcDeTriomphe(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(1.92, 0.12, 0.72),
      color: p.stone,
      position: at(0, 0.06, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: buildExtrudedArch(0.84, 0.36, 0.86, 0.46),
      color: p.stoneLight,
      position: at(0, 0.1, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.78, 0.28, 0.54),
      color: "#f5ede0",
      position: at(0, 1.46, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.88, 0.1, 0.6),
      color: p.stone,
      position: at(0, 1.64, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.84, 0.07, 0.56),
      color: p.stone,
      position: at(0, 1.3, 0),
      rotation: [0, yaw, 0],
    },
  );
  out.glow.push({
    geometry: new THREE.SphereGeometry(0.08, 8, 6),
    color: "#ffcf5c",
    position: at(0, 0.2, 0),
  });
}

/** IT: Detailed Sun-Baked Tuscan Stone Bell-Tower Villa with Shutters & Terracotta Roof. */
export function addTuscanVillaTower(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(1.26, 0.18, 0.92),
    color: p.stone,
    position: at(0, 0.09, 0),
    rotation: [0, yaw, 0],
  });
  out.props.push(
    // Main warm ochre Tuscan villa wing
    {
      geometry: new THREE.BoxGeometry(0.76, 0.58, 0.68),
      color: "#f2dcb8",
      position: at(-0.18, 0.46, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.ConeGeometry(0.66, 0.3, 4).rotateY(Math.PI / 4),
      color: "#cf5a36",
      position: at(-0.18, 0.9, 0),
      rotation: [0, yaw, 0],
      scale: [1.14, 1, 1.02],
    },
    // Tall square Campanile stone bell-tower attached on right
    {
      geometry: new THREE.BoxGeometry(0.44, 1.12, 0.44),
      color: "#f5e6cc",
      position: at(0.32, 0.72, -0.06),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.ConeGeometry(0.38, 0.28, 4),
      color: "#d45e38",
      position: at(0.32, 1.42, -0.06),
      rotation: [0, yaw + Math.PI / 4, 0],
    },
    // Classic dark-olive Italian window shutters
    ...[-0.36, -0.02].map((wx) => ({
      geometry: new THREE.BoxGeometry(0.18, 0.22, 0.05),
      color: "#386b3e",
      position: at(wx, 0.54, 0.35),
      rotation: [0, yaw, 0] as Vec3,
    })),
  );
  out.glow.push({
    geometry: new THREE.BoxGeometry(0.24, 0.22, 0.48),
    color: "#ffd670",
    position: at(0.32, 1.08, -0.06),
    rotation: [0, yaw, 0],
  });
}

/** IT: 3-Arch Roman Travertine Aqueduct feeding water down the cliff! */
export function addRomanAqueduct(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  for (const ox of [-0.64, 0, 0.64]) {
    out.rocks.push({
      geometry: buildExtrudedArch(0.36, 0.19, 0.66, 0.32),
      color: p.stoneLight,
      position: at(ox, 0.04, 0),
      rotation: [0, yaw, 0],
    });
  }
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(2.06, 0.18, 0.36),
      color: p.stone,
      position: at(0, 1.12, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(2.14, 0.12, 0.42),
      color: p.stoneLight,
      position: at(0, 1.26, 0),
      rotation: [0, yaw, 0],
    },
  );
  out.water.push({
    geometry: new THREE.BoxGeometry(2.0, 0.06, 0.2),
    color: p.water,
    position: at(0, 1.34, 0),
    rotation: [0, yaw, 0],
  });
}

/** IT: Colorful Stacked Amalfi Cliffside Houses perched on a lower coastal ledge. */
export function addAmalfiCliffVillage(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
) {
  const at = localPlacer(x, baseY, z, yaw);
  const houses: readonly [number, number, number, number, string, string][] = [
    [-0.26, 0.18, 0.14, 0.36, "#f7c77c", "#cf5a36"],
    [0.24, 0.24, -0.06, 0.48, "#f08a73", "#c44d32"],
    [-0.04, 0.34, -0.24, 0.42, "#fff5db", "#d96a42"],
  ];
  for (const [hx, hy, hz, h, wall, roof] of houses) {
    out.props.push(
      {
        geometry: new THREE.BoxGeometry(0.42, h, 0.36),
        color: wall,
        position: at(hx, hy, hz),
        rotation: [0, yaw, 0],
      },
      {
        geometry: new THREE.ConeGeometry(0.32, 0.18, 4),
        color: roof,
        position: at(hx, hy + h / 2 + 0.09, hz),
        rotation: [0, yaw + Math.PI / 4, 0],
      },
    );
    out.glow.push({
      geometry: new THREE.BoxGeometry(0.11, 0.12, 0.05),
      color: "#ffe082",
      position: at(hx, hy + 0.04, hz + 0.19),
      rotation: [0, yaw, 0],
    });
  }
}

/** GB: Red-and-White Striped Highland Stone Lighthouse + Keeper's Cottage. */
export function addHighlandLighthouse(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  out.rocks.push({
    geometry: new THREE.CylinderGeometry(0.62, 0.72, 0.16, 10),
    color: p.stone,
    position: at(0, 0.08, 0),
  });
  // Red & white striped lighthouse shaft
  const bands = [
    { y: 0.28, rb: 0.28, rt: 0.25, h: 0.24, col: "#f7f4ec" },
    { y: 0.52, rb: 0.25, rt: 0.22, h: 0.24, col: "#cf2935" },
    { y: 0.76, rb: 0.22, rt: 0.19, h: 0.24, col: "#f7f4ec" },
    { y: 0.98, rb: 0.19, rt: 0.17, h: 0.2, col: "#cf2935" },
  ];
  for (const b of bands) {
    out.props.push({
      geometry: new THREE.CylinderGeometry(b.rt, b.rb, b.h, 12),
      color: b.col,
      position: at(0.16, b.y, -0.06),
    });
  }
  out.props.push(
    // Gallery deck + dark iron cupola cap
    {
      geometry: new THREE.CylinderGeometry(0.24, 0.2, 0.07, 12),
      color: "#2c343d",
      position: at(0.16, 1.11, -0.06),
    },
    {
      geometry: new THREE.ConeGeometry(0.18, 0.24, 12),
      color: "#cf2935",
      position: at(0.16, 1.44, -0.06),
    },
    // Whitewashed keeper's cottage beside tower
    {
      geometry: new THREE.BoxGeometry(0.56, 0.36, 0.44),
      color: "#f2ede2",
      position: at(-0.28, 0.32, 0.16),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.ConeGeometry(0.42, 0.22, 4).rotateY(Math.PI / 4),
      color: "#384654",
      position: at(-0.28, 0.61, 0.16),
      rotation: [0, yaw, 0],
      scale: [1.18, 1, 0.92],
    },
  );
  // Glowing glass lighthouse lantern room + cottage window
  out.glow.push(
    {
      geometry: new THREE.CylinderGeometry(0.15, 0.15, 0.18, 12),
      color: "#fff2a6",
      position: at(0.16, 1.24, -0.06),
    },
    {
      geometry: new THREE.BoxGeometry(0.14, 0.14, 0.05),
      color: "#ffd972",
      position: at(-0.28, 0.34, 0.39),
      rotation: [0, yaw, 0],
    },
  );
}

/** GB: Full Circular Megalithic Stonehenge Ring with Carved Lintels & Rune Glow. */
export function addStonehengeRing(
  out: DioramaCollector,
  cx: number,
  baseY: number,
  cz: number,
  p: PropPalette,
) {
  const r = 0.72;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const h = i % 2 === 0 ? 0.94 : 0.78;
    out.rocks.push({
      geometry: new THREE.BoxGeometry(0.24, h, 0.18),
      color: i % 2 === 0 ? p.stoneLight : p.stone,
      position: [cx + Math.cos(a) * r, baseY + h / 2, cz + Math.sin(a) * r],
      rotation: [0.03 * (i % 2 ? 1 : -1), -a, 0.04 * (i % 2 ? -1 : 1)],
    });
    if (i % 2 === 0) {
      const midA = a + Math.PI / 8;
      out.rocks.push({
        geometry: new THREE.BoxGeometry(0.68, 0.2, 0.22),
        color: p.stoneLight,
        position: [
          cx + Math.cos(midA) * r,
          baseY + 0.96,
          cz + Math.sin(midA) * r,
        ],
        rotation: [0, -midA + Math.PI / 2, 0],
      });
    }
  }
  // Central mossy altar stone with gentle mystic rune glow
  out.rocks.push({
    geometry: sculptRockGeometry(0.28, 0.12, 0.22, 41),
    color: p.stone,
    position: [cx, baseY + 0.07, cz],
  });
  out.glow.push({
    geometry: new THREE.CylinderGeometry(0.14, 0.14, 0.03, 8),
    color: "#7ae6ff",
    position: [cx, baseY + 0.15, cz],
  });
}

/** EG: Monumental Egyptian Temple Pylon + Twin Obelisks + Hypostyle Temple + Nile Felucca. */
export function addEgyptianPylon(
  out: DioramaCollector,
  ax: number,
  baseY: number,
  az: number,
  yaw: number,
) {
  const at = localPlacer(ax, baseY, az, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(2.1, 0.12, 0.88),
    color: "#cfa45b",
    position: at(0, 0.06, 0),
    rotation: [0, yaw, 0],
  });
  for (const sx of [-0.58, 0.58]) {
    out.rocks.push({
      geometry: new THREE.CylinderGeometry(0.28, 0.4, 1.32, 4).rotateY(
        Math.PI / 4,
      ),
      color: "#dfb262",
      position: at(sx, 0.72, 0),
      rotation: [0, yaw, 0],
      scale: [1.14, 1, 0.76],
    });
  }
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(1.32, 0.3, 0.28),
      color: "#ecc476",
      position: at(0, 1.08, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.42, 0.1, 0.34),
      color: "#20aebf",
      position: at(0, 1.26, 0),
      rotation: [0, yaw, 0],
    },
  );
  // Twin tall hieroglyph obelisks with gleaming golden capstones
  for (const sx of [-0.96, 0.96]) {
    out.rocks.push({
      geometry: new THREE.CylinderGeometry(0.055, 0.105, 1.02, 4).rotateY(
        Math.PI / 4,
      ),
      color: "#f2d694",
      position: at(sx, 0.56, 0.34),
    });
    out.glow.push({
      geometry: new THREE.ConeGeometry(0.08, 0.16, 4).rotateY(Math.PI / 4),
      color: "#ffe066",
      position: at(sx, 1.14, 0.34),
    });
  }
}

/** EG: Hypostyle Pharaoh Colonnade Temple with Lotus Columns & Brazier. */
export function addPharaohColonnade(
  out: DioramaCollector,
  sx: number,
  baseY: number,
  sz: number,
  yaw: number,
) {
  const at = localPlacer(sx, baseY, sz, yaw);
  out.rocks.push({
    geometry: new THREE.BoxGeometry(1.2, 0.16, 1.05),
    color: "#cfa45b",
    position: at(0, 0.08, 0),
    rotation: [0, yaw, 0],
  });
  for (const px of [-0.42, 0, 0.42]) {
    for (const pz of [-0.34, 0.34]) {
      out.rocks.push(
        {
          geometry: new THREE.CylinderGeometry(0.06, 0.075, 0.68, 10),
          color: "#f2d694",
          position: at(px, 0.48, pz),
        },
        {
          geometry: new THREE.CylinderGeometry(0.105, 0.06, 0.1, 8),
          color: "#20aebf",
          position: at(px, 0.84, pz),
        },
      );
    }
  }
  out.rocks.push(
    {
      geometry: new THREE.BoxGeometry(1.14, 0.14, 0.94),
      color: "#dfb262",
      position: at(0, 0.94, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(1.22, 0.07, 1.02),
      color: "#20aebf",
      position: at(0, 1.04, 0),
      rotation: [0, yaw, 0],
    },
  );
  out.glow.push({
    geometry: new THREE.ConeGeometry(0.12, 0.24, 7),
    color: "#ffa836",
    position: at(0, 0.34, 0),
  });
}

/** Wooden Lakeside Pier + Moored Boat (Sampan / Felucca / Highland Skiff). */
export function addWoodenPierAndBoat(
  out: DioramaCollector,
  x: number,
  waterY: number,
  z: number,
  yaw: number,
  sailColor: string | null,
) {
  const at = localPlacer(x, waterY, z, yaw);
  // Pier deck + 4 pilings
  out.props.push({
    geometry: new THREE.BoxGeometry(0.68, 0.05, 0.28),
    color: "#8c5730",
    position: at(-0.18, 0.09, 0),
    rotation: [0, yaw, 0],
  });
  for (const [px, pz] of [
    [-0.45, -0.11],
    [-0.45, 0.11],
    [0.08, -0.11],
    [0.08, 0.11],
  ] as const) {
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.025, 0.03, 0.24, 6),
      color: "#5e361c",
      position: at(px, 0.02, pz),
    });
  }
  // Curved wooden hull moored beside pier
  out.props.push({
    geometry: new THREE.CylinderGeometry(0.11, 0.07, 0.56, 7).rotateZ(
      Math.PI / 2,
    ),
    color: "#6b3c1e",
    position: at(0.24, 0.04, 0.26),
    rotation: [0, yaw + 0.35, 0],
    scale: [1, 0.6, 1.1],
  });
  if (sailColor) {
    out.props.push(
      {
        geometry: new THREE.CylinderGeometry(0.015, 0.02, 0.58, 6),
        color: "#593319",
        position: at(0.24, 0.34, 0.26),
      },
      {
        geometry: new THREE.ConeGeometry(0.18, 0.48, 3),
        color: sailColor,
        position: at(0.32, 0.34, 0.26),
        rotation: [0, yaw + 0.35, -0.18],
      },
    );
  }
}

/** Lush Bamboo Grove with Jointed Culms & Delicate Leaf Sprays (VN / CN / JP). */
export function addBambooGrove(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  yaw: number,
) {
  for (let i = 0; i < 6; i++) {
    const a = yaw + (i / 6) * Math.PI * 2;
    const dist = (0.08 + (i % 3) * 0.07) * scale;
    const bx = x + Math.cos(a) * dist;
    const bz = z + Math.sin(a) * dist;
    const h = (0.82 + (i % 3) * 0.26) * scale;
    out.props.push(
      {
        geometry: new THREE.CylinderGeometry(
          0.032 * scale,
          0.042 * scale,
          h,
          7,
        ),
        color: i % 2 === 0 ? "#4ca842" : "#6ec752",
        position: [bx, baseY + h / 2, bz],
        rotation: [Math.sin(a) * 0.08, a, -Math.cos(a) * 0.08],
      },
      {
        geometry: leafyPuffGeometry(0.14 * scale, i * 19 + 3),
        color: i % 2 === 0 ? "#80d957" : "#4ea844",
        position: [
          bx + Math.cos(a) * 0.06 * scale,
          baseY + h * 0.96,
          bz + Math.sin(a) * 0.06 * scale,
        ],
        scale: [1.35, 0.52, 0.95],
      },
    );
  }
}

/** Provence Sculpted Rows of Rounded Violet Lavender Hedges. */
export function addLavenderVineyard(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  scale = 1,
) {
  const at = localPlacer(x, baseY, z, yaw);
  for (let row = -1; row <= 1; row++) {
    for (let k = -2; k <= 2; k++) {
      out.props.push({
        geometry: leafyPuffGeometry(0.14 * scale, (row + 2) * 11 + k * 7),
        color: (row + k) % 2 === 0 ? "#8a66d4" : "#ac8cf2",
        position: at(k * 0.22 * scale, 0.1 * scale, row * 0.3 * scale),
        scale: [1.15, 0.72, 0.95],
      });
    }
  }
}

/** Tall Dramatic Guilin / Ha Long Limestone Karst Mountain Spire with Foliage Crown. */
export function addKarstMountain(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  radius: number,
  height: number,
  p: PropPalette,
  seedVal: number,
) {
  out.rocks.push(
    {
      geometry: sculptRockGeometry(
        radius,
        height * 0.62,
        radius * 0.88,
        seedVal,
      ),
      color: p.rockAccent,
      position: [x, baseY + height * 0.45, z],
    },
    {
      geometry: sculptRockGeometry(
        radius * 0.62,
        height * 0.48,
        radius * 0.58,
        seedVal + 13,
      ),
      color: p.stone,
      position: [x + radius * 0.48, baseY + height * 0.28, z - radius * 0.24],
    },
  );
  // Lush moss & miniature bonsai foliage gripping the karst peak
  out.props.push(
    {
      geometry: leafyPuffGeometry(radius * 0.52, seedVal + 23),
      color: "#3f9442",
      position: [x, baseY + height * 0.84, z],
      scale: [1.15, 0.72, 1.1],
    },
    {
      geometry: leafyPuffGeometry(radius * 0.34, seedVal + 37),
      color: "#6ec752",
      position: [x - radius * 0.16, baseY + height * 0.94, z - radius * 0.1],
    },
  );
}

// ── LUSH VEGETATION & LIVED-IN MICRO-PROPS ──────────────────────────────────

/** Layered multi-puff flowering shrub cluster filling gaps under trees & along rims. */
export function addShrubCluster(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  ramp: readonly [string, string, string],
  flowerColor: string | null,
  seedVal: number,
) {
  const [light, mid, dark] = ramp;
  out.props.push(
    {
      geometry: leafyPuffGeometry(0.2 * scale, seedVal),
      color: dark,
      position: [x, baseY + 0.11 * scale, z],
      scale: [1.35, 0.75, 1.2],
    },
    {
      geometry: leafyPuffGeometry(0.16 * scale, seedVal + 5),
      color: mid,
      position: [x + 0.16 * scale, baseY + 0.12 * scale, z - 0.1 * scale],
      scale: [1.18, 0.78, 1.12],
    },
    {
      geometry: leafyPuffGeometry(0.14 * scale, seedVal + 11),
      color: light,
      position: [x - 0.1 * scale, baseY + 0.19 * scale, z + 0.08 * scale],
      scale: [1.15, 0.75, 1.15],
    },
  );
  if (flowerColor) {
    for (let i = 0; i < 4; i++) {
      const a = seedVal + i * 1.55;
      out.props.push({
        geometry: new THREE.SphereGeometry(0.042 * scale, 6, 5),
        color: flowerColor,
        position: [
          x + Math.cos(a) * 0.16 * scale,
          baseY + (0.2 + (i % 2) * 0.05) * scale,
          z + Math.sin(a) * 0.15 * scale,
        ],
      });
    }
  }
}

/** Cozy wooden scenic park bench overlooking the cliff edge. */
export function addWoodenBench(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(x, baseY, z, yaw);
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(0.46, 0.04, 0.18),
      color: p.wood,
      position: at(0, 0.14, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.46, 0.13, 0.036),
      color: p.wood,
      position: at(0, 0.25, -0.08),
      rotation: [-0.14, yaw, 0],
    },
    ...[-0.18, 0.18].map((lx) => ({
      geometry: new THREE.BoxGeometry(0.045, 0.2, 0.17),
      color: p.woodDark,
      position: at(lx, 0.1, 0),
      rotation: [0, yaw, 0] as Vec3,
    })),
  );
}

/** Charming rustic wooden trail signpost with two directional arrow boards. */
export function addSignpost(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(x, baseY, z, yaw);
  out.rocks.push({
    geometry: sculptRockGeometry(0.11, 0.07, 0.1, 31),
    color: p.stone,
    position: at(0.06, 0.03, 0.05),
  });
  out.props.push(
    {
      geometry: new THREE.CylinderGeometry(0.028, 0.036, 0.56, 7),
      color: p.woodDark,
      position: at(0, 0.28, 0),
    },
    {
      geometry: new THREE.BoxGeometry(0.34, 0.085, 0.032),
      color: p.wood,
      position: at(0.06, 0.48, 0),
      rotation: [0, yaw + 0.18, 0.04],
    },
    {
      geometry: new THREE.BoxGeometry(0.3, 0.08, 0.032),
      color: "#c98b4e",
      position: at(-0.05, 0.36, 0),
      rotation: [0, yaw - 0.35, -0.04],
    },
  );
}

/** Storybook oak barrels with iron hoops + wooden cargo crates. */
export function addBarrelCrateCluster(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(x, baseY, z, yaw);
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(0.24, 0.24, 0.24),
      color: "#b3743e",
      position: at(-0.14, 0.12, 0),
      rotation: [0, yaw + 0.25, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.095, 0.09, 0.26, 9),
      color: p.wood,
      position: at(0.14, 0.13, 0.06),
    },
    {
      geometry: new THREE.CylinderGeometry(0.102, 0.102, 0.035, 9),
      color: "#3b3e45",
      position: at(0.14, 0.19, 0.06),
    },
    {
      geometry: new THREE.CylinderGeometry(0.085, 0.082, 0.22, 9),
      color: p.woodDark,
      position: at(0.04, 0.11, -0.16),
    },
  );
}

/** Split firewood log pile + cut tree stump (cozy woodland detail). */
export function addLogPileAndStump(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  p: PropPalette,
) {
  const at = localPlacer(x, baseY, z, yaw);
  out.props.push(
    {
      geometry: new THREE.CylinderGeometry(0.13, 0.17, 0.18, 8),
      color: p.trunk,
      position: at(-0.22, 0.09, 0.08),
    },
    {
      geometry: new THREE.CylinderGeometry(0.12, 0.12, 0.02, 8),
      color: "#e6cfa3",
      position: at(-0.22, 0.185, 0.08),
    },
  );
  const offsets: readonly [number, number][] = [
    [-0.08, 0.055],
    [0.04, 0.055],
    [0.16, 0.055],
    [-0.02, 0.14],
    [0.1, 0.14],
  ];
  for (const [lx, ly] of offsets) {
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.048, 0.05, 0.34, 7).rotateX(
        Math.PI / 2,
      ),
      color: ly > 0.1 ? p.wood : p.woodDark,
      position: at(0.14 + lx, ly, -0.05),
      rotation: [0, yaw, 0],
    });
  }
}

/** Biome-themed market awning / tea parasol / nomad desert canopy tent! */
export function addBiomeCanopy(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  style: "parasol" | "stall" | "tent",
  primaryColor: string,
  secondaryColor: string,
  p: PropPalette,
) {
  const at = localPlacer(x, baseY, z, yaw);
  if (style === "parasol") {
    out.props.push(
      {
        geometry: new THREE.CylinderGeometry(0.025, 0.032, 0.62, 7),
        color: p.woodDark,
        position: at(0, 0.31, 0),
      },
      {
        geometry: new THREE.ConeGeometry(0.46, 0.16, 10),
        color: primaryColor,
        position: at(0, 0.62, 0),
      },
      {
        geometry: new THREE.BoxGeometry(0.42, 0.12, 0.2),
        color: secondaryColor,
        position: at(0.12, 0.06, 0.18),
        rotation: [0, yaw, 0],
      },
    );
    return;
  }
  if (style === "tent") {
    out.props.push(
      {
        geometry: new THREE.ConeGeometry(0.56, 0.56, 4).rotateY(Math.PI / 4),
        color: primaryColor,
        position: at(0, 0.3, 0),
        rotation: [0, yaw, 0],
        scale: [1.2, 1, 0.95],
      },
      {
        geometry: new THREE.ConeGeometry(0.32, 0.34, 4).rotateY(Math.PI / 4),
        color: secondaryColor,
        position: at(0, 0.44, 0),
        rotation: [0, yaw, 0],
        scale: [1.22, 1, 0.97],
      },
      {
        geometry: new THREE.BoxGeometry(0.52, 0.025, 0.42),
        color: "#c94632",
        position: at(0, 0.015, 0.38),
        rotation: [0, yaw, 0],
      },
    );
    out.glow.push({
      geometry: new THREE.SphereGeometry(0.06, 7, 6),
      color: "#ffb347",
      position: at(0, 0.16, 0.24),
    });
    return;
  }
  for (const [px, pz] of [
    [-0.26, -0.16],
    [0.26, -0.16],
    [-0.26, 0.16],
    [0.26, 0.16],
  ] as const) {
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.022, 0.026, 0.46, 6),
      color: p.woodDark,
      position: at(px, 0.23, pz),
    });
  }
  out.props.push(
    {
      geometry: new THREE.BoxGeometry(0.54, 0.2, 0.32),
      color: p.wood,
      position: at(0, 0.1, 0),
      rotation: [0, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.64, 0.08, 0.44),
      color: primaryColor,
      position: at(0, 0.48, 0),
      rotation: [0.16, yaw, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.26, 0.085, 0.45),
      color: secondaryColor,
      position: at(0, 0.485, 0),
      rotation: [0.16, yaw, 0],
    },
  );
}

/** Lakeside cattail reeds & lush water ferns framing ponds, lagoons & waterfalls. */
export function addWaterReeds(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  seedVal: number,
) {
  for (let i = 0; i < 6; i++) {
    const a = seedVal + (i / 6) * Math.PI * 2;
    const dist = (0.06 + (i % 3) * 0.05) * scale;
    const h = (0.34 + (i % 3) * 0.12) * scale;
    const rx = x + Math.cos(a) * dist;
    const rz = z + Math.sin(a) * dist;
    out.props.push({
      geometry: new THREE.CylinderGeometry(0.012 * scale, 0.02 * scale, h, 5),
      color: i % 2 === 0 ? "#46993e" : "#64b84a",
      position: [rx, baseY + h / 2, rz],
      rotation: [Math.sin(a) * 0.18, a, -Math.cos(a) * 0.18],
    });
    if (i % 2 === 0) {
      out.props.push({
        geometry: new THREE.CylinderGeometry(
          0.026 * scale,
          0.026 * scale,
          0.09 * scale,
          6,
        ),
        color: "#6b3e1f",
        position: [
          rx + Math.cos(a) * 0.03 * scale,
          baseY + h * 0.9,
          rz + Math.sin(a) * 0.03 * scale,
        ],
      });
    }
  }
}

/** Wooden garden flower planter box or terracotta urn brimming with blooms. */
export function addFlowerPlanter(
  out: DioramaCollector,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  p: PropPalette,
  terracotta = false,
) {
  const at = localPlacer(x, baseY, z, yaw);
  if (terracotta) {
    out.props.push(
      {
        geometry: new THREE.CylinderGeometry(0.14, 0.09, 0.22, 9),
        color: "#c9623b",
        position: at(0, 0.11, 0),
      },
      {
        geometry: leafyPuffGeometry(0.14, 61),
        color: "#4ea842",
        position: at(0, 0.25, 0),
        scale: [1.15, 0.8, 1.15],
      },
    );
  } else {
    out.props.push(
      {
        geometry: new THREE.BoxGeometry(0.42, 0.14, 0.2),
        color: p.wood,
        position: at(0, 0.07, 0),
        rotation: [0, yaw, 0],
      },
      {
        geometry: leafyPuffGeometry(0.14, 67),
        color: "#4ea842",
        position: at(0, 0.16, 0),
        scale: [1.5, 0.65, 0.85],
      },
    );
  }
  for (let i = 0; i < 4; i++) {
    out.props.push({
      geometry: new THREE.SphereGeometry(0.044, 6, 5),
      color: p.flowerColors[i % p.flowerColors.length],
      position: at(
        (i - 1.5) * 0.085,
        terracotta ? 0.31 : 0.22,
        (i % 2 ? 1 : -1) * 0.035,
      ),
    });
  }
}
