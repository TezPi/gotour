import * as THREE from "three";
import {
  type BoardRule,
  type BoardSize,
  type CountryMapId,
  chanceVariant,
  DEFAULT_BOARD_SIZE,
  DEFAULT_COUNTRY_MAP,
  ECONOMY,
  getBoard,
  getCountryMap,
} from "../../shared/board/index.js";
import {
  isEscapeCard,
  type KeepCard,
  type Seat,
} from "../../shared/engine/index.js";
import type { Locale } from "../i18n.js";
import { PLAYER_COLORS, tileColor, tileName } from "../ui/board-display.js";
import {
  buildingBand,
  CLASSIC_CORNER,
  innerHalf,
  lotDepth,
  lotWidth,
  priceBand,
  ROAD_WIDTH,
  START_BANK_PRINT,
  screenTop,
  TOWN_HALF,
} from "./board-layout.js";
import {
  AVENUE_HALF_WIDTH,
  AVENUE_START,
  avenuePoint,
  CAROUSEL,
  CENTERPIECE,
  cornerDirection,
  FERRIS_WHEEL,
  HELIPAD,
  lawnPoint,
  PLAZA_RADIUS,
  PLOT_DEPTH,
  PLOT_INSET,
  POND,
  RING_HALF_WIDTH,
  RING_RADIUS,
  TURNING_CIRCLE,
  TURNING_CIRCLE_PAVED,
  townPlots,
} from "./town-layout.js";

// Printed board art, painted once per change into canvas textures. Every
// canvas keeps one density on both axes so letters are never stretched.

const PIXELS_PER_UNIT = 300;
export const INK = "#1d3a46";
export const PAPER = "#fdfaf3";
const DISPLAY_FONT =
  "'Paytone One', 'Segoe UI Black', 'Arial Black', system-ui, sans-serif";
const LABEL_FONT = "'Segoe UI', 'Trebuchet MS', system-ui, sans-serif";
const WHEEL_COLORS = [
  "#ef5b74",
  "#f6b93b",
  "#5bbf74",
  "#41a9d8",
  "#9a6bd0",
  "#f5874a",
];

type Context = CanvasRenderingContext2D;

export function canvasTexture(
  width: number,
  height: number,
  paint: (context: Context) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    paint(context);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const mixA = new THREE.Color();
const mixB = new THREE.Color();
export function mix(color: string, other: string, amount: number) {
  return `#${mixA.set(color).lerp(mixB.set(other), amount).getHexString()}`;
}
/** Road markings stay close to the asphalt so they never compete with the tiles. */
const ASPHALT = "#86929a";
const ROAD_PAINT = mix(ASPHALT, "#eef1ea", 0.9);
const ROAD_CURB = mix(ASPHALT, "#dfe4dc", 0.55);

/** Board prints use the compact amounts of a printed board: 350K, 1,2M. */
export function boardAmount(value: number, locale: Locale) {
  const format = (amount: number, digits: number) =>
    new Intl.NumberFormat(locale === "fr" ? "fr-CH" : "en-GB", {
      maximumFractionDigits: digits,
    }).format(amount);
  if (Math.abs(value) >= 1_000_000) return `${format(value / 1_000_000, 2)}M`;
  if (Math.abs(value) >= 1000) return `${format(value / 1000, 1)}K`;
  return format(value, 0);
}

/** Largest font size up to `size` that fits `text` within `maxWidth`. */
function fitText(
  context: Context,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  weight: number,
  family: string,
  minimum = size * 0.55,
) {
  let current = size;
  context.font = `${weight} ${current}px ${family}`;
  while (current > minimum && context.measureText(text).width > maxWidth) {
    current -= 2;
    context.font = `${weight} ${current}px ${family}`;
  }
  context.fillText(text, x, y, maxWidth);
}

/** Vivid pennant colors for festival garlands. */
export const FESTIVAL_COLORS = [
  "#ff4a3d",
  "#ffcf26",
  "#1fa8ff",
  "#6fd13a",
  "#ff5fc4",
  "#ff8f1f",
] as const;

/** Seeded noise, so a lot repaints identically whenever its print changes. */
function noise(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fine grain over a smooth surface: concrete, stucco, sand or plaster. */
function speckle(
  context: Context,
  seed: number,
  width: number,
  height: number,
  light: string,
  dark: string,
  y = 0,
) {
  const next = noise(seed);
  const count = Math.round(width * height * 0.005);
  for (let grain = 0; grain < count; grain++) {
    context.fillStyle = next() < 0.5 ? light : dark;
    const size = 1 + next() * 2.4;
    context.fillRect(next() * width, y + next() * height, size, size);
  }
}

/** Light smooth concrete: the price strips and the special squares. */
const CONCRETE = "#fbf3e0";

function paintConcrete(
  context: Context,
  seed: number,
  width: number,
  height: number,
  y = 0,
  base = CONCRETE,
) {
  context.fillStyle = base;
  context.fillRect(0, y, width, height);
  speckle(context, seed, width, height, "#fffdf6", "#eee0c4", y);
}

type Point = readonly [number, number];

/** A raised paving stone: lit along its top edge, shaded along its lower one. */
function stone(context: Context, path: () => void, face: string) {
  context.save();
  context.fillStyle = mix(face, INK, 0.09);
  context.translate(1.5, 2);
  path();
  context.fill();
  context.fillStyle = mix(face, "#ffffff", 0.32);
  context.translate(-2.5, -3);
  path();
  context.fill();
  context.restore();
  context.fillStyle = face;
  path();
  context.fill();
}

function rect(
  context: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 3,
) {
  return () => {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
  };
}

function polygon(context: Context, points: readonly Point[]) {
  return () => {
    context.beginPath();
    for (const [x, y] of points) context.lineTo(x, y);
    context.closePath();
  };
}

/**
 * The joints between stones: only a little deeper than the stones, so the
 * pattern stays a texture and never competes with names and prices. Pavements
 * in the lightest colors (orange, yellow, teal, pink) pass a `depth` so their
 * joints read as clearly as the others.
 */
function joint(color: string, depth = 0) {
  return mix(mix(PAPER, color, 0.64 + depth), INK, 0.05 + depth / 2);
}

/** One stone's face in the country's color, varied from stone to stone. */
function face(color: string, next: () => number, light = 0.44, spread = 0.05) {
  return mix(PAPER, color, light + next() * spread);
}

type Pavement = (
  context: Context,
  color: string,
  width: number,
  height: number,
  next: () => number,
) => void;

/**
 * Smooth concrete slabs: flat faces with a fine grain and thin saw-cut joints,
 * offset by `stagger` from one row to the next.
 */
function concreteSlabs(
  slabWidth: number,
  slabHeight: number,
  stagger: number,
): Pavement {
  return (context, color, width, height, next) => {
    const base = mix(PAPER, color, 0.52);
    context.fillStyle = base;
    context.fillRect(0, 0, width, height);
    speckle(
      context,
      Math.floor(next() * 0xffffffff),
      width,
      height,
      mix(base, "#ffffff", 0.24),
      mix(base, INK, 0.08),
    );
    const cut = mix(base, INK, 0.2);
    const lip = mix(base, "#ffffff", 0.45);
    for (let row = 0; row * slabHeight < height; row++) {
      const y = row * slabHeight;
      for (let x = row % 2 ? -stagger : 0; x < width; x += slabWidth) {
        // Each slab is poured a shade apart, as real concrete is.
        context.fillStyle = next() < 0.5 ? "#ffffff12" : "#1d3a460c";
        context.fillRect(x, y, slabWidth, slabHeight);
        context.fillStyle = cut;
        context.fillRect(x - 1, y, 2.5, slabHeight);
        context.fillStyle = lip;
        context.fillRect(x + 1.5, y, 1.5, slabHeight);
      }
      context.fillStyle = cut;
      context.fillRect(0, y - 1, width, 2.5);
      context.fillStyle = lip;
      context.fillRect(0, y + 1.5, width, 1.5);
    }
  };
}

const lawn: Pavement = (context, color, width, height, next) => {
  const base = mix(PAPER, color, 0.56);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);
  context.fillStyle = mix(base, "#ffffff", 0.08);
  for (let y = 0; y < height; y += 64) context.fillRect(0, y, width, 32);
  context.lineWidth = 2;
  context.lineCap = "round";
  const blades = Math.round((width * height) / 240);
  for (let blade = 0; blade < blades; blade++) {
    const [x, y, length] = [next() * width, next() * height, 4 + next() * 5];
    context.strokeStyle =
      next() < 0.6 ? mix(base, INK, 0.085) : mix(base, "#ffffff", 0.22);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (next() - 0.5) * 4, y - length);
    context.stroke();
  }
};

const flagstones: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  for (let y = 0; y < height; ) {
    const row = 44 + Math.round(next() * 22);
    for (let x = -Math.round(next() * 50); x < width; ) {
      const length = 56 + Math.round(next() * 60);
      stone(
        context,
        rect(context, x + 2.5, y + 2.5, length - 5, row - 5, 5),
        face(color, next),
      );
      x += length;
    }
    y += row;
  }
};

const mosaic: Pavement = (context, color, width, height) => {
  context.fillStyle = joint(color);
  context.fillRect(0, 0, width, height);
  const [light, dark] = [mix(PAPER, color, 0.4), mix(PAPER, color, 0.62)];
  for (let y = 0; y < height; y += 16)
    for (let x = 0; x < width; x += 16) {
      const wave = (y + 208 + Math.sin((x + 8) / 34) * 20) % 80;
      context.fillStyle = wave < 22 ? dark : light;
      context.fillRect(x + 1.5, y + 1.5, 13, 13);
    }
};

const crazyPaving: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  const cell = 74;
  const corners: Point[][] = [];
  for (let row = 0; row * cell <= height + cell; row++)
    corners.push(
      Array.from({ length: Math.ceil(width / cell) + 2 }, (_, column) => [
        (column - 0.5) * cell + (next() - 0.5) * 36,
        (row - 0.5) * cell + (next() - 0.5) * 36,
      ]),
    );
  for (let row = 0; row + 1 < corners.length; row++)
    for (let column = 0; column + 1 < corners[row].length; column++) {
      const quad = [
        corners[row][column],
        corners[row][column + 1],
        corners[row + 1][column + 1],
        corners[row + 1][column],
      ];
      const cx = quad.reduce((sum, [x]) => sum + x, 0) / 4;
      const cy = quad.reduce((sum, [, y]) => sum + y, 0) / 4;
      // Each stone shrinks toward its middle, leaving an even joint.
      const inset = quad.map(([x, y]): Point => {
        const distance = Math.hypot(cx - x, cy - y) || 1;
        return [x + ((cx - x) * 4) / distance, y + ((cy - y) * 4) / distance];
      });
      stone(context, polygon(context, inset), face(color, next));
    }
};

const slate: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  for (let row = 0; row * 70 < height; row++)
    for (let x = row % 2 ? -52 : 0; x < width; x += 104)
      stone(
        context,
        rect(context, x + 2.5, row * 70 + 2.5, 99, 65, 4),
        face(color, next, 0.46, 0.04),
      );
};

const deck: Pavement = (context, color, width, height, next) => {
  context.fillStyle = joint(color, 0.12);
  context.fillRect(0, 0, width, height);
  context.lineWidth = 1.2;
  for (let row = 0; row * 40 < height; row++) {
    const butt = 60 + next() * (width - 120);
    for (const [from, to] of [
      [0, butt],
      [butt, width],
    ]) {
      const plank = face(color, next, 0.44);
      stone(
        context,
        rect(context, from + 2.5, row * 40 + 3, to - from - 5, 34, 3),
        plank,
      );
      context.strokeStyle = mix(plank, INK, 0.055);
      for (const offset of [12, 25]) {
        const y = row * 40 + offset + next() * 3;
        context.beginPath();
        context.moveTo(from + 6, y);
        context.bezierCurveTo(
          from + (to - from) * 0.35,
          y - 2,
          from + (to - from) * 0.65,
          y + 2,
          to - 6,
          y,
        );
        context.stroke();
      }
    }
  }
};

// Each country paves its cities its own way, in its own color, as on the
// reference boards: a lawn, flagstones, a wave mosaic, square concrete slabs
// for Germany, long concrete slabs for Switzerland, crazy paving,
// slate and a timber deck.
const COUNTRY_PAVEMENTS: readonly Pavement[] = [
  lawn,
  flagstones,
  mosaic,
  concreteSlabs(100, 100, 0),
  concreteSlabs(150, 74, 75),
  crazyPaving,
  slate,
  deck,
];

/**
 * A whole beach, the one lot printed in a single piece: sea at the screen-top
 * end, a foamy shoreline, then grainy sand all the way to the edge.
 */
function paintBeach(
  context: Context,
  index: number,
  width: number,
  height: number,
  band: number,
) {
  const next = noise(index + 7);
  const shore = band * 0.62;
  const sea = context.createLinearGradient(0, 0, 0, shore);
  sea.addColorStop(0, "#41b9d6");
  sea.addColorStop(1, "#8ee0ec");
  context.fillStyle = sea;
  context.fillRect(0, 0, width, shore + 16);
  context.strokeStyle = "#e6fbff";
  context.lineWidth = 5;
  for (const y of [band * 0.18, band * 0.38]) {
    context.beginPath();
    for (let x = 0; x <= width; x += 30)
      context.quadraticCurveTo(x + 15, y - 8, x + 30, y);
    context.stroke();
  }
  // Foam, wet sand and dry sand follow the same wavy shoreline.
  const coast = (offset: number) => {
    context.beginPath();
    context.moveTo(0, height);
    context.lineTo(0, shore + offset);
    for (let x = 0; x < width; x += 30)
      context.quadraticCurveTo(
        x + 15,
        shore + offset + ((x / 30) % 2 ? 7 : -7),
        x + 30,
        shore + offset,
      );
    context.lineTo(width, height);
    context.closePath();
  };
  for (const [offset, fill] of [
    [-4, "#ffffff"],
    [3, "#e3c88b"],
    [15, "#f2dda8"],
  ] as const) {
    coast(offset);
    context.fillStyle = fill;
    context.fill();
  }
  const sand = shore + 22;
  speckle(context, index, width, height - sand, "#fcf0d0", "#dcc187", sand);
  context.strokeStyle = "#e3c991";
  context.lineWidth = 3;
  for (let ripple = 0; ripple < 7; ripple++) {
    const [x, y] = [next() * width, sand + 20 + next() * (height - sand - 30)];
    context.beginPath();
    context.arc(x, y, 14 + next() * 10, Math.PI * 1.15, Math.PI * 1.85);
    context.stroke();
  }
  // Subtle circular sand towel pad under the 3D beach umbrella & lounger.
  context.save();
  context.fillStyle = "rgba(255, 250, 240, 0.42)";
  context.beginPath();
  context.ellipse(
    width * 0.25,
    band * 0.56,
    band * 0.26,
    band * 0.19,
    -0.15,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.restore();
}

/**
 * Decorative inlaid vault floor medallion painted beneath the 3D armored Tax Vault.
 */
function vaultPad(context: Context, x: number, y: number, radius: number) {
  context.save();
  context.fillStyle = "#d9d4de";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.lineWidth = radius * 0.1;
  context.strokeStyle = "#b59a5b";
  context.beginPath();
  context.arc(x, y, radius * 0.86, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = "#7e8a94";
  context.lineWidth = 4;
  context.setLineDash([10, 8]);
  context.beginPath();
  context.arc(x, y, radius * 0.66, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([]);
  context.restore();
}

/**
 * Decorative warm fortune rosette painted beneath the 3D Cơ Hội "?" pedestal.
 */
function chancePad(context: Context, x: number, y: number, radius: number) {
  context.save();
  for (let wedge = 0; wedge < 6; wedge++) {
    context.fillStyle = mix(WHEEL_COLORS[wedge], PAPER, 0.65);
    context.beginPath();
    context.moveTo(x, y);
    context.arc(
      x,
      y,
      radius,
      (wedge * Math.PI) / 3 - Math.PI / 2,
      ((wedge + 1) * Math.PI) / 3 - Math.PI / 2,
    );
    context.closePath();
    context.fill();
  }
  context.lineWidth = radius * 0.09;
  context.strokeStyle = "#d96b27";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

/**
 * Decorative royal-blue & gold compass medallion beneath the 3D Khí Vận treasure chest.
 */
function fortunePad(context: Context, x: number, y: number, radius: number) {
  context.save();
  context.fillStyle = "#cde5f7";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#96c5e8";
  for (let point = 0; point < 8; point++) {
    const angle = (point * Math.PI) / 4;
    const outer = point % 2 === 0 ? radius * 0.92 : radius * 0.56;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(
      x + Math.cos(angle - 0.22) * radius * 0.34,
      y + Math.sin(angle - 0.22) * radius * 0.34,
    );
    context.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
    context.lineTo(
      x + Math.cos(angle + 0.22) * radius * 0.34,
      y + Math.sin(angle + 0.22) * radius * 0.34,
    );
    context.closePath();
    context.fill();
  }
  context.lineWidth = radius * 0.09;
  context.strokeStyle = "#1f5a8a";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.stroke();
  context.lineWidth = radius * 0.04;
  context.strokeStyle = "#e6b84c";
  context.beginPath();
  context.arc(x, y, radius * 0.84, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

/**
 * The city ground at the screen-top end of a lot: its country's pavement or
 * the tax office's concrete. Buildings stand on its top `band` and the name
 * below them. No label repeats ownership or development: the houses already
 * show both, in the owner's color.
 */
function paintGround(
  context: Context,
  index: number,
  width: number,
  height: number,
  band: number,
  boardRule: BoardRule,
  countryMap: CountryMapId = DEFAULT_COUNTRY_MAP,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
) {
  const tile = getBoard({ boardRule, boardSize })[index];
  if (tile.kind === "city") {
    const groupIdx = Math.max(0, "ABCDEFGHIJKL".indexOf(tile.country));
    COUNTRY_PAVEMENTS[groupIdx % COUNTRY_PAVEMENTS.length](
      context,
      tileColor(index, { boardRule, boardSize, countryMap }),
      width,
      height,
      noise(index + 1),
    );
    return;
  }
  if (tile.kind === "tax") {
    paintConcrete(context, index, width, height);
    vaultPad(context, width / 2, band * 0.54, band * 0.46);
  }
}

export type LotPrint = {
  /** Purchase price, or the current rent once someone owns the lot. */
  readonly amount: number | null;
  readonly owner: Seat | null;
  readonly locale: Locale;
  /** Eligible sale lots print their strip white, in the owner's ink. */
  readonly forSale?: boolean;
  readonly boardRule?: BoardRule;
  readonly boardSize?: BoardSize;
  readonly countryMap?: CountryMapId;
};

export function lotTexture(index: number, print: LotPrint) {
  const {
    amount,
    owner,
    locale,
    forSale,
    boardRule = "country",
    boardSize = DEFAULT_BOARD_SIZE,
    countryMap = DEFAULT_COUNTRY_MAP,
  } = print;
  const width = Math.round(lotWidth(boardSize) * PIXELS_PER_UNIT);
  // The bands are shares of the lot depth.
  const depth = lotDepth(boardSize);
  const height = Math.round(depth * PIXELS_PER_UNIT);
  const band = Math.round((buildingBand(boardSize) / depth) * height);
  const strip = Math.round((priceBand(boardSize) / depth) * height);
  const ground = height - strip;
  const rim = Math.round(strip * 0.36);
  const labelPadding = Math.max(14, Math.round(width * 0.08));
  // Type follows the lot, so a larger board keeps the same proportions.
  const titleSize = Math.round(width * (boardSize > 32 ? 0.222 : 0.2));
  const chanceSize = Math.round(width * 0.19);
  const priceSize = Math.round(width * 0.27);
  return canvasTexture(width, height, (context) => {
    const tile = getBoard({ boardRule, boardSize })[index];
    const name = tileName(index, {
      boardRule,
      boardSize,
      countryMap,
    }).toLocaleUpperCase(locale);
    if (tile.kind === "chance") {
      const isFortune = chanceVariant(tile) === "fortune";
      paintConcrete(
        context,
        index,
        width,
        height,
        0,
        isFortune
          ? mix("#d6ebf9", CONCRETE, 0.32)
          : mix("#fde7cd", CONCRETE, 0.32),
      );
      if (isFortune)
        fortunePad(context, width / 2, height * 0.34, width * 0.36);
      else chancePad(context, width / 2, height * 0.34, width * 0.36);
      // Colored ribbon strip at the bottom so Cơ Hội (terracotta) and Khí Vận (navy) pop cleanly
      const ribbonY = Math.round(height * 0.68);
      context.fillStyle = isFortune ? "#1f6fc4" : "#f0641e";
      context.fillRect(0, ribbonY, width, height - ribbonY);
      context.fillStyle = "#ffd54f";
      context.fillRect(0, ribbonY, width, 6);
      context.fillStyle = "#fffaf0";
      fitText(
        context,
        name,
        width / 2,
        ribbonY + (height - ribbonY) * 0.54,
        width - labelPadding,
        chanceSize,
        900,
        LABEL_FONT,
      );
      return;
    }
    // Beaches are one piece of sand; every other lot has a city ground with
    // its buildings and name, then a separate concrete price strip.
    const beach = tile.kind === "resort";
    if (beach) paintBeach(context, index, width, height, band);
    else
      paintGround(
        context,
        index,
        width,
        ground,
        band,
        boardRule,
        countryMap,
        boardSize,
      );
    // A quiet strip keeps the names readable over paving, sand and shadows.
    context.fillStyle = beach ? "#fff3d1c9" : "#fffaecd9";
    context.fillRect(0, band, width, ground - band);
    context.fillStyle = INK;
    const center = (band + ground) / 2 + 2;
    const span = width - labelPadding;
    // On the two denser boards let canvas condense wide words horizontally
    // before accents and short letters get too small to read.
    const dense = boardSize > 32;
    context.font = `800 ${width * (dense ? 0.18 : 0.16)}px ${LABEL_FONT}`;
    const lines = name.split(" ");
    if (lines.length > 1 && context.measureText(name).width > span) {
      // Split near the middle, keeping Vietnamese place names on word boundaries.
      let split = 1;
      let widest = Number.POSITIVE_INFINITY;
      for (let i = 1; i < lines.length; i++) {
        const length = Math.max(
          context.measureText(lines.slice(0, i).join(" ")).width,
          context.measureText(lines.slice(i).join(" ")).width,
        );
        if (length < widest) {
          widest = length;
          split = i;
        }
      }
      const size = Math.floor(width * (dense ? 0.171 : 0.158));
      const step = (ground - band) * 0.226;
      fitText(
        context,
        lines.slice(0, split).join(" "),
        width / 2,
        center - step,
        span,
        size,
        800,
        LABEL_FONT,
        size * 0.88,
      );
      fitText(
        context,
        lines.slice(split).join(" "),
        width / 2,
        center + step,
        span,
        size,
        800,
        LABEL_FONT,
        size * 0.88,
      );
    } else {
      fitText(
        context,
        name,
        width / 2,
        center,
        span,
        titleSize,
        800,
        LABEL_FONT,
        titleSize * 0.8,
      );
    }
    if (!beach) {
      // A dark seam and the strip's lit edge part it from the ground; a shade
      // along its far edge finishes the slab.
      paintConcrete(
        context,
        index + 101,
        width,
        strip,
        ground,
        forSale ? "#ffffff" : CONCRETE,
      );
      context.fillStyle = "#1d3a4666";
      context.fillRect(0, ground - 2, width, 4);
      context.fillStyle = "#ffffffd9";
      context.fillRect(0, ground + 2, width, 4);
      context.fillStyle = "#1d3a461a";
      context.fillRect(0, height - 6, width, 6);
      if (tile.kind === "city") {
        // The country's color closes the lot as one solid molded strip.
        const paint = tileColor(index, { boardRule, boardSize, countryMap });
        context.fillStyle = mix(paint, INK, 0.32);
        context.fillRect(0, height - rim - 4, width, rim + 4);
        context.fillStyle = paint;
        context.fillRect(0, height - rim, width, rim);
        context.fillStyle = mix(paint, "#ffffff", 0.45);
        context.fillRect(0, height - rim, width, Math.round(rim * 0.24));
      }
    }
    // The purchase price in ink, or the rent in the owner's color.
    const figure =
      tile.kind === "tax"
        ? `${ECONOMY.taxPercent} %`
        : amount === null
          ? ""
          : boardAmount(amount, locale);
    context.fillStyle = owner == null ? INK : PLAYER_COLORS[owner];
    fitText(
      context,
      figure,
      width / 2,
      ground + (strip - (tile.kind === "city" ? rim : 0)) / 2 + 3,
      width - labelPadding,
      priceSize,
      900,
      DISPLAY_FONT,
    );
  });
}

/**
 * Marble courtyard apron printed on Start underneath the 3D Classical Bank.
 */
function drawBankCourtyard(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  width: number,
) {
  context.save();
  context.fillStyle = "#efe5d0";
  context.strokeStyle = "#caa248";
  context.lineWidth = Math.max(3, width * 0.025);
  context.beginPath();
  context.roundRect(
    centerX - width * 0.56,
    centerY - width * 0.44,
    width * 1.12,
    width * 0.88,
    width * 0.09,
  );
  context.fill();
  context.stroke();
  context.strokeStyle = "rgba(47, 138, 76, 0.25)";
  context.lineWidth = Math.max(2, width * 0.014);
  context.beginPath();
  context.roundRect(
    centerX - width * 0.47,
    centerY - width * 0.36,
    width * 0.94,
    width * 0.72,
    width * 0.06,
  );
  context.stroke();
  context.restore();
}

/** Corner art; its inner quarter stays plain for the pawns standing there. */
export function cornerTexture(
  index: number,
  locale: Locale,
  salary: number,
  boardRule: BoardRule = "country",
  countryMap: CountryMapId = DEFAULT_COUNTRY_MAP,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
) {
  // Drawn at the classic corner resolution; the plane scales it to the tile.
  const size = Math.round(CLASSIC_CORNER * PIXELS_PER_UNIT);
  // Front corners show their inner quarter top-left, back corners bottom-right.
  const front = screenTop(index, boardSize) === 1;
  const outer = front ? size * 0.66 : size * 0.34;
  return canvasTexture(size, size, (context) => {
    const kind = getBoard({ boardRule, boardSize })[index].kind;
    if (kind === "start") {
      context.fillStyle = PAPER;
      context.fillRect(0, 0, size, size);
      // The checkered line marks the departure toward the first lot (left).
      const square = size / 14;
      for (let row = 0; row < 14; row++)
        for (let column = 0; column < 2; column++) {
          context.fillStyle = (row + column) % 2 ? "#fffaf0" : INK;
          context.fillRect(column * square, row * square, square, square);
        }
      context.fillStyle = mix(PAPER, "#ffcf6b", 0.16);
      context.fillRect(square * 2, 0, size - square * 2, size);
      // Arrow pointing in the direction of play.
      const y = size * 0.76;
      context.fillStyle = "#e30613";
      context.beginPath();
      context.moveTo(size * 0.34, y - size * 0.2);
      context.lineTo(size * 0.34, y - size * 0.095);
      context.lineTo(size * 0.94, y - size * 0.095);
      context.lineTo(size * 0.94, y + size * 0.095);
      context.lineTo(size * 0.34, y + size * 0.095);
      context.lineTo(size * 0.34, y + size * 0.2);
      context.lineTo(size * 0.16, y);
      context.closePath();
      context.fill();
      context.fillStyle = "#fffaf0";
      fitText(
        context,
        tileName(index, { boardRule, boardSize, countryMap }).toLocaleUpperCase(
          locale,
        ),
        size * 0.65,
        y + 2,
        size * 0.56,
        58,
        900,
        DISPLAY_FONT,
      );
      drawBankCourtyard(
        context,
        size * START_BANK_PRINT[0],
        size * START_BANK_PRINT[1],
        size * 0.34,
      );
      // The salary is printed just below the bank it comes from.
      context.fillStyle = "#2f8a4c";
      fitText(
        context,
        `+${boardAmount(salary, locale)}`,
        size * 0.74,
        size * 0.52,
        size * 0.44,
        52,
        900,
        DISPLAY_FONT,
      );
      return;
    }
    if (kind === "island") {
      const sea = context.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.2,
        size / 2,
        size / 2,
        size * 0.75,
      );
      sea.addColorStop(0, "#7fdcee");
      sea.addColorStop(1, "#2fb0d0");
      context.fillStyle = sea;
      context.fillRect(0, 0, size, size);
      context.fillStyle = "#c7f1f8";
      context.beginPath();
      context.ellipse(
        size * 0.52,
        size * 0.52,
        size * 0.4,
        size * 0.36,
        0.4,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.fillStyle = "#f4dea6";
      context.beginPath();
      context.ellipse(
        size * 0.52,
        size * 0.52,
        size * 0.35,
        size * 0.31,
        0.4,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.fillStyle = "#e8cd86";
      context.beginPath();
      context.ellipse(
        outer,
        outer,
        size * 0.15,
        size * 0.11,
        0.4,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.strokeStyle = "#e6fbff";
      context.lineWidth = 6;
      for (const [x, y] of [
        [0.14, 0.12],
        [0.82, 0.2],
        [0.2, 0.86],
        [0.86, 0.88],
      ]) {
        context.beginPath();
        context.arc(
          size * x,
          size * y,
          size * 0.05,
          Math.PI * 1.1,
          Math.PI * 1.9,
        );
        context.stroke();
      }
      return;
    }
    if (kind === "championship") {
      context.fillStyle = "#7fbf4c";
      context.fillRect(0, 0, size, size);
      for (let stripe = 0; stripe < 7; stripe += 2) {
        context.fillStyle = "#8acb55";
        context.fillRect((stripe * size) / 7, 0, size / 7, size);
      }
      context.strokeStyle = "#f4fbe8";
      context.lineWidth = 7;
      context.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
      context.beginPath();
      context.moveTo(size * 0.08, size * 0.92);
      context.lineTo(size * 0.92, size * 0.08);
      context.stroke();
      context.beginPath();
      context.arc(size / 2, size / 2, size * 0.14, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    // World tour: an apron and a runway leading off the board.
    context.fillStyle = "#a9b3b8";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#99a4aa";
    for (let row = 0; row < 6; row++)
      context.fillRect(0, (row * size) / 6, size, 3);
    // Laid along the screen's horizontal, so the airliner shows in profile.
    context.save();
    context.translate(outer, outer);
    context.rotate(Math.PI / 4);
    context.fillStyle = "#5c676d";
    context.fillRect(-size, -size * 0.13, size * 2, size * 0.26);
    context.fillStyle = "#f6f7f2";
    for (let dash = -6; dash <= 6; dash++)
      context.fillRect(dash * size * 0.16, -5, size * 0.08, 10);
    context.restore();
  });
}

/**
 * Rich mahogany tabletop frame wood texture, gently tinted by the active country.
 */
export function woodRimTexture(rimTint = "#5e3622") {
  const size = 512;
  const next = noise(4242);
  return canvasTexture(size, size, (context) => {
    const base = mix("#a4562c", rimTint, 0.3);
    context.fillStyle = base;
    context.fillRect(0, 0, size, size);
    // Layered subtle wood grain ribbons
    for (let band = 0; band < 72; band++) {
      const y = (band / 72) * size;
      const shade =
        band % 3 === 0
          ? mix(base, "#5b2a12", 0.24)
          : mix(base, "#e09a5c", 0.22);
      context.strokeStyle = shade;
      context.lineWidth = 3 + next() * 6;
      context.globalAlpha = 0.28 + next() * 0.2;
      context.beginPath();
      context.moveTo(0, y);
      const wave = (next() - 0.5) * 14;
      context.bezierCurveTo(
        size * 0.33,
        y + wave,
        size * 0.66,
        y - wave,
        size,
        y + (next() - 0.5) * 6,
      );
      context.stroke();
    }
    context.globalAlpha = 1;
    // Fine satin lacquer sheen gradient
    const sheen = context.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, "rgba(255, 234, 200, 0.12)");
    sheen.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    sheen.addColorStop(1, "rgba(18, 8, 4, 0.22)");
    context.fillStyle = sheen;
    context.fillRect(0, 0, size, size);
  });
}

/** The brick wall a modelled city sets the board on: three courses per side. */
export function brickRimTexture(rimTint: string) {
  const width = 2048;
  const height = 96;
  const next = noise(4243);
  return canvasTexture(width, height, (context) => {
    context.fillStyle = mix(rimTint, "#1d1412", 0.34);
    context.fillRect(0, 0, width, height);
    const brick = width / 56;
    const course = height / 3;
    for (let row = 0; row < 3; row++)
      for (let i = -1; i < 57; i++) {
        context.fillStyle = mix(rimTint, "#fff0dc", 0.04 + next() * 0.2);
        context.fillRect(
          (i + (row % 2) / 2) * brick + 1.5,
          row * course + 2,
          brick - 3,
          course - 4,
        );
      }
  });
}

/**
 * The town ground under the middle of the board, painted in world units: a
 * mown park, a paved plaza for the dice, the roundabout and its avenues, and
 * one street of plots per side, each edged in its city's country color.
 */
export function lawnTexture(
  boardRule: BoardRule = "country",
  countryMap: CountryMapId = DEFAULT_COUNTRY_MAP,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
) {
  const plots = townPlots({ boardRule, boardSize });
  const theme = getCountryMap(countryMap);
  const size = 1536;
  const unit = size / (TOWN_HALF * 2);
  return canvasTexture(size, size, (context) => {
    context.fillStyle = theme.lawnBase;
    context.fillRect(0, 0, size, size);
    const stripes = 12;
    for (let stripe = 0; stripe < stripes; stripe += 2) {
      context.fillStyle = theme.lawnStripe;
      context.fillRect((stripe * size) / stripes, 0, size / stripes, size);
    }
    // Canvas x is world x and canvas y is world z, both in board units.
    context.setTransform(unit, 0, 0, unit, size / 2, size / 2);
    const disc = (x: number, z: number, radius: number, fill: string) => {
      context.fillStyle = fill;
      context.beginPath();
      context.arc(x, z, radius, 0, Math.PI * 2);
      context.fill();
    };
    const ring = (radius: number, width: number, stroke: string) => {
      context.strokeStyle = stroke;
      context.lineWidth = width;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.stroke();
    };
    const avenue = (
      corner: number,
      from: number,
      to: number,
      halfWidth: number,
      fill: string,
    ) => {
      const [x, z] = cornerDirection(corner);
      context.save();
      context.rotate(Math.atan2(z, x));
      context.fillStyle = fill;
      context.fillRect(from, -halfWidth, to - from, halfWidth * 2);
      context.restore();
    };
    // Footpaths from the board road to the roundabout, between the plots.
    for (let side = 0; side < 4; side++) {
      // Only six-property legacy streets leave a central footpath gap.
      if (plots.filter((plot) => plot.side === side).length !== 6) continue;
      const [ax, az] = lawnPoint(side, 0, 0);
      const [bx, bz] = lawnPoint(side, 0, TOWN_HALF - RING_RADIUS);
      context.strokeStyle = theme.plazaFill;
      context.lineWidth = 0.09;
      context.beginPath();
      context.moveTo(ax, az);
      context.lineTo(bx, bz);
      context.stroke();
    }
    // Avenues with pale sidewalks and a dashed center line.
    for (let corner = 0; corner < 4; corner++) {
      avenue(corner, 1.3, TURNING_CIRCLE, AVENUE_HALF_WIDTH + 0.05, "#ece4d2");
      avenue(corner, 1.3, TURNING_CIRCLE, AVENUE_HALF_WIDTH, "#88939b");
      disc(
        ...avenuePoint(corner, TURNING_CIRCLE, 0),
        TURNING_CIRCLE_PAVED + 0.05,
        "#ece4d2",
      );
      disc(
        ...avenuePoint(corner, TURNING_CIRCLE, 0),
        TURNING_CIRCLE_PAVED,
        "#88939b",
      );
      disc(...avenuePoint(corner, TURNING_CIRCLE, 0), 0.1, theme.plazaRing);
      const [x, z] = cornerDirection(corner);
      context.save();
      context.rotate(Math.atan2(z, x));
      context.strokeStyle = ROAD_PAINT;
      context.lineWidth = 0.012;
      context.setLineDash([0.07, 0.06]);
      context.beginPath();
      context.moveTo(AVENUE_START + 0.05, 0);
      context.lineTo(TURNING_CIRCLE - TURNING_CIRCLE_PAVED, 0);
      context.stroke();
      context.setLineDash([]);
      context.restore();
    }
    // The roundabout, then the plaza where the dice land.
    disc(0, 0, RING_RADIUS + RING_HALF_WIDTH + 0.05, "#ece4d2");
    disc(0, 0, RING_RADIUS + RING_HALF_WIDTH, "#88939b");
    context.setLineDash([0.07, 0.06]);
    ring(RING_RADIUS, 0.012, ROAD_PAINT);
    context.setLineDash([]);
    disc(0, 0, PLAZA_RADIUS, theme.plazaFill);
    ring(PLAZA_RADIUS - 0.03, 0.038, theme.plazaRing);
    ring(1.0, 0.018, mix(theme.plazaFill, theme.plazaRing, 0.6));
    ring(0.55, 0.018, mix(theme.plazaFill, theme.plazaRing, 0.6));
    // A faint compass rose, low contrast so the dice stay the subject.
    context.fillStyle = mix(theme.plazaFill, theme.plazaRing, 0.52);
    for (let point = 0; point < 8; point++) {
      const angle = (point * Math.PI) / 4;
      const length = point % 2 ? 0.42 : 0.9;
      context.beginPath();
      context.moveTo(Math.cos(angle) * length, Math.sin(angle) * length);
      context.lineTo(
        Math.cos(angle + 0.32) * 0.16,
        Math.sin(angle + 0.32) * 0.16,
      );
      context.lineTo(
        Math.cos(angle - 0.32) * 0.16,
        Math.sin(angle - 0.32) * 0.16,
      );
      context.closePath();
      context.fill();
    }
    // Subtle country-themed medallion in the center of the dice plaza.
    if (countryMap === "vn") {
      // Subtle Dong Son bronze drum sun rays around the center medallion
      context.strokeStyle = mix(theme.plazaFill, theme.plazaRing, 0.72);
      context.lineWidth = 0.016;
      for (let ray = 0; ray < 12; ray++) {
        const angle = (ray * Math.PI) / 6;
        context.beginPath();
        context.moveTo(Math.cos(angle) * 0.16, Math.sin(angle) * 0.16);
        context.lineTo(Math.cos(angle) * 0.38, Math.sin(angle) * 0.38);
        context.stroke();
      }
      ring(0.42, 0.014, mix(theme.plazaFill, theme.plazaRing, 0.7));
      disc(0, 0, 0.13, mix(theme.plazaRing, "#d9a236", 0.45));
    } else if (countryMap === "jp") {
      // Five delicate sakura petals around the center medallion
      context.fillStyle = mix(theme.plazaFill, "#f2b8c6", 0.55);
      for (let p = 0; p < 5; p++) {
        const angle = (p * Math.PI * 2) / 5 - Math.PI / 2;
        disc(
          Math.cos(angle) * 0.22,
          Math.sin(angle) * 0.22,
          0.085,
          context.fillStyle,
        );
      }
      disc(0, 0, 0.11, theme.plazaRing);
    } else if (countryMap === "kr") {
      // Subtle muted Taegeuk medallion at the plaza center
      context.save();
      context.rotate(Math.PI / 4);
      context.fillStyle = mix(theme.plazaFill, "#c84b4b", 0.42);
      context.beginPath();
      context.arc(0, 0, 0.18, Math.PI, 0);
      context.fill();
      context.fillStyle = mix(theme.plazaFill, "#3b6eb5", 0.42);
      context.beginPath();
      context.arc(0, 0, 0.18, 0, Math.PI);
      context.fill();
      disc(-0.09, 0, 0.09, mix(theme.plazaFill, "#c84b4b", 0.42));
      disc(0.09, 0, 0.09, mix(theme.plazaFill, "#3b6eb5", 0.42));
      context.restore();
    } else if (countryMap === "cn") {
      // Subtle imperial octagonal court border
      ring(0.76, 0.018, mix(theme.plazaFill, "#c93b2b", 0.38));
      disc(0, 0, 0.13, mix(theme.plazaRing, "#d9a236", 0.5));
    } else if (countryMap === "fr") {
      // Subtle radial star (Place de l'Étoile) medallion
      context.strokeStyle = mix(theme.plazaFill, "#6e5aa8", 0.45);
      context.lineWidth = 0.014;
      for (let ray = 0; ray < 8; ray++) {
        const angle = (ray * Math.PI) / 4;
        context.beginPath();
        context.moveTo(Math.cos(angle) * 0.14, Math.sin(angle) * 0.14);
        context.lineTo(Math.cos(angle) * 0.36, Math.sin(angle) * 0.36);
        context.stroke();
      }
      disc(0, 0, 0.12, mix(theme.plazaRing, "#8a6ec9", 0.4));
    } else if (countryMap === "it") {
      // Subtle terracotta Roman sunburst mosaic ring
      ring(0.42, 0.018, mix(theme.plazaFill, "#c96240", 0.42));
      disc(0, 0, 0.13, mix(theme.plazaRing, "#c96240", 0.45));
    } else if (countryMap === "gb") {
      // Subtle slate compass cross medallion
      ring(0.38, 0.016, mix(theme.plazaFill, "#2c4c82", 0.4));
      disc(0, 0, 0.12, mix(theme.plazaRing, "#2c4c82", 0.45));
    } else if (countryMap === "eg") {
      // Subtle golden Egyptian solar disc & scarab ring
      ring(0.46, 0.02, mix(theme.plazaFill, "#24a8b8", 0.48));
      disc(0, 0, 0.14, mix(theme.plazaRing, "#d99d2b", 0.6));
    } else if (countryMap === "saigon") {
      // Sunken Saigon park grass speckled with tiny golden Hoa Mai flowers
      const flowerRng = noise(8881);
      for (let f = 0; f < 56; f++) {
        const fx = (flowerRng() - 0.5) * (TOWN_HALF * 1.85);
        const fz = (flowerRng() - 0.5) * (TOWN_HALF * 1.85);
        if (Math.hypot(fx, fz) < 1.35) continue;
        disc(
          fx,
          fz,
          0.035 + flowerRng() * 0.02,
          f % 3 === 0 ? "#fff3a6" : "#ffd647",
        );
      }
      // Saigon District 1 Special Event: crimson-gold crest & 5-petal Hoa Mai blossom
      ring(0.54, 0.026, mix(theme.plazaFill, "#c9352b", 0.62));
      ring(0.46, 0.016, mix(theme.plazaFill, "#f2be35", 0.78));
      for (let p = 0; p < 5; p++) {
        const angle = (p * Math.PI * 2) / 5 - Math.PI / 2;
        disc(
          Math.cos(angle) * 0.2,
          Math.sin(angle) * 0.2,
          0.11,
          mix(theme.plazaFill, "#f5c638", 0.72),
        );
      }
      disc(0, 0, 0.11, "#d63b2f");
      disc(0, 0, 0.055, "#ffe48a");
    } else {
      disc(0, 0, 0.12, theme.plazaRing);
    }
    // Match the monument base in its local camera-facing frame.
    const { offset, width, depth, radius } = CENTERPIECE;
    context.save();
    context.translate(offset, offset);
    context.rotate(-Math.PI / 4);
    context.scale(width, depth);
    disc(0, 0, radius, mix(theme.plazaRing, "#ffffff", 0.3));
    context.strokeStyle = mix(theme.plazaRing, "#ffda79", 0.6);
    context.lineWidth = 0.02;
    context.beginPath();
    context.arc(0, 0, radius - 0.01, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    // Two dedicated center card-deck bays: left = Khí Vận (Fortune), right = Cơ Hội (Chance)
    const deckSlot = (
      x: number,
      z: number,
      fill: string,
      border: string,
      inner: string,
    ) => {
      context.save();
      context.translate(x, z);
      context.rotate(-Math.PI / 4);
      context.fillStyle = fill;
      context.beginPath();
      context.roundRect(-0.34, -0.25, 0.68, 0.5, 0.06);
      context.fill();
      context.strokeStyle = border;
      context.lineWidth = 0.022;
      context.stroke();
      context.strokeStyle = inner;
      context.lineWidth = 0.01;
      context.setLineDash([0.045, 0.03]);
      context.beginPath();
      context.roundRect(-0.29, -0.2, 0.58, 0.4, 0.035);
      context.stroke();
      context.setLineDash([]);
      context.restore();
    };
    deckSlot(0.06, 0.86, "#d7e8f6", "#235a85", "#c8a146");
    deckSlot(0.86, 0.06, "#fbe5d2", "#c24b24", "#c8a146");
    // One paved street of plots facing each side.
    const rounded = (
      x: number,
      z: number,
      halfX: number,
      halfZ: number,
      radius: number,
    ) => {
      context.beginPath();
      context.roundRect(x - halfX, z - halfZ, halfX * 2, halfZ * 2, radius);
    };
    for (let side = 0; side < 4; side++) {
      const [x, z] = lawnPoint(side, 0, PLOT_INSET);
      const alongX = side % 2 === 0;
      const halfAlong = 1.38;
      const halfDepth = PLOT_DEPTH / 2 + 0.07;
      rounded(
        x,
        z,
        alongX ? halfAlong : halfDepth,
        alongX ? halfDepth : halfAlong,
        0.06,
      );
      context.fillStyle = "#e9e0cc";
      context.fill();
    }
    for (const plot of plots) {
      const alongX = plot.side % 2 === 0;
      const halfAlong = plot.width / 2;
      const halfDepth = PLOT_DEPTH / 2;
      rounded(
        plot.position[0],
        plot.position[1],
        alongX ? halfAlong : halfDepth,
        alongX ? halfDepth : halfAlong,
        0.035,
      );
      context.fillStyle = "#f7f1e3";
      context.fill();
      context.strokeStyle = tileColor(plot.tile, {
        boardRule,
        boardSize,
        countryMap,
      });
      context.lineWidth = Math.min(0.032, plot.width * 0.09);
      context.stroke();
    }
    // Country-themed landmark park pads (Skyline tower, Heritage monument, Waterfront, 4th Icon).
    // 1. Skyline / Ferris pad
    const towerPadFill =
      countryMap === "vn"
        ? "#e4ecd9"
        : countryMap === "us"
          ? "#dde2e6"
          : countryMap === "jp"
            ? "#f2e5d6"
            : countryMap === "kr"
              ? "#dce6ee"
              : countryMap === "cn"
                ? "#f0e1c4"
                : countryMap === "fr"
                  ? "#ebe2f2"
                  : countryMap === "it"
                    ? "#f2e2cb"
                    : countryMap === "gb"
                      ? "#dde3e8"
                      : countryMap === "eg"
                        ? "#edd39a"
                        : "#eedfbd";
    disc(...FERRIS_WHEEL.position, 0.31, towerPadFill);
    context.strokeStyle = mix(theme.boardRimLight, "#d4b06a", 0.5);
    context.lineWidth = 0.018;
    context.beginPath();
    context.arc(...FERRIS_WHEEL.position, 0.285, 0, Math.PI * 2);
    context.stroke();

    // 2. Heritage monument pad (Lotus pond for VN Chua Mot Cot, mirror pond for JP Kinkaku-ji, stone plazas elsewhere)
    if (countryMap === "vn" || countryMap === "jp") {
      disc(...CAROUSEL.position, 0.27, "#e5d7b8");
      disc(...CAROUSEL.position, 0.235, theme.waterColor);
      if (countryMap === "vn") {
        // Floating lotus lily pads and pink lotus blooms
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          const lx = CAROUSEL.position[0] + Math.cos(a) * 0.16;
          const lz = CAROUSEL.position[1] + Math.sin(a) * 0.16;
          disc(lx, lz, 0.032, "#4f9e52");
          if (i % 2 === 0) disc(lx, lz, 0.015, "#f58fb2");
        }
      } else {
        // Golden mirror ripple shimmer around Kinkaku-ji
        context.strokeStyle = "#f7dc88";
        context.lineWidth = 0.01;
        context.beginPath();
        context.arc(...CAROUSEL.position, 0.17, 0.2, 1.8);
        context.stroke();
      }
    } else {
      const heritageFill =
        countryMap === "cn"
          ? "#e8cfa4"
          : countryMap === "kr"
            ? "#e6e0d4"
            : "#ede4d0";
      disc(...CAROUSEL.position, 0.275, heritageFill);
      context.strokeStyle =
        countryMap === "cn" || countryMap === "kr" ? "#c24438" : "#c7ba9e";
      context.lineWidth = 0.016;
      context.beginPath();
      context.arc(...CAROUSEL.position, 0.245, 0, Math.PI * 2);
      context.stroke();
    }

    // 3. Waterfront landmark pad (Ha Long Bay, Golden Gate Bay, Koi Pond, Jeju Coast, Li River, Sydney Harbour)
    const shoreColor =
      countryMap === "kr"
        ? "#5f666c"
        : countryMap === "us"
          ? "#cfd5d9"
          : "#e5d7b8";
    disc(...POND.position, POND.radius - 0.005, shoreColor);
    disc(...POND.position, POND.radius - 0.038, theme.waterColor);
    context.strokeStyle = mix(theme.waterColor, "#ffffff", 0.55);
    context.lineWidth = 0.012;
    for (const radius of [0.09, 0.17]) {
      context.beginPath();
      context.arc(...POND.position, radius, 0.4, 1.6);
      context.stroke();
    }
    if (countryMap === "jp") {
      // Bright koi fish dots swimming in the Japanese garden pond
      disc(POND.position[0] + 0.11, POND.position[1] - 0.08, 0.018, "#f06030");
      disc(POND.position[0] - 0.12, POND.position[1] + 0.09, 0.016, "#fff5e4");
      disc(POND.position[0] + 0.06, POND.position[1] + 0.13, 0.015, "#f59d2a");
    }

    // 4. Fourth cultural icon pad (Cau Vang highland, Hollywood/NASA pad, Himeji moat, Bukchon courtyard, Great Wall ridge, Giza sands)
    if (countryMap === "jp") {
      // Himeji Castle water moat ring around white stone keep foundation
      disc(...HELIPAD.position, HELIPAD.radius, "#d9cfb8");
      disc(...HELIPAD.position, HELIPAD.radius - 0.025, theme.waterColor);
      disc(...HELIPAD.position, HELIPAD.radius - 0.085, "#e6e0d2");
    } else if (countryMap === "world") {
      // Golden Sahara desert sand circle beneath Pyramids of Giza & Sphinx
      disc(...HELIPAD.position, HELIPAD.radius + 0.015, "#e8cb8b");
      disc(...HELIPAD.position, HELIPAD.radius - 0.045, "#f2d89b");
    } else if (countryMap === "vn") {
      // Ba Na highland mossy ridge beneath Cau Vang
      disc(...HELIPAD.position, HELIPAD.radius + 0.01, "#97bc76");
      disc(...HELIPAD.position, HELIPAD.radius - 0.055, "#b3cf8f");
    } else if (countryMap === "cn") {
      // Mountain crest with ancient stone flagstone path under Great Wall watchtower
      disc(...HELIPAD.position, HELIPAD.radius + 0.01, "#8fae76");
      disc(...HELIPAD.position, HELIPAD.radius - 0.055, "#cfc5b2");
    } else if (countryMap === "kr") {
      // Bukchon Hanok warm granite courtyard
      disc(...HELIPAD.position, HELIPAD.radius, "#ded7c8");
      context.strokeStyle = "#b85642";
      context.lineWidth = 0.015;
      context.beginPath();
      context.arc(...HELIPAD.position, HELIPAD.radius - 0.03, 0, Math.PI * 2);
      context.stroke();
    } else if (countryMap === "fr") {
      // Provence lavender garden terrace
      disc(...HELIPAD.position, HELIPAD.radius + 0.01, "#b498d9");
      disc(...HELIPAD.position, HELIPAD.radius - 0.055, "#ece3d2");
    } else if (countryMap === "it") {
      // Terracotta Tuscan hillside terrace
      disc(...HELIPAD.position, HELIPAD.radius + 0.01, "#d99d73");
      disc(...HELIPAD.position, HELIPAD.radius - 0.055, "#f0e2ca");
    } else if (countryMap === "gb") {
      // Scottish highland heather & stone circle turf
      disc(...HELIPAD.position, HELIPAD.radius + 0.01, "#7da868");
      disc(...HELIPAD.position, HELIPAD.radius - 0.055, "#9bb884");
    } else if (countryMap === "eg") {
      // Sahara sandstone courtyard around step pyramid & oasis
      disc(...HELIPAD.position, HELIPAD.radius + 0.015, "#e5c37a");
      disc(...HELIPAD.position, HELIPAD.radius - 0.05, "#f0d394");
    } else {
      // US Hollywood hillside & NASA space launch terrace
      disc(...HELIPAD.position, HELIPAD.radius, "#c8b896");
      disc(...HELIPAD.position, HELIPAD.radius - 0.055, "#d8cfc0");
    }
    // Flower beds at the inner corners of the plot streets.
    const flowers = theme.flowerPalette;
    for (let corner = 0; corner < 4; corner++)
      for (const across of [-1, 1])
        for (let petal = 0; petal < 7; petal++) {
          const [x, z] = avenuePoint(
            corner,
            1.78 + (petal % 3) * 0.05,
            across * (0.24 + Math.floor(petal / 3) * 0.045),
          );
          disc(x, z, 0.024, flowers[(petal + corner) % flowers.length]);
        }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.strokeStyle = `${mix(theme.lawnBase, "#1d3a46", 0.35)}44`;
    context.lineWidth = 14;
    context.strokeRect(7, 7, size - 14, size - 14);
  });
}

/** Asphalt ring with curbs and a dashed center line; the lawn covers its middle. */
export function roadTexture(boardSize: BoardSize = DEFAULT_BOARD_SIZE) {
  const size = 1024;
  const unit = size / (innerHalf(boardSize) * 2);
  const road = ROAD_WIDTH * unit;
  return canvasTexture(size, size, (context) => {
    context.fillStyle = ASPHALT;
    context.fillRect(0, 0, size, size);
    context.strokeStyle = ROAD_PAINT;
    context.lineWidth = 4;
    context.setLineDash([22, 18]);
    context.strokeRect(road / 2, road / 2, size - road, size - road);
    context.setLineDash([]);
    context.strokeStyle = ROAD_CURB;
    context.lineWidth = 5;
    context.strokeRect(
      road - 3,
      road - 3,
      size - road * 2 + 6,
      size - road * 2 + 6,
    );
  });
}

/** A sign label: bold white letters with a dark outline, like a printed sticker. */
export function labelTexture(text: string) {
  return canvasTexture(640, 150, (context) => {
    context.lineJoin = "round";
    let size = 76;
    context.font = `900 ${size}px ${DISPLAY_FONT}`;
    while (size > 40 && context.measureText(text).width > 590) {
      size -= 2;
      context.font = `900 ${size}px ${DISPLAY_FONT}`;
    }
    context.strokeStyle = INK;
    context.lineWidth = 16;
    context.strokeText(text, 320, 78);
    context.fillStyle = "#fffaf0";
    context.fillText(text, 320, 78);
  });
}

/** The dice total, shown on a small scoreboard above the dice. */
export function scoreTexture(total: number, double: boolean) {
  return canvasTexture(160, 160, (context) => {
    context.fillStyle = "#173b4533";
    context.beginPath();
    context.roundRect(14, 20, 136, 132, 26);
    context.fill();
    context.fillStyle = double ? "#ffcf59" : "#fffaf0";
    context.strokeStyle = double ? "#b17d12" : "#2b6f9e";
    context.lineWidth = 9;
    context.beginPath();
    context.roundRect(10, 10, 136, 132, 26);
    context.fill();
    context.stroke();
    context.fillStyle = INK;
    context.font = `900 92px ${DISPLAY_FONT}`;
    context.fillText(String(total), 78, 82);
  });
}

/** A floating "+400K" for money gained on a tile, readable on any lot. */
export function gainTexture(text: string) {
  return canvasTexture(384, 128, (context) => {
    context.font = `900 88px ${DISPLAY_FONT}`;
    context.lineJoin = "round";
    context.lineWidth = 16;
    context.strokeStyle = "#8a5a00";
    context.strokeText(text, 192, 68);
    context.fillStyle = "#fff2a6";
    context.fillText(text, 192, 68);
  });
}

/** The little shield that floats over a protected property. */
export function shieldTexture() {
  return canvasTexture(128, 144, (context) => {
    const outer = new Path2D(
      "M64 8 118 27v43c0 37-23 61-54 68-31-7-54-31-54-68V27Z",
    );
    context.fillStyle = "#2f6fd0";
    context.fill(outer);
    context.lineWidth = 8;
    context.strokeStyle = "#fffdf6";
    context.stroke(outer);
    context.fillStyle = "#bfe3f7";
    context.fill(
      new Path2D("M64 26 100 39v31c0 25-15 43-36 50-21-7-36-25-36-50V39Z"),
    );
    context.lineWidth = 13;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#2f6fd0";
    context.beginPath();
    context.moveTo(44, 74);
    context.lineTo(58, 88);
    context.lineTo(86, 58);
    context.stroke();
  });
}

export function markerTexture(
  text: string,
  background: string,
  foreground: string,
) {
  return canvasTexture(128, 96, (context) => {
    context.fillStyle = background;
    context.fillRect(0, 0, 128, 96);
    context.fillStyle = foreground;
    context.font = `900 62px ${LABEL_FONT}`;
    context.fillText(text, 64, 50);
  });
}

export function noteTexture() {
  return canvasTexture(256, 128, (context) => {
    context.fillStyle = "#b9d98f";
    context.fillRect(0, 0, 256, 128);
    context.strokeStyle = "#689056";
    context.lineWidth = 7;
    context.strokeRect(9, 9, 238, 110);
    context.strokeStyle = "#8db470";
    context.lineWidth = 3;
    context.strokeRect(19, 19, 218, 90);
    for (const x of [42, 214]) {
      context.fillStyle = "#749955";
      context.beginPath();
      context.ellipse(x, 64, 18, 29, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#e4eec7";
      context.fillRect(x - 6, 51, 12, 26);
    }
    context.fillStyle = "#91b66a";
    context.beginPath();
    context.ellipse(128, 64, 39, 34, 0, 0, Math.PI * 2);
    context.fill();
  });
}

/** The face of a kept Chance/Fortune card lying beside its holder's cash. */
export function heldCardTexture(card: KeepCard) {
  const angel = card === "Guardian Angel";
  const escapeCard = isEscapeCard(card);
  const frame = angel
    ? "#e0a21c"
    : card === "ChanceFreeEscape"
      ? "#c94c24"
      : escapeCard
        ? "#215a85"
        : "#1f8f84";
  return canvasTexture(200, 280, (context) => {
    context.fillStyle = frame;
    context.fillRect(0, 0, 200, 280);
    context.fillStyle = PAPER;
    context.beginPath();
    context.roundRect(16, 16, 168, 248, 12);
    context.fill();
    context.fillStyle = angel
      ? "#ffd965"
      : card === "ChanceFreeEscape"
        ? "#fde0c2"
        : escapeCard
          ? "#b7edfa"
          : "#7fd6c8";
    context.beginPath();
    context.roundRect(28, 28, 144, 146, 8);
    context.fill();
    context.strokeStyle = INK;
    context.lineWidth = 5;
    if (angel) {
      context.fillStyle = "#ffffff";
      for (const side of [-1, 1]) {
        context.beginPath();
        context.ellipse(
          100 + side * 34,
          108,
          34,
          18,
          side * -0.5,
          0,
          Math.PI * 2,
        );
        context.fill();
        context.stroke();
      }
      context.fillStyle = "#f6d68a";
      context.beginPath();
      context.arc(100, 104, 18, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.strokeStyle = "#e3a422";
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(100, 68, 26, 8, 0, 0, Math.PI * 2);
      context.stroke();
    } else if (escapeCard) {
      // An open door marks the retained Island/Jail escape card.
      context.strokeRect(68, 54, 64, 100);
      context.beginPath();
      context.moveTo(68, 54);
      context.lineTo(110, 70);
      context.lineTo(110, 150);
      context.lineTo(68, 154);
      context.closePath();
      context.stroke();
      context.fillStyle = INK;
      context.beginPath();
      context.arc(98, 110, 4, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = INK;
      context.font = `900 104px ${DISPLAY_FONT}`;
      context.fillText("%", 100, 104);
    }
    // Printed lines stand in for the card text.
    context.fillStyle = frame;
    for (const [y, width] of [
      [198, 130],
      [222, 112],
      [246, 76],
    ]) {
      context.fillRect(100 - width / 2, y, width, 9);
    }
  });
}

/**
 * Vintage ornate card-back texture for the two 3D card stacks in the center
 * plaza: royal navy-blue KHÍ VẬN (left) and terracotta-orange CƠ HỘI (right).
 */
export function deckCardBackTexture(
  variant: "chance" | "fortune",
  locale: Locale,
) {
  const isFortune = variant === "fortune";
  const primary = isFortune ? "#1f537a" : "#c94c24";
  const deep = isFortune ? "#12344f" : "#8c2b10";
  const light = isFortune ? "#3478ab" : "#e36e38";
  const gold = "#f3cf72";
  const cream = "#faf3df";
  const title = isFortune
    ? locale === "fr"
      ? "DESTIN"
      : locale === "en"
        ? "FORTUNE"
        : "KHÍ VẬN"
    : locale === "fr"
      ? "CHANCE"
      : locale === "en"
        ? "CHANCE"
        : "CƠ HỘI";
  const subtitle = isFortune
    ? locale === "vi"
      ? "COMMUNITY CHEST"
      : "KHÍ VẬN"
    : locale === "vi"
      ? "CHANCE"
      : "CƠ HỘI";
  return canvasTexture(512, 360, (context) => {
    // Parchment outer border
    context.fillStyle = cream;
    context.fillRect(0, 0, 512, 360);

    // Rich shaded interior card panel
    const grad = context.createLinearGradient(0, 18, 512, 342);
    grad.addColorStop(0, light);
    grad.addColorStop(0.5, primary);
    grad.addColorStop(1, deep);
    context.fillStyle = grad;
    context.beginPath();
    context.roundRect(18, 18, 476, 324, 16);
    context.fill();

    // Ornate double gold frame + corner pips
    context.strokeStyle = gold;
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(30, 30, 452, 300, 10);
    context.stroke();
    context.lineWidth = 2.5;
    context.beginPath();
    context.roundRect(42, 42, 428, 276, 6);
    context.stroke();
    context.fillStyle = gold;
    for (const cx of [54, 458]) {
      for (const cy of [54, 306]) {
        context.beginPath();
        context.arc(cx, cy, 7, 0, Math.PI * 2);
        context.fill();
      }
    }

    // Center circular emblem medallion
    context.fillStyle = deep;
    context.beginPath();
    context.arc(256, 148, 72, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = gold;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(256, 148, 72, 0, Math.PI * 2);
    context.stroke();

    if (isFortune) {
      // Ornate golden treasure chest emblem
      context.fillStyle = "#b56a2c";
      context.strokeStyle = gold;
      context.lineWidth = 4;
      context.beginPath();
      context.roundRect(210, 134, 92, 54, 7);
      context.fill();
      context.stroke();
      // Domed lid + gold coin glow
      context.fillStyle = "#d98e3b";
      context.beginPath();
      context.roundRect(206, 108, 100, 28, [14, 14, 4, 4]);
      context.fill();
      context.stroke();
      // Gleaming coins peaking at seam
      context.fillStyle = "#ffe066";
      for (const dx of [-24, -8, 8, 24]) {
        context.beginPath();
        context.arc(256 + dx, 134, 8, 0, Math.PI * 2);
        context.fill();
      }
      // Brass center lock clasp
      context.fillStyle = gold;
      context.beginPath();
      context.roundRect(247, 130, 18, 22, 4);
      context.fill();
      context.fillStyle = deep;
      context.beginPath();
      context.arc(256, 140, 3.5, 0, Math.PI * 2);
      context.fill();
    } else {
      // Bold vintage golden "?" emblem
      context.fillStyle = gold;
      context.font = `900 116px ${DISPLAY_FONT}`;
      context.fillText("?", 256, 154);
    }

    // Vintage cream banner at bottom with title
    context.fillStyle = cream;
    context.strokeStyle = gold;
    context.lineWidth = 4;
    context.beginPath();
    context.roundRect(82, 232, 348, 66, 10);
    context.fill();
    context.stroke();

    context.fillStyle = deep;
    fitText(context, title, 256, 259, 316, 40, 900, LABEL_FONT);
    context.fillStyle = primary;
    fitText(context, subtitle, 256, 286, 300, 16, 800, LABEL_FONT);
  });
}
