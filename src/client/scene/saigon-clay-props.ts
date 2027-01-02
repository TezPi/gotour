import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Vec3 } from "./board-layout.js";

/**
 * Tactile soft-beveled 3D clay/plastic building blocks for the Saigon District 1
 * isometric toy diorama: rounded sidewalk slabs, curved S-paths, sculpted chibi
 * vehicles with wheels & windshields, multi-lobe clay trees, L-shaped streetlamps,
 * chibi pedestrians, vaults, kiosks, metro gates, and detailed architectural trim.
 */

export type ClayPart = {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
};

export type ClayCollector = {
  solid: ClayPart[];
  glass: ClayPart[];
  water: ClayPart[];
  glow: ClayPart[];
  metal: ClayPart[];
  ao: ClayPart[];
  propPositions: [number, number][];
};

/** Fast crisp box for tiny trim (< 0.35 units) where bevel segments aren't visible. */
export const box = (w: number, h: number, d: number) =>
  new THREE.BoxGeometry(w, h, d);

/** Soft-beveled toybox block (replaces harsh 90-degree BoxGeometry). */
export function rbox(
  w: number,
  h: number,
  d: number,
  radius?: number,
  segments = 1,
): THREE.BufferGeometry {
  const maxR = Math.min(w, h, d) * 0.42;
  const r = Math.min(radius ?? Math.min(w, h, d) * 0.14, maxR);
  return new RoundedBoxGeometry(w, h, d, segments, Math.max(0.012, r));
}

export const cyl = (rt: number, rb: number, h: number, s = 10) =>
  new THREE.CylinderGeometry(rt, rb, h, s);
export const cone = (r: number, h: number, s = 10) =>
  new THREE.ConeGeometry(r, h, s);
export const sph = (r: number, w = 10, h = 8) =>
  new THREE.SphereGeometry(r, w, h);

/** Rounded-rectangle extruded slab lying horizontally (XZ plane, bottom at y = 0, top at y = height). */
export function roundedSlabGeometry(
  w: number,
  d: number,
  height: number,
  cornerRadius: number,
  bevel = 0.035,
  curveSegments = 5,
): THREE.BufferGeometry {
  const r = Math.min(cornerRadius, w * 0.45, d * 0.45);
  const b = bevel > 0.002 ? bevel : 0;
  const hw = w / 2 - b;
  const hd = d / 2 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  // Flat ground pads & AO halos need only a single horizontal ShapeGeometry (10x fewer tris!)
  if (b === 0 && height <= 0.02) {
    const flat = new THREE.ShapeGeometry(shape, curveSegments);
    flat.rotateX(-Math.PI / 2);
    return flat;
  }

  const depth = Math.max(0.01, height - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments,
  });
  // Extrude runs along +Z; rotate so extrusion height sits on +Y from [0..height].
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  return geo;
}

/** Smooth S-curved park footpath ribbon extruded cleanly with beveled edges. */
export function curvedPathGeometry(
  points: readonly [number, number][],
  halfWidth: number,
  height = 0.036,
): THREE.BufferGeometry {
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    // Shape X = world X, Shape Y = -world Z (so rotateX(-PI/2) maps Shape Y to -Z -> world Z!).
    const [px, pz] = points[i];
    left.push(new THREE.Vector2(px + nx * halfWidth, -(pz + nz * halfWidth)));
    right.push(new THREE.Vector2(px - nx * halfWidth, -(pz - nz * halfWidth)));
  }
  const shape = new THREE.Shape();
  shape.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) shape.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--)
    shape.lineTo(right[i].x, right[i].y);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.016,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function pushClay(
  target: ClayPart[],
  parts: readonly ClayPart[],
  ox: number,
  oy: number,
  oz: number,
  rotY = 0,
  uniformScale = 1,
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  for (const p of parts) {
    const [lx, ly, lz] = p.position ?? [0, 0, 0];
    const [rx, ry, rz] = p.rotation ?? [0, 0, 0];
    const [sx, sy, sz] = p.scale ?? [1, 1, 1];
    const sx2 = lx * uniformScale;
    const sz2 = lz * uniformScale;
    const wx = ox + sx2 * cos + sz2 * sin;
    const wz = oz - sx2 * sin + sz2 * cos;
    target.push({
      geometry: p.geometry,
      color: p.color,
      position: [wx, oy + ly * uniformScale, wz],
      rotation: [rx, ry + rotY, rz],
      scale: [sx * uniformScale, sy * uniformScale, sz * uniformScale],
    });
  }
}

/** Soft cool-tinted ground ambient-occlusion disc/plate so every prop feels grounded. */
export function addGroundAO(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz = rx,
  rotY = 0,
  round = true,
) {
  c.ao.push({
    geometry: round
      ? new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2)
      : new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    color: "#364659",
    position: [x, y + 0.006, z],
    rotation: [0, rotY, 0],
    scale: [rx, 1, rz],
  });
}

/**
 * Raised rounded-corner concrete city block with smooth terracotta-red curb
 * and soft ground contact AO shadow onto the muted gray asphalt road.
 */
export function addRoundedCityBlock(
  c: ClayCollector,
  cx: number,
  cz: number,
  w: number,
  d: number,
  roadY: number,
  topY: number,
  cornerRadius = 0.85,
  curbColor = "#bd5646",
  topColor = "#bcc5ce",
  simplified = false,
) {
  const h = topY - roadY;
  const segs = simplified ? 3 : 5;
  // Soft cool ambient occlusion halo on the asphalt around the block perimeter (flat ShapeGeometry)
  c.ao.push({
    geometry: roundedSlabGeometry(
      w + 0.34,
      d + 0.34,
      0.01,
      cornerRadius + 0.14,
      0,
      segs,
    ),
    color: "#2f3d4f",
    position: [cx, roadY + 0.005, cz],
  });
  // Warm terracotta-red rounded curb base
  c.solid.push({
    geometry: roundedSlabGeometry(
      w,
      d,
      h * 0.74,
      cornerRadius,
      simplified ? 0 : 0.02,
      segs,
    ),
    color: curbColor,
    position: [cx, roadY, cz],
  });
  // Smooth beveled matte-clay light-gray overhanging concrete sidewalk top
  c.solid.push({
    geometry: roundedSlabGeometry(
      w + 0.14,
      d + 0.14,
      h * 0.42,
      cornerRadius + 0.04,
      simplified ? 0.015 : 0.032,
      segs,
    ),
    color: topColor,
    position: [cx, topY - h * 0.42, cz],
  });
}

/**
 * Plush stylized clay tree (rounded multi-lobe cloud/pear silhouette in olive green,
 * leaf green, mustard Hoa Mai yellow, or burnt autumn orange - zero spiky cones!).
 */
export function addClayTree(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  scale = 1,
  variant: "olive" | "green" | "mustard" | "orange" = "olive",
) {
  const palette =
    variant === "mustard"
      ? ["#f7d24c", "#e3a629", "#bd7e1a"]
      : variant === "orange"
        ? ["#f58d42", "#db652c", "#ad441f"]
        : variant === "green"
          ? ["#7ed150", "#55ab3c", "#35782c"]
          : ["#9ec44d", "#749e39", "#4f7329"];
  addGroundAO(c, x, y, z, 0.36 * scale);
  const parts: ClayPart[] = [
    // Flared matte clay root collar & tapered trunk
    {
      geometry: cyl(0.068, 0.11, 0.44, 8),
      color: "#7d5233",
      position: [0, 0.22, 0],
    },
    {
      geometry: cyl(0.11, 0.14, 0.06, 8),
      color: "#6b4429",
      position: [0, 0.03, 0],
    },
    // Soft plush multi-lobe clay crown (smooth vertex normals)
    {
      geometry: sph(0.35, 10, 8),
      color: palette[2],
      position: [0, 0.56, 0],
      scale: [1.06, 0.88, 1.06],
    },
    {
      geometry: sph(0.32, 10, 8),
      color: palette[1],
      position: [0.09, 0.74, -0.05],
      scale: [0.96, 1.02, 0.96],
    },
    {
      geometry: sph(0.27, 10, 8),
      color: palette[1],
      position: [-0.11, 0.68, 0.08],
      scale: [0.94, 0.92, 0.94],
    },
    {
      geometry: sph(0.24, 10, 8),
      color: palette[0],
      position: [-0.04, 0.89, 0.03],
      scale: [1.02, 0.94, 1.02],
    },
  ];
  pushClay(c.solid, parts, x, y, z, (x * 1.9 + z * 2.7) % 6.28, scale);
}

/** Slim dark-gray L-shaped modern streetlamp with bent cantilever arm & warm LED lens. */
export function addLStreetLamp(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
) {
  addGroundAO(c, x, y, z, 0.13);
  const metal: ClayPart[] = [
    {
      geometry: cyl(0.055, 0.072, 0.08, 10),
      color: "#3d464f",
      position: [0, 0.04, 0],
    },
    {
      geometry: cyl(0.024, 0.034, 0.96, 10),
      color: "#4e5861",
      position: [0, 0.52, 0],
    },
    // Horizontal L-arm reaching smoothly over the road
    {
      geometry: cyl(0.02, 0.022, 0.34, 8),
      color: "#4e5861",
      position: [0.16, 0.98, 0],
      rotation: [0, 0, Math.PI / 2],
    },
    // Sleek beveled lamp housing head
    {
      geometry: rbox(0.2, 0.055, 0.11, 0.02),
      color: "#3d464f",
      position: [0.3, 0.98, 0],
    },
  ];
  const glow: ClayPart[] = [
    {
      geometry: rbox(0.14, 0.03, 0.08, 0.01),
      color: "#fff4c2",
      position: [0.31, 0.945, 0],
    },
  ];
  pushClay(c.metal, metal, x, y, z, rotY);
  pushClay(c.glow, glow, x, y, z, rotY);
}

/** Iconic rounded red street mailbox / postbox (matches reference corner detail!). */
export function addRedMailbox(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
) {
  addGroundAO(c, x, y, z, 0.13);
  c.solid.push(
    {
      geometry: rbox(0.18, 0.06, 0.18, 0.02),
      color: "#3b434a",
      position: [x, y + 0.03, z],
    },
    {
      geometry: rbox(0.16, 0.24, 0.16, 0.03),
      color: "#d64236",
      position: [x, y + 0.17, z],
    },
    {
      geometry: cyl(0.08, 0.08, 0.16, 12),
      color: "#d64236",
      position: [x, y + 0.29, z],
      rotation: [0, 0, Math.PI / 2],
    },
    {
      geometry: rbox(0.1, 0.03, 0.04, 0.01),
      color: "#2b3036",
      position: [x, y + 0.24, z + 0.075],
    },
  );
}

/** Yellow A-frame construction sawhorse barrier (matches reference intersections!). */
export function addAFrameBarrier(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
) {
  addGroundAO(c, x, y, z, 0.34, 0.16, rotY, false);
  const parts: ClayPart[] = [
    // Two yellow wooden cross-planks with dark warning accents
    {
      geometry: rbox(0.62, 0.095, 0.045, 0.016),
      color: "#f5c536",
      position: [0, 0.31, 0],
    },
    {
      geometry: rbox(0.58, 0.075, 0.045, 0.014),
      color: "#f5c536",
      position: [0, 0.17, 0],
    },
    // Dark A-frame angled legs
    ...[-0.22, 0.22].flatMap((lx) => [
      {
        geometry: rbox(0.045, 0.4, 0.04, 0.01),
        color: "#434c54",
        position: [lx, 0.19, 0.06] as Vec3,
        rotation: [-0.22, 0, 0] as Vec3,
      },
      {
        geometry: rbox(0.045, 0.4, 0.04, 0.01),
        color: "#434c54",
        position: [lx, 0.19, -0.06] as Vec3,
        rotation: [0.22, 0, 0] as Vec3,
      },
    ]),
  ];
  pushClay(c.solid, parts, x, y, z, rotY);
}

/** Adorable tactile chibi pedestrian with rounded pill body, big head, hair/non la & AO shadow! */
export function addChibiPedestrian(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  outfitColor: string,
  hairColor = "#4a3324",
  nonLa = false,
  rotY = 0,
) {
  addGroundAO(c, x, y, z, 0.13);
  const parts: ClayPart[] = [
    // Tiny rounded shoes
    {
      geometry: sph(0.042, 8, 6),
      color: "#38414a",
      position: [-0.04, 0.035, 0.01],
    },
    {
      geometry: sph(0.042, 8, 6),
      color: "#38414a",
      position: [0.04, 0.035, -0.01],
    },
    // Chunky rounded pill torso
    {
      geometry: cyl(0.065, 0.088, 0.16, 12),
      color: outfitColor,
      position: [0, 0.14, 0],
    },
    { geometry: sph(0.068, 10, 8), color: outfitColor, position: [0, 0.21, 0] },
    // Oversized cute chibi head
    { geometry: sph(0.095, 12, 10), color: "#ffe0c2", position: [0, 0.31, 0] },
    // Hair cap or Vietnamese Non La!
    nonLa
      ? {
          geometry: cone(0.145, 0.095, 14),
          color: "#f5dc93",
          position: [0, 0.41, 0],
        }
      : {
          geometry: sph(0.098, 12, 10),
          color: hairColor,
          position: [0, 0.34, -0.02],
          scale: [1.02, 0.85, 1.02],
        },
  ];
  pushClay(c.solid, parts, x, y, z, rotY);
}

/** Rounded wooden park bench with curved dark-iron armrests & contact AO. */
export function addClayBench(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
) {
  addGroundAO(c, x, y, z, 0.38, 0.2, rotY, false);
  const parts: ClayPart[] = [
    {
      geometry: rbox(0.68, 0.055, 0.22, 0.02),
      color: "#a66435",
      position: [0, 0.16, 0.02],
    },
    {
      geometry: rbox(0.68, 0.16, 0.055, 0.02),
      color: "#915429",
      position: [0, 0.27, -0.09],
      rotation: [-0.2, 0, 0],
    },
    ...[-0.27, 0.27].map((lx) => ({
      geometry: rbox(0.055, 0.18, 0.24, 0.016),
      color: "#333d45",
      position: [lx, 0.09, 0] as Vec3,
    })),
  ];
  pushClay(c.solid, parts, x, y, z, rotY);
}

/** Rounded Teal Metro / Ga Metro Ben Thanh entrance with twin glowing globe lamps! */
export function addClayMetroEntrance(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.88,
) {
  addGroundAO(c, x, y, z, 0.56 * scale, 0.68 * scale, rotY, false);
  const solid: ClayPart[] = [
    {
      geometry: rbox(0.76, 0.14, 1.08, 0.03),
      color: "#273740",
      position: [0, 0.07, 0],
    },
    ...[0, 1, 2, 3].map((s) => ({
      geometry: rbox(0.66, 0.042, 0.19, 0.012),
      color: "#96a5af",
      position: [0, 0.12 - s * 0.024, 0.32 - s * 0.19] as Vec3,
    })),
    // Soft beveled teal guard walls & handrails
    {
      geometry: rbox(0.11, 0.34, 1.18, 0.035),
      color: "#2e8f7b",
      position: [-0.42, 0.17, 0],
    },
    {
      geometry: rbox(0.11, 0.34, 1.18, 0.035),
      color: "#2e8f7b",
      position: [0.42, 0.17, 0],
    },
    {
      geometry: rbox(0.95, 0.34, 0.11, 0.035),
      color: "#2e8f7b",
      position: [0, 0.17, -0.54],
    },
    // Rounded arch posts & smooth overhead header beam
    {
      geometry: cyl(0.05, 0.055, 0.68, 10),
      color: "#226e5e",
      position: [-0.42, 0.5, 0.44],
    },
    {
      geometry: cyl(0.05, 0.055, 0.68, 10),
      color: "#226e5e",
      position: [0.42, 0.5, 0.44],
    },
    {
      geometry: rbox(1.04, 0.16, 0.34, 0.05),
      color: "#329e88",
      position: [0, 0.8, 0.44],
    },
    {
      geometry: rbox(0.74, 0.11, 0.06, 0.02),
      color: "#1c62bd",
      position: [0, 0.81, 0.61],
    },
  ];
  const glow: ClayPart[] = [
    // Classic glowing white glass globe lamps atop the metro pillars (exact reference look!)
    {
      geometry: sph(0.095, 12, 10),
      color: "#fff8d6",
      position: [-0.42, 0.95, 0.44],
    },
    {
      geometry: sph(0.095, 12, 10),
      color: "#fff8d6",
      position: [0.42, 0.95, 0.44],
    },
    {
      geometry: rbox(0.28, 0.06, 0.03, 0.01),
      color: "#fff2a8",
      position: [0, 0.81, 0.635],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/** Cute rounded street vendor cart (Xe Banh Mi / Hotdog / Ca Phe) with scalloped striped canopy! */
export function addClayStreetCart(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  stripeColor = "#e0483a",
  variant: "cart" | "kiosk" = "cart",
  scale = 0.86,
) {
  addGroundAO(c, x, y, z, 0.46 * scale, 0.34 * scale, rotY, false);
  if (variant === "kiosk") {
    // Cozy blue-roofed Saigon newsstand / cafe kiosk (matches reference blue kiosk!)
    const solid: ClayPart[] = [
      {
        geometry: rbox(0.86, 0.58, 0.64, 0.06),
        color: "#f5ebd8",
        position: [0, 0.29, 0],
      },
      {
        geometry: rbox(0.96, 0.14, 0.76, 0.05),
        color: "#3e82bd",
        position: [0, 0.64, 0],
      },
      {
        geometry: rbox(0.88, 0.06, 0.18, 0.02),
        color: "#a86b38",
        position: [0, 0.32, 0.35],
      },
      // Striped blue-white awning
      ...[-0.3, -0.15, 0, 0.15, 0.3].map((px, i) => ({
        geometry: rbox(0.155, 0.055, 0.32, 0.018),
        color: i % 2 === 0 ? "#3e82bd" : "#fffaf0",
        position: [px, 0.54, 0.42] as Vec3,
        rotation: [0.34, 0, 0] as Vec3,
      })),
    ];
    const glow: ClayPart[] = [
      {
        geometry: rbox(0.58, 0.22, 0.05, 0.02),
        color: "#ffdf94",
        position: [0, 0.44, 0.31],
      },
    ];
    pushClay(c.solid, solid, x, y, z, rotY, scale);
    pushClay(c.glow, glow, x, y, z, rotY, scale);
    return;
  }
  const solid: ClayPart[] = [
    {
      geometry: rbox(0.76, 0.34, 0.44, 0.06),
      color: "#f7ecd5",
      position: [0, 0.22, 0],
    },
    {
      geometry: rbox(0.84, 0.06, 0.52, 0.025),
      color: "#b5723c",
      position: [0, 0.41, 0],
    },
    // Two cute chunky cart wheels!
    ...[-0.24, 0.24].map((wx) => ({
      geometry: cyl(0.11, 0.11, 0.06, 12),
      color: "#384048",
      position: [wx, 0.11, 0.23] as Vec3,
      rotation: [Math.PI / 2, 0, 0] as Vec3,
    })),
    ...[-0.32, 0.32].flatMap((px) =>
      [-0.17, 0.17].map((pz) => ({
        geometry: cyl(0.02, 0.02, 0.42, 8),
        color: "#694a33",
        position: [px, 0.62, pz] as Vec3,
      })),
    ),
    ...[-0.3, -0.15, 0, 0.15, 0.3].map((px, i) => ({
      geometry: rbox(0.155, 0.055, 0.64, 0.02),
      color: i % 2 === 0 ? stripeColor : "#fffaf0",
      position: [px, 0.84, 0.02] as Vec3,
      rotation: [0.16, 0, 0] as Vec3,
    })),
    // Iconic tiny red & blue Saigon plastic sidewalk stools
    {
      geometry: rbox(0.13, 0.13, 0.13, 0.03),
      color: "#2f7ad6",
      position: [-0.24, 0.065, 0.42],
    },
    {
      geometry: rbox(0.13, 0.13, 0.13, 0.03),
      color: "#d93d32",
      position: [0.22, 0.065, 0.42],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
}

/**
 * Hero Focal Prop: Oversized rounded purple-and-gold Saigon Treasury Vault Safe
 * surrounded by overflowing beveled stacks of colorful banknotes & shimmering gold coins!
 */
export function addTreasuryVaultProp(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.82,
) {
  addGroundAO(c, x, y, z, 0.95 * scale, 0.85 * scale, rotY);
  const solid: ClayPart[] = [
    // Oversized chunky rounded purple vault body
    {
      geometry: rbox(0.88, 0.82, 0.78, 0.14),
      color: "#9c47b8",
      position: [0, 0.44, 0],
    },
    // Golden vault rim frame & corner feet
    {
      geometry: rbox(0.76, 0.7, 0.09, 0.08),
      color: "#f5c742",
      position: [0, 0.44, 0.37],
    },
    {
      geometry: rbox(0.64, 0.58, 0.08, 0.06),
      color: "#b65cd4",
      position: [0, 0.44, 0.4],
    },
    // Chunky golden combination wheel & spokes
    {
      geometry: cyl(0.18, 0.18, 0.07, 16),
      color: "#ffd859",
      position: [0.02, 0.44, 0.45],
      rotation: [Math.PI / 2, 0, 0],
    },
    {
      geometry: rbox(0.32, 0.055, 0.05, 0.02),
      color: "#e39f24",
      position: [0.02, 0.44, 0.49],
    },
    {
      geometry: rbox(0.055, 0.32, 0.05, 0.02),
      color: "#e39f24",
      position: [0.02, 0.44, 0.49],
    },
    // Heavy gold side hinges
    {
      geometry: cyl(0.045, 0.045, 0.16, 10),
      color: "#f5c742",
      position: [-0.39, 0.62, 0.38],
    },
    {
      geometry: cyl(0.045, 0.045, 0.16, 10),
      color: "#f5c742",
      position: [-0.39, 0.26, 0.38],
    },
    // Glittering mound of gold coins spilling out on the left
    {
      geometry: sph(0.34, 14, 10),
      color: "#f5be2e",
      position: [-0.58, 0.18, 0.2],
      scale: [1.1, 0.75, 1.0],
    },
    {
      geometry: sph(0.24, 12, 8),
      color: "#ffd859",
      position: [-0.46, 0.34, 0.16],
    },
    // Colorful stacked banknote bundles spilling around the vault!
    ...[
      [0.54, 0.08, 0.22, 0.3, "#6cd17e"],
      [0.52, 0.16, 0.24, 0.15, "#f285b2"],
      [0.64, 0.08, -0.05, -0.4, "#67bdf0"],
      [0.44, 0.08, 0.48, 0.7, "#ffe066"],
      [-0.25, 0.08, 0.56, -0.25, "#6cd17e"],
    ].map(([bx, by, bz, r, col]) => ({
      geometry: rbox(0.32, 0.085, 0.17, 0.02),
      color: col as string,
      position: [bx as number, by as number, bz as number] as Vec3,
      rotation: [0, r as number, 0] as Vec3,
    })),
  ];
  const glow: ClayPart[] = [
    {
      geometry: sph(0.08, 10, 8),
      color: "#fff3a6",
      position: [-0.46, 0.56, 0.16],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/**
 * Hero Focal Prop: Chunky chibi dark-teal armored bank cash transport truck
 * parked right beside the GO stairs (soft rounded fenders, 4 chunky wheels, beacon!).
 */
export function addArmoredCashTruck(
  c: ClayCollector,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.82,
) {
  addGroundAO(c, x, y, z, 0.42 * scale, 0.64 * scale, rotY, false);
  const solid: ClayPart[] = [
    // Main rounded dark-teal armored cargo body
    {
      geometry: rbox(0.62, 0.5, 0.86, 0.11),
      color: "#2d6f7a",
      position: [0, 0.37, -0.08],
    },
    // Pale roof cap + champagne gold side stripe
    {
      geometry: rbox(0.56, 0.08, 0.78, 0.03),
      color: "#4e9aa6",
      position: [0, 0.62, -0.08],
    },
    {
      geometry: rbox(0.64, 0.075, 0.8, 0.02),
      color: "#f2c64b",
      position: [0, 0.34, -0.08],
    },
    // Rounded protruding chibi front hood & bumper
    {
      geometry: rbox(0.56, 0.28, 0.34, 0.09),
      color: "#36808c",
      position: [0, 0.26, 0.42],
    },
    {
      geometry: rbox(0.6, 0.09, 0.1, 0.035),
      color: "#ced9e0",
      position: [0, 0.16, 0.59],
    },
    // 4 chunky rounded rubber tires + silver hubcaps!
    ...[-0.31, 0.31].flatMap((wx) =>
      [-0.3, 0.34].map((wz) => ({
        geometry: cyl(0.13, 0.13, 0.09, 14),
        color: "#2b333a",
        position: [wx, 0.13, wz] as Vec3,
        rotation: [0, 0, Math.PI / 2] as Vec3,
      })),
    ),
    ...[-0.34, 0.34].flatMap((wx) =>
      [-0.3, 0.34].map((wz) => ({
        geometry: cyl(0.065, 0.065, 0.05, 12),
        color: "#dce4ea",
        position: [wx, 0.13, wz] as Vec3,
        rotation: [0, 0, Math.PI / 2] as Vec3,
      })),
    ),
  ];
  const glass: ClayPart[] = [
    {
      geometry: rbox(0.48, 0.2, 0.07, 0.025),
      color: "#7cc8e8",
      position: [0, 0.45, 0.36],
    },
  ];
  const glow: ClayPart[] = [
    {
      geometry: sph(0.055, 10, 8),
      color: "#fff4b8",
      position: [-0.2, 0.24, 0.58],
    },
    {
      geometry: sph(0.055, 10, 8),
      color: "#fff4b8",
      position: [0.2, 0.24, 0.58],
    },
    {
      geometry: cyl(0.065, 0.075, 0.09, 10),
      color: "#ffbf47",
      position: [0, 0.69, 0.12],
    },
  ];
  pushClay(c.solid, solid, x, y, z, rotY, scale);
  pushClay(c.glass, glass, x, y, z, rotY, scale);
  pushClay(c.glow, glow, x, y, z, rotY, scale);
}

/**
 * Sculpted rounded toy/chibi vehicle templates for animated traffic (taxis, sedans, buses):
 * Returns 4 normalized local geometries (+X = forward, y = 0 at asphalt) so InstancedMesh
 * renders real wheels, beveled curved bodies, tinted glass cabins, roof signs & headlights!
 */
export function buildChibiVehicleMeshParts(isBus: boolean): {
  body: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  lights: THREE.BufferGeometry;
} {
  const mergeParts = (
    items: readonly {
      geo: THREE.BufferGeometry;
      pos?: Vec3;
      rot?: Vec3;
      col?: string;
    }[],
  ) => {
    const out: THREE.BufferGeometry[] = [];
    for (const item of items) {
      const g = item.geo.index ? item.geo.toNonIndexed() : item.geo.clone();
      if (item.rot) {
        const m = new THREE.Matrix4().makeRotationFromEuler(
          new THREE.Euler(item.rot[0], item.rot[1], item.rot[2]),
        );
        g.applyMatrix4(m);
      }
      if (item.pos) g.translate(item.pos[0], item.pos[1], item.pos[2]);
      if (item.col) {
        const c = new THREE.Color(item.col);
        const count = g.getAttribute("position").count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          colors[i * 3] = c.r;
          colors[i * 3 + 1] = c.g;
          colors[i * 3 + 2] = c.b;
        }
        g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      }
      g.computeVertexNormals();
      out.push(g);
    }
    // Concatenate non-indexed geometries cleanly
    let totalVerts = 0;
    const hasColor = out.every((g) => Boolean(g.getAttribute("color")));
    for (const g of out) totalVerts += g.getAttribute("position").count;
    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const colArr = hasColor ? new Float32Array(totalVerts * 3) : null;
    let offset = 0;
    for (const g of out) {
      const p = g.getAttribute("position") as THREE.BufferAttribute;
      const n = g.getAttribute("normal") as THREE.BufferAttribute;
      posArr.set(p.array as Float32Array, offset * 3);
      normArr.set(n.array as Float32Array, offset * 3);
      if (colArr) {
        const c = g.getAttribute("color") as THREE.BufferAttribute;
        colArr.set(c.array as Float32Array, offset * 3);
      }
      offset += p.count;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(normArr, 3));
    if (colArr)
      merged.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
    return merged;
  };

  if (isBus) {
    return {
      body: mergeParts([
        { geo: rbox(1.16, 0.42, 0.46, 0.095, 2), pos: [0, 0.29, 0] },
      ]),
      trim: mergeParts([
        // 4 real chunky tires + hubcaps + bumpers + roof AC unit
        ...[-0.34, 0.34].flatMap((wx) =>
          [-0.22, 0.22].flatMap((wz) => [
            {
              geo: cyl(0.095, 0.095, 0.06, 12),
              pos: [wx, 0.095, wz] as Vec3,
              rot: [Math.PI / 2, 0, 0] as Vec3,
              col: "#293138",
            },
            {
              geo: cyl(0.048, 0.048, 0.068, 10),
              pos: [wx, 0.095, wz] as Vec3,
              rot: [Math.PI / 2, 0, 0] as Vec3,
              col: "#dbe3e8",
            },
          ]),
        ),
        {
          geo: rbox(0.08, 0.075, 0.44, 0.025),
          pos: [0.57, 0.14, 0],
          col: "#d5dfe6",
        },
        {
          geo: rbox(0.08, 0.075, 0.44, 0.025),
          pos: [-0.57, 0.14, 0],
          col: "#d5dfe6",
        },
        {
          geo: rbox(0.46, 0.07, 0.28, 0.025),
          pos: [-0.06, 0.52, 0],
          col: "#eef4f8",
        },
      ]),
      glass: mergeParts([
        {
          geo: rbox(0.06, 0.18, 0.38, 0.02),
          pos: [0.56, 0.35, 0],
          col: "#7ac6e8",
        },
        {
          geo: rbox(0.88, 0.16, 0.48, 0.02),
          pos: [-0.02, 0.35, 0],
          col: "#5da6cc",
        },
      ]),
      lights: mergeParts([
        { geo: sph(0.038, 8, 6), pos: [0.58, 0.2, -0.14], col: "#fff4bd" },
        { geo: sph(0.038, 8, 6), pos: [0.58, 0.2, 0.14], col: "#fff4bd" },
        {
          geo: rbox(0.03, 0.05, 0.09, 0.01),
          pos: [-0.58, 0.2, -0.14],
          col: "#eb4438",
        },
        {
          geo: rbox(0.03, 0.05, 0.09, 0.01),
          pos: [-0.58, 0.2, 0.14],
          col: "#eb4438",
        },
      ]),
    };
  }

  // Adorable rounded chibi toy taxi / sedan (inspired directly by reference yellow cabs!)
  return {
    body: mergeParts([
      // Soft-rounded bulbous lower car body
      { geo: rbox(0.74, 0.19, 0.4, 0.075, 2), pos: [0, 0.165, 0] },
      // Plush rounded cabin top offset slightly toward the rear for cute hatchback proportions
      { geo: rbox(0.42, 0.17, 0.34, 0.07, 2), pos: [-0.04, 0.305, 0] },
    ]),
    trim: mergeParts([
      // 4 chunky black rubber tires + bright silver wheel hubcaps!
      ...[-0.21, 0.21].flatMap((wx) =>
        [-0.19, 0.19].flatMap((wz) => [
          {
            geo: cyl(0.085, 0.085, 0.06, 12),
            pos: [wx, 0.085, wz] as Vec3,
            rot: [Math.PI / 2, 0, 0] as Vec3,
            col: "#283038",
          },
          {
            geo: cyl(0.044, 0.044, 0.068, 10),
            pos: [wx, 0.085, wz] as Vec3,
            rot: [Math.PI / 2, 0, 0] as Vec3,
            col: "#e2e8ed",
          },
        ]),
      ),
      // Smooth rounded chrome front & rear bumpers
      {
        geo: rbox(0.07, 0.06, 0.36, 0.025),
        pos: [0.36, 0.11, 0],
        col: "#d5dfe6",
      },
      {
        geo: rbox(0.07, 0.06, 0.36, 0.025),
        pos: [-0.36, 0.11, 0],
        col: "#d5dfe6",
      },
      // Cute rooftop taxi sign pill!
      {
        geo: rbox(0.09, 0.055, 0.15, 0.02),
        pos: [-0.03, 0.41, 0],
        col: "#fff6cc",
      },
    ]),
    glass: mergeParts([
      // Recessed glossy dark-sky windshield, rear window & side cabin windows
      {
        geo: rbox(0.05, 0.12, 0.28, 0.018),
        pos: [0.16, 0.3, 0],
        rot: [0, 0, 0.24],
        col: "#5fa9cf",
      },
      {
        geo: rbox(0.05, 0.11, 0.28, 0.018),
        pos: [-0.24, 0.3, 0],
        rot: [0, 0, -0.22],
        col: "#4d8eb3",
      },
      {
        geo: rbox(0.3, 0.105, 0.355, 0.018),
        pos: [-0.04, 0.305, 0],
        col: "#5498bd",
      },
    ]),
    lights: mergeParts([
      // Warm round headlights + ruby taillights
      { geo: sph(0.036, 8, 6), pos: [0.365, 0.18, -0.12], col: "#fff4bd" },
      { geo: sph(0.036, 8, 6), pos: [0.365, 0.18, 0.12], col: "#fff4bd" },
      {
        geo: rbox(0.03, 0.042, 0.08, 0.012),
        pos: [-0.365, 0.18, -0.12],
        col: "#eb4438",
      },
      {
        geo: rbox(0.03, 0.042, 0.08, 0.012),
        pos: [-0.365, 0.18, 0.12],
        col: "#eb4438",
      },
    ]),
  };
}
