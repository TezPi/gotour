import * as THREE from "three";
import type { Appearance } from "../../shared/protocol/index.js";
import { CLASSIC_SKINS, type Skin } from "../characters/skins.js";
import type { Vec3 } from "./board-layout.js";
import { bake } from "./Landmarks.js";

type Part = {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
};

/** Vinyl body, polished metal and unlit glowing accents, one mesh each. */
export type CharacterMeshes = {
  limbs?: {
    legL: THREE.BufferGeometry;
    legR: THREE.BufferGeometry;
    armL: THREE.BufferGeometry;
    armR: THREE.BufferGeometry;
    metal: THREE.BufferGeometry | null;
    glow: THREE.BufferGeometry | null;
  };
  body: THREE.BufferGeometry;
  metallic: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
};

const PI = Math.PI;
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (rt: number, rb: number, h: number, s = 16) =>
  new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r: number, h: number, s = 16) => new THREE.ConeGeometry(r, h, s);
const sph = (r: number, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const cap = (r: number, len: number) =>
  new THREE.CapsuleGeometry(r, len, 6, 12);
const torus = (r: number, tube: number, arc = PI * 2, s = 20) =>
  new THREE.TorusGeometry(r, tube, 8, s, arc);
/** A dome over +Y down to `theta`, for hair, helmets and hats. */
const dome = (r: number, theta: number, w = 22) =>
  new THREE.SphereGeometry(r, w, 12, 0, PI * 2, 0, theta);

// Chibi proportions: a big head on a short body standing on the plinth collar.
export const HIP = 0.155;
export const SHOULDER = 0.252;
const HEAD_Y = 0.372;
const HEAD_R = 0.104;
const HAT_Y = HEAD_Y + HEAD_R * 0.8;
const DARK = "#1b2430";
const WOOD = "#7a4b2a";

function bakeOrNull(parts: readonly Part[]) {
  return parts.length ? bake(parts) : null;
}

/** Builds one dressed character; the plinth in the seat colour is separate. */
export function buildCharacterGeometry(
  appearance: Appearance,
  articulate = false,
): CharacterMeshes {
  const skin = CLASSIC_SKINS[appearance.skin] ?? CLASSIC_SKINS[0];
  const female = appearance.gender === "female";
  const c = skin.colors;
  const body: Part[] = [];
  const metal: Part[] = [];
  const glow: Part[] = [];
  const b = (
    geometry: THREE.BufferGeometry,
    color: string,
    position?: Vec3,
    rotation?: Vec3,
    scale?: Vec3,
  ) => body.push({ geometry, color, position, rotation, scale });
  const m = (
    geometry: THREE.BufferGeometry,
    color: string,
    position?: Vec3,
    rotation?: Vec3,
    scale?: Vec3,
  ) => metal.push({ geometry, color, position, rotation, scale });
  const g = (
    geometry: THREE.BufferGeometry,
    color: string,
    position?: Vec3,
    rotation?: Vec3,
    scale?: Vec3,
  ) => glow.push({ geometry, color, position, rotation, scale });

  const coversHead = skin.hat === "helmet" || skin.hat === "knight";
  const shoulder = female ? 0.07 : 0.08;
  // The prop hand: raised slightly forward on the right.
  const hand: Vec3 = [shoulder + 0.026, 0.235, 0.078];
  const at = (x: number, y: number, z: number): Vec3 => [
    hand[0] + x,
    hand[1] + y,
    hand[2] + z,
  ];

  // Keep the flat portrait bake. On the board, pivot shoes at the hip
  // and sleeves at the shoulder, including the prop in the right hand.
  const legL: Part[] = [],
    legR: Part[] = [],
    armL: Part[] = [],
    armR: Part[] = [],
    propMetal: Part[] = [],
    propGlow: Part[] = [];
  const collect =
    (pieces: Part[]): Add =>
    (geometry, color, position, rotation, scale) => {
      pieces.push({ geometry, color, position, rotation, scale });
    };
  const split = (left: Part[], right: Part[], fallback: Add): Add => {
    if (!articulate) return fallback;
    const l = collect(left),
      r = collect(right);
    return (geometry, color, position, rotation, scale) => {
      const x = position?.[0] ?? 0;
      (x === 0 ? fallback : x < 0 ? l : r)(
        geometry,
        color,
        position,
        rotation,
        scale,
      );
    };
  };
  buildLowerBody(skin, female, split(legL, legR, b), split(legL, legR, m));
  buildTorso(skin, female, b, m, g);
  buildArms(
    skin,
    female,
    shoulder,
    hand,
    split(armL, armR, b),
    split(armL, armR, m),
  );
  b(cyl(0.034, 0.038, 0.04, 12), c.skin, [0, HEAD_Y - 0.09, 0]);
  if (!coversHead) {
    buildHead(skin, female, b);
    buildHair(skin, female, b);
    buildFace(skin, female, b, m, g);
  }
  buildHat(skin, b, m, g);
  buildBack(skin, b, m, g);
  if (articulate)
    buildProp(skin, at, collect(armR), collect(propMetal), collect(propGlow));
  else buildProp(skin, at, b, m, g);

  return {
    limbs: articulate
      ? {
          legL: bake(legL).translate(0, -HIP, 0),
          legR: bake(legR).translate(0, -HIP, 0),
          armL: bake(armL).translate(0, -SHOULDER, 0),
          armR: bake(armR).translate(0, -SHOULDER, 0),
          metal: bakeOrNull(propMetal)?.translate(0, -SHOULDER, 0) ?? null,
          glow: bakeOrNull(propGlow)?.translate(0, -SHOULDER, 0) ?? null,
        }
      : undefined,
    body: bake(body),
    metallic: bakeOrNull(metal),
    glow: bakeOrNull(glow),
  };
}

type Add = (
  geometry: THREE.BufferGeometry,
  color: string,
  position?: Vec3,
  rotation?: Vec3,
  scale?: Vec3,
) => void;

function buildHead(skin: Skin, female: boolean, b: Add) {
  const tone = skin.colors.skin;
  b(sph(HEAD_R, 24, 18), tone, [0, HEAD_Y, 0], undefined, [1.03, 0.97, 0.98]);
  for (const x of [-1, 1])
    b(sph(0.022, 10, 8), tone, [x * HEAD_R * 0.97, HEAD_Y - 0.008, -0.004]);
  // Nose
  b(sph(0.012, 8, 6), tone, [0, HEAD_Y - 0.012, HEAD_R * 0.95]);
  // Eyes with a bright catchlight; female eyes are larger with lashes.
  const eye = female ? 0.02 : 0.017;
  for (const x of [-0.036, 0.036]) {
    b(
      sph(eye, 10, 10),
      DARK,
      [x, HEAD_Y + 0.008, HEAD_R * 0.86],
      undefined,
      [0.88, 1.18, 0.6],
    );
    b(sph(eye * 0.36, 6, 6), "#ffffff", [
      x + 0.006,
      HEAD_Y + 0.017,
      HEAD_R * 0.93,
    ]);
    if (female)
      b(
        box(0.012, 0.004, 0.006),
        DARK,
        [x + Math.sign(x) * 0.017, HEAD_Y + 0.026, HEAD_R * 0.86],
        [0, 0, Math.sign(x) * 0.5],
      );
    // Brows follow the hair colour
    b(
      box(0.024, 0.006, 0.008),
      skin.colors.hair,
      [x, HEAD_Y + (female ? 0.038 : 0.034), HEAD_R * 0.88],
      [0.1, 0, -Math.sign(x) * (female ? 0.12 : 0.04)],
    );
  }
  // Smile: the lower half of a thin ring
  b(
    torus(0.016, 0.0042, PI, 12),
    female ? "#d9576b" : "#8a3b34",
    [0, HEAD_Y - 0.036, HEAD_R * 0.9],
    [0.2, 0, PI],
  );
  for (const x of [-0.06, 0.06])
    b(
      sph(0.016, 8, 6),
      female ? "#ff9aa8" : "#f4a08f",
      [x, HEAD_Y - 0.018, HEAD_R * 0.8],
      undefined,
      [1.2, 0.7, 0.45],
    );
}

/** A hair cap tilted back so the forehead stays open and the nape covered. */
function hairCap(b: Add, color: string, theta = PI * 0.58, grow = 1.07) {
  b(
    dome(HEAD_R * grow, theta),
    color,
    [0, HEAD_Y + 0.004, -0.006],
    [-0.42, 0, 0],
  );
}

function buildHair(skin: Skin, female: boolean, b: Add) {
  const color = skin.colors.hair;
  const hidden = skin.hat === "nemes";
  if (hidden) return;
  if (!female) {
    switch (skin.hair.male) {
      case "short":
        hairCap(b, color);
        break;
      case "slick":
        hairCap(b, color, PI * 0.56, 1.06);
        b(
          sph(0.05, 10, 8),
          color,
          [0.03, HEAD_Y + 0.08, 0.05],
          undefined,
          [1.3, 0.5, 0.8],
        );
        break;
      case "spiky":
        hairCap(b, color);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * PI * 2;
          b(
            cone(0.026, 0.07, 6),
            color,
            [Math.cos(a) * 0.05, HEAD_Y + 0.09, Math.sin(a) * 0.05 - 0.01],
            [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6],
          );
        }
        break;
      case "curly":
        hairCap(b, color);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * PI * 2;
          b(sph(0.03, 8, 6), color, [
            Math.cos(a) * 0.075,
            HEAD_Y + 0.06 + (i % 2) * 0.012,
            Math.sin(a) * 0.075 - 0.012,
          ]);
        }
        break;
      case "mohawk":
        hairCap(b, color, PI * 0.5, 1.02);
        for (let i = 0; i < 5; i++)
          b(
            cone(0.022, 0.08, 6),
            color,
            [0, HEAD_Y + 0.1 - Math.abs(i - 2) * 0.008, 0.06 - i * 0.032],
            [-0.2 + i * 0.1, 0, 0],
          );
        break;
    }
    return;
  }
  hairCap(b, color, PI * 0.6, 1.08);
  // Side-swept bangs
  b(
    sph(0.05, 12, 8),
    color,
    [-0.03, HEAD_Y + 0.07, 0.06],
    [0, 0, 0.4],
    [1.4, 0.55, 0.7],
  );
  switch (skin.hair.female) {
    case "long":
      b(
        cap(0.07, 0.07),
        color,
        [0, HEAD_Y - 0.07, -0.06],
        undefined,
        [1.35, 1, 0.55],
      );
      break;
    case "bob":
      b(
        dome(HEAD_R * 1.14, PI * 0.72),
        color,
        [0, HEAD_Y + 0.004, -0.01],
        [-0.3, 0, 0],
      );
      break;
    case "bun":
      b(sph(0.044, 12, 10), color, [0, HEAD_Y + 0.085, -0.075]);
      break;
    case "ponytail":
      b(sph(0.03, 10, 8), color, [0, HEAD_Y + 0.05, -0.1]);
      b(cap(0.03, 0.1), color, [0, HEAD_Y - 0.03, -0.125], [0.25, 0, 0]);
      break;
    case "twintails":
      for (const side of [-1, 1])
        b(
          cap(0.036, 0.1),
          color,
          [side * 0.118, HEAD_Y - 0.02, -0.03],
          [0.15, 0, side * 0.35],
        );
      break;
    case "braids":
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++)
          b(sph(0.022 - i * 0.002, 8, 6), color, [
            side * (0.085 + i * 0.004),
            HEAD_Y - 0.05 - i * 0.032,
            0.03,
          ]);
      break;
  }
}

function buildFace(skin: Skin, female: boolean, b: Add, m: Add, g: Add) {
  const z = HEAD_R * 0.94;
  const facial = skin.colors.hair;
  switch (skin.face) {
    case "mustache":
      if (female) break;
      for (const x of [-0.024, 0.024])
        b(
          sph(0.022, 8, 6),
          facial,
          [x, HEAD_Y - 0.03, z],
          [0, 0, Math.sign(x) * 0.3],
          [1.45, 0.5, 0.6],
        );
      break;
    case "beard":
      if (female) break;
      b(
        sph(0.07, 12, 10),
        facial,
        [0, HEAD_Y - 0.06, 0.05],
        undefined,
        [1.15, 0.8, 0.75],
      );
      break;
    case "glasses":
      for (const x of [-0.036, 0.036])
        m(torus(0.022, 0.004, PI * 2, 16), "#3a3f48", [x, HEAD_Y + 0.008, z]);
      m(box(0.03, 0.004, 0.004), "#3a3f48", [0, HEAD_Y + 0.012, z]);
      break;
    case "shades":
      for (const x of [-0.036, 0.036])
        b(box(0.046, 0.026, 0.01), "#111318", [x, HEAD_Y + 0.008, z]);
      b(box(0.03, 0.006, 0.008), "#111318", [0, HEAD_Y + 0.014, z]);
      break;
    case "eyepatch":
      b(
        cyl(0.022, 0.022, 0.008, 14),
        "#111318",
        [0.036, HEAD_Y + 0.008, z],
        [PI / 2, 0, 0],
      );
      b(
        torus(HEAD_R * 1.02, 0.003, PI * 2, 24),
        "#111318",
        [0, HEAD_Y + 0.03, 0],
        [PI / 2 - 0.25, 0, 0],
      );
      break;
    case "visor":
      g(box(0.13, 0.026, 0.02), skin.colors.trim, [0, HEAD_Y + 0.01, z]);
      break;
    case "none":
      break;
  }
  if (skin.hat === "bandana")
    b(
      sph(0.08, 14, 10),
      skin.colors.main,
      [0, HEAD_Y - 0.04, 0.03],
      undefined,
      [1.15, 0.62, 0.95],
    );
}

function buildLowerBody(skin: Skin, female: boolean, b: Add, m: Add) {
  const c = skin.colors;
  const boots = "#232831";
  const legs = (color: string, shoe = boots, short = false) => {
    for (const x of [-0.038, 0.038]) {
      b(cyl(0.027, 0.025, 0.072, 12), color, [x, 0.124, 0]);
      if (short) b(cyl(0.021, 0.02, 0.04, 10), c.skin, [x, 0.11, 0]);
      b(
        sph(0.031, 10, 8),
        shoe,
        [x, 0.088, 0.012],
        undefined,
        [0.95, 0.62, 1.35],
      );
    }
  };
  const skirt = (color: string, length: number, flare = 0.108) => {
    b(cone(flare, length, 22), color, [0, 0.17 - length / 2 + 0.045, 0]);
    for (const x of [-0.034, 0.034]) {
      b(cyl(0.019, 0.017, 0.06, 10), c.skin, [x, 0.11, 0]);
      b(sph(0.026, 10, 8), boots, [x, 0.085, 0.01], undefined, [0.9, 0.6, 1.3]);
    }
  };
  switch (skin.torso) {
    case "robe":
      // Lift the hem just above the shoes so the stride reads at board scale.
      legs(c.lower);
      b(cyl(0.064, 0.114, 0.163, 22), c.main, [0, 0.191, 0]);
      b(torus(0.111, 0.01, PI * 2, 24), c.trim, [0, 0.114, 0], [PI / 2, 0, 0]);
      return;
    case "aodai":
      legs(c.lower, "#3a2a20");
      b(box(0.1, 0.16, 0.014), c.main, [0, 0.13, 0.066], [-0.12, 0, 0]);
      b(box(0.1, 0.16, 0.014), c.main, [0, 0.13, -0.066], [0.12, 0, 0]);
      return;
    case "kimono":
      if (female) skirt(c.lower, 0.15, 0.104);
      else {
        b(cyl(0.07, 0.1, 0.1, 18), c.lower, [0, 0.13, 0]);
        legs(c.lower);
      }
      return;
    case "spacesuit":
      for (const x of [-0.04, 0.04]) {
        b(cyl(0.032, 0.03, 0.078, 12), c.lower, [x, 0.124, 0]);
        b(
          sph(0.035, 10, 8),
          c.trim,
          [x, 0.09, 0.01],
          undefined,
          [1, 0.62, 1.3],
        );
      }
      return;
    case "armor":
      for (const x of [-0.038, 0.038]) {
        m(cyl(0.029, 0.027, 0.074, 12), c.metal, [x, 0.124, 0]);
        m(
          sph(0.032, 10, 8),
          c.lower,
          [x, 0.088, 0.012],
          undefined,
          [0.95, 0.62, 1.35],
        );
      }
      if (female) skirt(c.trim, 0.06, 0.09);
      return;
    case "jersey":
      if (female) skirt(c.lower, 0.06, 0.09);
      else legs(c.lower, "#f4f4f4", true);
      return;
    case "overalls":
      legs(c.lower);
      return;
    case "tunic":
      skirt(c.main, 0.07, 0.1);
      if (!female) legs(c.lower);
      return;
    default:
      if (female) skirt(c.lower, 0.09);
      else legs(c.lower);
  }
}

function buildTorso(skin: Skin, female: boolean, b: Add, m: Add, g: Add) {
  const c = skin.colors;
  const top = female ? 0.058 : 0.07;
  const bottom = female ? 0.064 : 0.08;
  const y = female ? 0.228 : 0.216;
  const h = female ? 0.11 : 0.135;
  const front = top + 0.002;
  const plain = (color = c.main) =>
    b(cyl(top, bottom, h, 18), color, [0, y, 0]);
  switch (skin.torso) {
    case "suit":
      plain();
      b(box(0.046, 0.09, 0.02), c.trim, [0, 0.235, front - 0.004]);
      m(box(0.04, 0.016, 0.016), c.metal, [0, 0.27, front + 0.006]);
      if (!female)
        b(box(0.094, 0.08, 0.04), c.main, [0, 0.16, -0.054], [0.18, 0, 0]);
      break;
    case "jacket":
      plain();
      b(
        torus(top - 0.006, 0.014, PI * 2, 18),
        c.trim,
        [0, 0.278, 0],
        [PI / 2, 0, 0],
      );
      m(box(0.008, 0.1, 0.008), c.metal, [0, 0.22, front]);
      break;
    case "coat":
      b(cyl(top + 0.004, bottom + 0.016, 0.18, 18), c.main, [0, 0.196, 0]);
      b(torus(top, 0.013, PI * 2, 18), c.trim, [0, 0.28, 0], [PI / 2, 0, 0]);
      for (const x of [-0.024, 0.024])
        for (const by of [0.17, 0.205, 0.24])
          m(sph(0.009, 6, 6), c.metal, [x, by, front + 0.004]);
      break;
    case "robe":
      b(cyl(top, top + 0.006, 0.08, 18), c.main, [0, 0.245, 0]);
      b(
        torus(top + 0.004, 0.012, PI * 2, 18),
        c.trim,
        [0, 0.278, 0],
        [PI / 2, 0, 0],
      );
      m(cyl(top + 0.006, top + 0.01, 0.018, 18), c.metal, [0, 0.21, 0]);
      break;
    case "armor":
      m(cyl(top + 0.004, bottom, h, 18), c.main, [0, y, 0]);
      m(box(0.08, 0.07, 0.02), c.metal, [0, 0.235, front], [-0.08, 0, 0]);
      for (const x of [-1, 1])
        m(
          sph(0.036, 12, 8),
          c.metal,
          [x * (top + 0.012), 0.268, 0],
          undefined,
          [1, 0.7, 1],
        );
      b(cyl(bottom + 0.002, bottom + 0.004, 0.018, 18), c.trim, [0, 0.16, 0]);
      break;
    case "spacesuit":
      b(cyl(top + 0.008, bottom + 0.008, h + 0.01, 18), c.main, [0, y, 0]);
      b(
        torus(top + 0.002, 0.016, PI * 2, 18),
        c.trim,
        [0, 0.286, 0],
        [PI / 2, 0, 0],
      );
      b(box(0.07, 0.052, 0.026), "#d4dfeb", [0, 0.226, front + 0.008]);
      g(box(0.02, 0.014, 0.01), "#38d9ff", [-0.016, 0.234, front + 0.022]);
      g(box(0.02, 0.014, 0.01), "#ff6b52", [0.016, 0.234, front + 0.022]);
      break;
    case "apron":
      plain(c.trim);
      b(box(0.1, 0.13, 0.016), c.main, [0, 0.2, front - 0.002]);
      b(
        torus(top - 0.008, 0.014, PI * 2, 18),
        c.trim,
        [0, 0.278, 0],
        [PI / 2, 0, 0],
      );
      for (const x of [-0.022, 0.022])
        m(sph(0.008, 6, 6), c.metal, [x, 0.24, front + 0.008]);
      break;
    case "aodai":
      b(cyl(top - 0.004, top + 0.002, h, 18), c.main, [0, y + 0.004, 0]);
      b(cyl(0.04, 0.042, 0.026, 14), c.main, [0, 0.283, 0]);
      m(torus(0.041, 0.004, PI * 2, 16), c.trim, [0, 0.294, 0], [PI / 2, 0, 0]);
      m(
        box(0.006, 0.07, 0.006),
        c.trim,
        [0.03, 0.25, front - 0.004],
        [0, 0, 0.5],
      );
      break;
    case "kimono":
      plain();
      for (const side of [-1, 1])
        b(
          box(0.016, 0.11, 0.01),
          c.trim,
          [side * 0.016, 0.24, front],
          [0, 0, side * 0.42],
        );
      b(cyl(bottom + 0.004, bottom + 0.004, 0.032, 18), c.trim, [0, 0.172, 0]);
      break;
    case "jersey":
      plain();
      b(box(0.02, h - 0.01, 0.012), c.trim, [0, y, front]);
      b(
        torus(top - 0.01, 0.008, PI * 2, 16),
        c.trim,
        [0, 0.28, 0],
        [PI / 2, 0, 0],
      );
      break;
    case "hoodie":
      b(cyl(top + 0.006, bottom + 0.006, h, 18), c.main, [0, y, 0]);
      b(
        torus(0.05, 0.022, PI * 2, 18),
        c.main,
        [0, 0.282, -0.012],
        [PI / 2 - 0.3, 0, 0],
      );
      b(box(0.07, 0.034, 0.012), c.trim, [0, 0.18, front + 0.004]);
      for (const x of [-0.016, 0.016])
        b(cyl(0.003, 0.003, 0.05, 6), c.trim, [x, 0.25, front + 0.006]);
      break;
    case "labcoat":
      b(cyl(top + 0.004, bottom + 0.02, 0.19, 18), c.main, [0, 0.19, 0]);
      b(box(0.03, 0.08, 0.012), c.trim, [0, 0.24, front + 0.002]);
      b(box(0.03, 0.026, 0.01), "#e9edf3", [-0.04, 0.17, front + 0.008]);
      break;
    case "overalls":
      plain(c.trim);
      b(box(0.09, 0.08, 0.016), c.main, [0, 0.19, front - 0.002]);
      for (const x of [-0.034, 0.034]) {
        b(box(0.014, 0.08, 0.01), c.main, [x, 0.25, front - 0.006]);
        m(sph(0.008, 6, 6), c.metal, [x, 0.228, front + 0.008]);
      }
      break;
    case "tunic":
      plain();
      m(cyl(bottom + 0.004, bottom + 0.004, 0.016, 18), c.metal, [0, 0.165, 0]);
      break;
  }
  if (female && skin.torso !== "armor" && skin.torso !== "spacesuit")
    b(
      torus(top + 0.002, 0.007, PI * 2, 18),
      c.trim,
      [0, 0.18, 0],
      [PI / 2, 0, 0],
    );
}

function buildArms(
  skin: Skin,
  female: boolean,
  shoulder: number,
  hand: Vec3,
  b: Add,
  m: Add,
) {
  const c = skin.colors;
  const sleeve =
    skin.torso === "apron" || skin.torso === "overalls" ? c.trim : c.main;
  const r = female ? 0.02 : 0.023;
  const gloved = skin.torso === "spacesuit" || skin.torso === "armor";
  const handColor = gloved ? c.trim : c.skin;
  const arm = skin.torso === "armor" ? m : b;
  const wide = skin.torso === "kimono" || skin.torso === "robe";
  // Relaxed left arm
  arm(
    cap(wide ? r + 0.008 : r, 0.062),
    skin.torso === "armor" ? c.metal : sleeve,
    [-shoulder - 0.008, 0.218, 0.01],
    [0.14, 0, 0.34],
  );
  b(sph(r - 0.001, 10, 8), handColor, [-shoulder - 0.024, 0.172, 0.022]);
  // Right arm raised to hold the prop
  arm(
    cap(wide ? r + 0.008 : r, 0.062),
    skin.torso === "armor" ? c.metal : sleeve,
    [shoulder + 0.008, 0.232, 0.034],
    [-0.62, 0, -0.3],
  );
  b(sph(r - 0.001, 10, 8), handColor, hand);
}

function buildHat(skin: Skin, b: Add, m: Add, g: Add) {
  const c = skin.colors;
  const y = HAT_Y;
  switch (skin.hat) {
    case "none":
      return;
    case "tophat":
      b(cyl(0.122, 0.126, 0.018, 26), "#222933", [0, y, 0]);
      b(cyl(0.082, 0.074, 0.12, 22), "#28313d", [0, y + 0.068, 0]);
      m(cyl(0.079, 0.076, 0.024, 22), c.metal, [0, y + 0.02, 0]);
      return;
    case "peaked":
      b(
        cyl(0.11, 0.088, 0.058, 22),
        c.main,
        [0, y + 0.022, -0.004],
        [-0.08, 0, 0],
      );
      b(cyl(0.09, 0.09, 0.022, 22), c.lower, [0, y - 0.006, 0]);
      b(
        cyl(0.088, 0.098, 0.014, 18),
        DARK,
        [0, y - 0.014, 0.054],
        undefined,
        [1.05, 1, 0.65],
      );
      m(box(0.05, 0.018, 0.012), c.metal, [0, y + 0.02, 0.092]);
      return;
    case "crown":
      m(cyl(0.07, 0.06, 0.044, 22), c.metal, [0, y + 0.03, 0]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2 + PI / 2;
        m(cone(0.018, 0.046, 6), c.metal, [
          Math.cos(a) * 0.055,
          y + 0.07,
          Math.sin(a) * 0.055,
        ]);
      }
      g(sph(0.016, 10, 8), "#ff3b5c", [0, y + 0.032, 0.066]);
      return;
    case "fedora":
      b(cyl(0.136, 0.14, 0.016, 26), c.lower, [0, y, 0], [-0.08, 0, 0]);
      b(
        cyl(0.07, 0.088, 0.08, 20),
        c.lower,
        [0, y + 0.042, -0.004],
        [-0.08, 0, 0],
      );
      b(cyl(0.089, 0.09, 0.022, 20), c.main, [0, y + 0.014, -0.002]);
      return;
    case "toque":
      b(cyl(0.088, 0.082, 0.058, 20), "#ffffff", [0, y + 0.014, 0]);
      b(cyl(0.087, 0.087, 0.018, 20), c.trim, [0, y - 0.006, 0]);
      for (const x of [-0.042, 0.042])
        for (const z of [-0.036, 0.036])
          b(sph(0.054, 12, 10), "#ffffff", [x, y + 0.078, z]);
      b(sph(0.06, 12, 10), "#fffdf8", [0, y + 0.1, 0]);
      return;
    case "headphones":
      b(torus(HEAD_R * 1.08, 0.014, PI, 24), c.main, [0, HEAD_Y + 0.004, 0]);
      for (const x of [-1, 1])
        b(
          cyl(0.038, 0.038, 0.026, 16),
          c.trim,
          [x * HEAD_R * 1.05, HEAD_Y - 0.01, 0.006],
          [0, 0, PI / 2],
        );
      return;
    case "helmet":
      b(sph(0.12, 24, 18), c.main, [0, HEAD_Y, 0]);
      m(
        sph(0.1, 20, 16),
        c.metal,
        [0, HEAD_Y, 0.042],
        undefined,
        [1.02, 0.85, 0.82],
      );
      for (const x of [-1, 1])
        b(
          cyl(0.032, 0.032, 0.026, 14),
          c.trim,
          [x * 0.118, HEAD_Y, 0],
          [0, 0, PI / 2],
        );
      m(cyl(0.006, 0.008, 0.08, 8), SILVER_ANTENNA, [
        0.09,
        HEAD_Y + 0.1,
        -0.02,
      ]);
      g(sph(0.014, 8, 8), c.trim, [0.09, HEAD_Y + 0.145, -0.02]);
      return;
    case "knight":
      m(sph(0.116, 24, 18), c.metal, [0, HEAD_Y, 0]);
      b(box(0.1, 0.016, 0.02), "#14171d", [0, HEAD_Y + 0.008, 0.108]);
      b(box(0.012, 0.06, 0.02), "#14171d", [0, HEAD_Y - 0.03, 0.11]);
      b(cap(0.022, 0.07), c.trim, [0, HEAD_Y + 0.13, -0.02], [-0.6, 0, 0]);
      return;
    case "wizard":
      b(cyl(0.13, 0.134, 0.014, 26), c.main, [0, y, 0]);
      b(cone(0.08, 0.2, 20), c.main, [0, y + 0.1, -0.01], [-0.18, 0, 0]);
      b(cyl(0.08, 0.082, 0.018, 20), c.trim, [0, y + 0.012, 0]);
      g(sph(0.012, 8, 6), c.trim, [0.03, y + 0.08, 0.05]);
      g(sph(0.009, 8, 6), c.trim, [-0.03, y + 0.12, 0.03]);
      return;
    case "bandana":
      b(
        torus(HEAD_R * 1.02, 0.016, PI * 2, 24),
        c.trim,
        [0, HEAD_Y + 0.04, 0],
        [PI / 2 + 0.15, 0, 0],
      );
      for (const side of [-1, 1])
        b(
          box(0.016, 0.06, 0.008),
          c.trim,
          [side * 0.02, HEAD_Y, -0.11],
          [0.3, 0, side * 0.4],
        );
      return;
    case "headband":
      b(
        torus(HEAD_R * 1.02, 0.013, PI * 2, 24),
        c.trim,
        [0, HEAD_Y + 0.045, 0],
        [PI / 2 + 0.15, 0, 0],
      );
      return;
    case "nonla":
      b(cone(0.18, 0.095, 28), "#ead7a4", [0, y + 0.03, 0]);
      b(
        torus(0.176, 0.005, PI * 2, 28),
        c.trim,
        [0, y - 0.016, 0],
        [PI / 2, 0, 0],
      );
      b(
        torus(HEAD_R * 0.98, 0.003, PI, 16),
        c.trim,
        [0, HEAD_Y - 0.01, 0.02],
        [0, 0, PI],
      );
      return;
    case "flower":
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        b(sph(0.018, 8, 6), c.trim, [
          -0.085 + Math.cos(a) * 0.02,
          HEAD_Y + 0.06 + Math.sin(a) * 0.02,
          0.04,
        ]);
      }
      m(sph(0.012, 8, 6), c.metal, [-0.085, HEAD_Y + 0.06, 0.048]);
      return;
    case "hardhat":
      b(dome(0.112, PI / 2), c.main === "#ff8a1f" ? "#ffcc1f" : c.main, [
        0,
        y - 0.02,
        0,
      ]);
      b(cyl(0.13, 0.13, 0.01, 26), c.main === "#ff8a1f" ? "#ffcc1f" : c.main, [
        0,
        y - 0.02,
        0.012,
      ]);
      b(box(0.016, 0.04, 0.2), c.trim, [0, y + 0.07, 0]);
      return;
    case "cowboy":
      b(
        cyl(0.15, 0.15, 0.014, 26),
        "#a8743e",
        [0, y, 0],
        undefined,
        [1, 1, 0.9],
      );
      for (const side of [-1, 1])
        b(
          box(0.05, 0.012, 0.18),
          "#a8743e",
          [side * 0.13, y + 0.025, 0],
          [0, 0, side * 0.6],
        );
      b(cyl(0.07, 0.084, 0.08, 20), "#a8743e", [0, y + 0.044, 0]);
      b(cyl(0.085, 0.086, 0.018, 20), "#5a3a1e", [0, y + 0.014, 0]);
      return;
    case "pirate":
      b(cyl(0.13, 0.13, 0.03, 3), "#1f1b20", [0, y + 0.01, 0], [0, PI / 2, 0]);
      b(dome(0.09, PI / 2), "#1f1b20", [0, y + 0.01, 0]);
      m(sph(0.016, 8, 6), c.metal, [0, y + 0.05, 0.08]);
      return;
    case "santa":
      b(
        cone(0.088, 0.17, 20),
        c.main,
        [0.02, y + 0.07, -0.02],
        [-0.3, 0, -0.5],
      );
      b(torus(0.09, 0.022, PI * 2, 22), "#ffffff", [0, y, 0], [PI / 2, 0, 0]);
      b(sph(0.026, 10, 8), "#ffffff", [0.1, y + 0.12, -0.06]);
      return;
    case "halo":
      g(
        torus(0.075, 0.01, PI * 2, 28),
        c.metal,
        [0, y + 0.08, 0],
        [PI / 2, 0, 0],
      );
      return;
    case "horns":
      for (const side of [-1, 1])
        m(
          cone(0.022, 0.07, 10),
          c.metal,
          [side * 0.06, y + 0.03, 0.02],
          [0, 0, -side * 0.35],
        );
      return;
    case "beret":
      b(
        sph(0.1, 20, 10),
        c.main,
        [0.02, y + 0.012, 0],
        [0, 0, -0.2],
        [1.05, 0.35, 1],
      );
      b(cyl(0.006, 0.006, 0.02, 6), c.main, [0.02, y + 0.05, 0]);
      return;
    case "beanie":
      b(dome(HEAD_R * 1.1, PI * 0.5), c.main, [0, HEAD_Y + 0.012, 0]);
      b(
        torus(HEAD_R * 1.08, 0.016, PI * 2, 24),
        c.trim,
        [0, HEAD_Y + 0.02, 0],
        [PI / 2, 0, 0],
      );
      b(sph(0.028, 10, 8), c.trim, [0, HEAD_Y + 0.125, 0]);
      return;
    case "antenna":
      m(cyl(0.006, 0.008, 0.09, 8), c.metal, [0, y + 0.06, 0]);
      g(sph(0.018, 10, 8), c.trim, [0, y + 0.11, 0]);
      return;
    case "racing":
      b(
        dome(0.122, PI * 0.62),
        c.main,
        [0, HEAD_Y + 0.004, -0.012],
        [-0.35, 0, 0],
      );
      b(box(0.024, 0.02, 0.2), c.trim, [0, HEAD_Y + 0.12, -0.01], [-0.3, 0, 0]);
      return;
    case "tiara":
      m(
        torus(0.08, 0.006, PI, 20),
        c.metal,
        [0, y - 0.004, 0.012],
        [-0.25, 0, 0],
      );
      g(sph(0.014, 8, 6), c.trim, [0, y + 0.078, 0.03]);
      return;
    case "catears":
      for (const side of [-1, 1]) {
        b(
          cone(0.032, 0.06, 3),
          c.main,
          [side * 0.062, y + 0.03, 0],
          [0, 0, -side * 0.25],
        );
        b(
          cone(0.018, 0.034, 3),
          c.trim,
          [side * 0.062, y + 0.026, 0.012],
          [0, 0, -side * 0.25],
        );
      }
      return;
    case "nemes":
      b(
        dome(HEAD_R * 1.1, PI * 0.55),
        c.main,
        [0, HEAD_Y + 0.004, -0.006],
        [-0.2, 0, 0],
      );
      for (const side of [-1, 1]) {
        b(box(0.05, 0.13, 0.03), c.main, [side * 0.098, HEAD_Y - 0.06, 0.01]);
        for (let i = 0; i < 3; i++)
          b(box(0.052, 0.01, 0.032), c.trim, [
            side * 0.098,
            HEAD_Y - 0.02 - i * 0.04,
            0.01,
          ]);
      }
      m(cyl(0.012, 0.016, 0.04, 8), c.metal, [0, HEAD_Y + 0.09, 0.09]);
      return;
    case "viking":
      m(dome(HEAD_R * 1.1, PI * 0.5), c.trim, [0, HEAD_Y + 0.01, 0]);
      for (const side of [-1, 1])
        b(
          cone(0.022, 0.08, 10),
          "#f3ead2",
          [side * 0.115, HEAD_Y + 0.07, 0],
          [0, 0, -side * 0.9],
        );
      return;
  }
}

const SILVER_ANTENNA = "#d4e0eb";

function buildBack(skin: Skin, b: Add, m: Add, g: Add) {
  const c = skin.colors;
  switch (skin.back) {
    case "none":
      return;
    case "backpack":
      b(box(0.11, 0.115, 0.062), "#8f5426", [0, 0.225, -0.088]);
      b(
        cyl(0.024, 0.024, 0.115, 12),
        "#e6b84c",
        [0, 0.292, -0.088],
        [0, 0, PI / 2],
      );
      return;
    case "jetpack":
      m(box(0.12, 0.125, 0.066), c.main, [0, 0.23, -0.09]);
      for (const x of [-0.036, 0.036]) {
        b(cyl(0.02, 0.028, 0.055, 12), c.trim, [x, 0.165, -0.096]);
        g(cone(0.018, 0.045, 10), "#ffb02e", [x, 0.12, -0.096], [PI, 0, 0]);
      }
      return;
    case "cape":
      b(box(0.15, 0.2, 0.012), c.trim, [0, 0.18, -0.085], [0.12, 0, 0]);
      b(
        torus(0.07, 0.01, PI * 2, 18),
        c.trim,
        [0, 0.28, -0.01],
        [PI / 2, 0, 0],
      );
      return;
    case "wings":
      for (const side of [-1, 1])
        b(
          sph(0.09, 14, 10),
          c.trim,
          [side * 0.09, 0.27, -0.09],
          [0, side * 0.5, side * 0.6],
          [0.9, 0.45, 0.12],
        );
      return;
  }
}

function buildProp(
  skin: Skin,
  at: (x: number, y: number, z: number) => Vec3,
  b: Add,
  m: Add,
  g: Add,
) {
  const c = skin.colors;
  switch (skin.prop) {
    case "none":
      return;
    case "cane":
      m(cyl(0.009, 0.009, 0.17, 10), c.metal, at(0.01, -0.08, 0.006));
      m(sph(0.021, 10, 8), c.metal, at(0.01, 0.008, 0.006));
      return;
    case "compass":
      m(cyl(0.032, 0.032, 0.016, 18), c.metal, at(0.004, 0.012, 0.02), [
        PI / 2.6,
        0,
        0,
      ]);
      b(cyl(0.026, 0.026, 0.018, 18), "#fffaf0", at(0.004, 0.014, 0.024), [
        PI / 2.6,
        0,
        0,
      ]);
      return;
    case "staff":
      m(cyl(0.008, 0.008, 0.36, 10), c.metal, at(0.006, 0.0, 0.006));
      g(sph(0.03, 14, 12), c.trim, at(0.006, 0.19, 0.006));
      return;
    case "spyglass":
      m(cyl(0.02, 0.012, 0.11, 12), c.metal, at(0, 0.03, 0.03), [
        PI / 2.2,
        0,
        0,
      ]);
      return;
    case "pan":
      b(cyl(0.05, 0.046, 0.016, 18), "#2b2f36", at(0.014, 0.006, 0.048));
      b(box(0.016, 0.012, 0.055), WOOD, at(0.006, 0.006, 0.004));
      return;
    case "wheel":
      m(
        torus(0.054, 0.01, PI * 2, 20),
        c.metal,
        at(0.014, -0.02, 0.018),
        [0, 0.4, 0],
      );
      for (let i = 0; i < 4; i++)
        m(box(0.004, 0.1, 0.004), c.metal, at(0.014, -0.02, 0.018), [
          0,
          0.4,
          (i * PI) / 4,
        ]);
      return;
    case "mic":
      m(
        cyl(0.01, 0.008, 0.075, 10),
        "#e6ecf2",
        at(-0.02, 0.05, 0.016),
        [0.35, 0, 0.2],
      );
      m(sph(0.024, 12, 10), c.metal, at(-0.032, 0.095, 0.028));
      return;
    case "sword":
      m(box(0.016, 0.2, 0.006), "#e8eef5", at(0.004, 0.12, 0.01));
      m(box(0.06, 0.012, 0.014), c.metal, at(0.004, 0.018, 0.01));
      b(cyl(0.008, 0.008, 0.04, 8), "#2b2328", at(0.004, -0.008, 0.01));
      return;
    case "wand":
      b(
        cyl(0.006, 0.006, 0.12, 8),
        "#2b2328",
        at(0.004, 0.05, 0.02),
        [0.3, 0, 0],
      );
      g(sph(0.022, 12, 10), c.trim, at(0.004, 0.11, 0.04));
      return;
    case "fan":
      b(
        new THREE.CylinderGeometry(0.075, 0.075, 0.006, 20, 1, false, 0, PI),
        c.trim,
        at(0.004, 0.03, 0.02),
        [PI / 2, 0, PI / 2],
      );
      m(sph(0.01, 6, 6), c.metal, at(0.004, 0.0, 0.02));
      return;
    case "book":
      b(box(0.07, 0.09, 0.024), c.trim, at(0, 0.02, 0.02), [0.3, 0, 0]);
      b(
        box(0.064, 0.084, 0.026),
        "#fbf6e8",
        at(0.004, 0.02, 0.022),
        [0.3, 0, 0],
      );
      return;
    case "lantern":
      m(cyl(0.004, 0.004, 0.08, 6), WOOD, at(0, 0.04, 0.02));
      g(
        sph(0.045, 16, 12),
        c.main,
        at(0, -0.03, 0.04),
        undefined,
        [1, 0.85, 1],
      );
      m(cyl(0.02, 0.02, 0.012, 12), c.metal, at(0, 0.006, 0.04));
      m(cyl(0.02, 0.02, 0.012, 12), c.metal, at(0, -0.068, 0.04));
      return;
    case "ball":
      b(sph(0.05, 18, 14), c.trim, at(0.006, 0.03, 0.04));
      b(
        torus(0.05, 0.003, PI * 2, 24),
        DARK,
        at(0.006, 0.03, 0.04),
        [0.4, 0.3, 0],
      );
      return;
    case "guitar":
      b(
        sph(0.05, 16, 12),
        c.trim,
        at(-0.06, -0.05, 0.06),
        undefined,
        [1, 1.15, 0.35],
      );
      b(cyl(0.008, 0.008, 0.16, 8), WOOD, at(-0.01, 0.03, 0.05), [0, 0, -0.9]);
      m(
        box(0.004, 0.08, 0.004),
        "#e8eef5",
        at(-0.05, -0.03, 0.08),
        [0, 0, -0.9],
      );
      return;
    case "bag":
      b(
        sph(0.055, 14, 12),
        WOOD,
        at(0.03, -0.06, -0.01),
        undefined,
        [1, 1.1, 0.9],
      );
      m(torus(0.02, 0.004, PI * 2, 12), c.metal, at(0.03, -0.004, -0.01), [
        PI / 2,
        0,
        0,
      ]);
      return;
    case "flask":
      g(sph(0.034, 14, 12), c.trim, at(0.006, 0.02, 0.03));
      b(cyl(0.01, 0.012, 0.04, 10), "#e9edf3", at(0.006, 0.065, 0.03));
      return;
    case "wrench":
      m(box(0.014, 0.12, 0.008), c.metal, at(0.004, 0.04, 0.02), [0, 0, 0.3]);
      m(torus(0.016, 0.006, PI * 1.5, 12), c.metal, at(-0.014, 0.1, 0.02));
      return;
    case "bouquet":
      b(cone(0.03, 0.08, 10), "#5a9a3a", at(0, -0.01, 0.03), [PI, 0, 0]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        b(
          sph(0.018, 8, 6),
          i % 2 ? c.trim : c.main,
          at(Math.cos(a) * 0.022, 0.04, 0.03 + Math.sin(a) * 0.022),
        );
      }
      return;
    case "lasso":
      b(
        torus(0.045, 0.006, PI * 2, 20),
        "#c9a26b",
        at(0.02, -0.03, 0.03),
        [0.5, 0, 0],
      );
      return;
    case "magnifier":
      m(torus(0.03, 0.006, PI * 2, 18), c.metal, at(0, 0.06, 0.03));
      g(cyl(0.026, 0.026, 0.004, 16), "#bfe6ff", at(0, 0.06, 0.03), [
        PI / 2,
        0,
        0,
      ]);
      b(cyl(0.007, 0.007, 0.05, 8), WOOD, at(0, 0.012, 0.03));
      return;
    case "trophy":
      m(cyl(0.04, 0.022, 0.06, 18), c.metal, at(0, 0.05, 0.03));
      for (const side of [-1, 1])
        m(
          torus(0.016, 0.004, PI * 2, 10),
          c.metal,
          at(side * 0.042, 0.055, 0.03),
          [0, PI / 2, 0],
        );
      m(cyl(0.008, 0.008, 0.024, 8), c.metal, at(0, 0.01, 0.03));
      m(box(0.044, 0.012, 0.03), c.metal, at(0, -0.004, 0.03));
      return;
    case "racket":
      b(torus(0.04, 0.006, PI * 2, 20), c.trim, at(0, 0.09, 0.02), [0, 0.3, 0]);
      b(cyl(0.036, 0.036, 0.002, 18), "#f4f4f4", at(0, 0.09, 0.02), [
        PI / 2,
        0.3,
        0,
      ]);
      b(cyl(0.008, 0.008, 0.07, 8), "#2b2328", at(0, 0.02, 0.02));
      return;
    case "skateboard":
      b(box(0.05, 0.2, 0.012), c.main, at(0.03, -0.04, 0.0), [0, 0.3, 0]);
      for (const y of [-0.12, 0.04])
        b(cyl(0.012, 0.012, 0.06, 10), "#f4f4f4", at(0.03, y, -0.014), [
          0,
          0,
          PI / 2,
        ]);
      return;
    case "brush":
      b(cyl(0.006, 0.006, 0.12, 8), WOOD, at(0, 0.05, 0.02), [0.3, 0, 0]);
      b(cone(0.012, 0.03, 8), c.trim, at(0, 0.12, 0.042), [0.3, 0, 0]);
      return;
    case "camera":
      b(box(0.07, 0.048, 0.04), "#2a2e36", at(-0.02, 0.012, 0.04));
      m(cyl(0.018, 0.018, 0.03, 14), c.metal, at(-0.02, 0.012, 0.072), [
        PI / 2,
        0,
        0,
      ]);
      g(box(0.016, 0.01, 0.01), "#fffbe0", at(-0.04, 0.042, 0.04));
      return;
    case "axe":
      b(cyl(0.008, 0.008, 0.2, 8), WOOD, at(0.004, 0.04, 0.01));
      m(box(0.06, 0.05, 0.01), c.metal, at(0.03, 0.12, 0.01));
      return;
    case "flag":
      m(cyl(0.006, 0.006, 0.24, 8), c.metal, at(0.004, 0.06, 0.01));
      b(box(0.09, 0.06, 0.004), c.trim, at(0.05, 0.15, 0.01));
      return;
    case "cup":
      b(cyl(0.024, 0.02, 0.042, 14), c.trim, at(0, 0.02, 0.03));
      b(torus(0.013, 0.004, PI * 2, 10), c.trim, at(0.026, 0.02, 0.03), [
        0,
        PI / 2,
        0,
      ]);
      return;
  }
}
