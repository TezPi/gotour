import type { Seat } from "../../shared/engine/index.js";

// Board geometry in world units, shared by the scene and its tests.
//
// Lots are a little deeper than they are wide (`LOT_ASPECT`) and corners are
// squares of that depth, so the whole board keeps one footprint at every
// size. Start
// is the corner nearest the camera and play runs clockwise on screen, so a
// pawn leaving Start walks to the left, like a printed board whose start
// square is bottom-right. Rendering never changes a tile index; it only
// decides where that index sits.

export type Vec2 = readonly [number, number];
export type Vec3 = readonly [number, number, number];

/** Reference lot size that building and prop dimensions are modelled at. */
export const LOT_WIDTH = 1;
export const LOTS_PER_SIDE = 7;
/** Half the side of the whole board square, the same for every board size. */
export const BOARD_HALF = 5.05;
/** The corner size the landmarks are modelled at; they scale to the real one. */
export const CLASSIC_CORNER = 1.55;
export const ROAD_WIDTH = 0.62;
/** Half the lawn the town is laid out on; it scales to fill each board. */
export const TOWN_HALF = 2.88;
// A lot is printed in two parts, like the reference boards: the city ground
// at the screen-top end, with its buildings and name, and the price strip at
// the screen-bottom end. Both are shares of the lot's depth.
const BUILDING_SHARE = 0.43;
const PRICE_SHARE = 0.27;
export const LOT_GAP = 0.045;

export const BOARD_BOTTOM = -0.14;
export const BOARD_TOP = 0.24;
export const ROAD_TOP = 0.252;
export const LAWN_TOP = 0.258;
export const LOT_TOP = 0.3;
export const GROUND_Y = -0.3;
/** A modelled city's park lies on its board, not sunk into it. */
export const CITY_ROAD_TOP = LOT_TOP + 0.012;

/** Direction from the board center to the orthographic camera. */
export const CAMERA_OFFSET: Vec3 = [16, 16, 16];

/** Tiles along one side including its starting corner (8 for 32, 10 for 40, 12 for 48). */
export function sideSpan(boardSize = 32): number {
  return boardSize / 4;
}

/** Non-corner lots along one side (7 for 32, 9 for 40, 11 for 48). */
export function lotsPerSide(boardSize = 32): number {
  return sideSpan(boardSize) - 1;
}

/** Lot depth over lot width; 1 would make every tile a square. */
export const LOT_ASPECT = 1.36;

/** Lot width along play, so each board size fills the same footprint. */
export function lotWidth(boardSize = 32): number {
  return (BOARD_HALF * 2) / (lotsPerSide(boardSize) + 2 * LOT_ASPECT);
}

/** Lot depth toward the center, which is also the side of a corner. */
export function lotDepth(boardSize = 32): number {
  return lotWidth(boardSize) * LOT_ASPECT;
}

/** Half the side of the square enclosed by the lots. */
export function innerHalf(boardSize = 32): number {
  return BOARD_HALF - lotDepth(boardSize);
}

export function lawnHalf(boardSize = 32): number {
  return innerHalf(boardSize) - ROAD_WIDTH;
}

/** How much the town, laid out on `TOWN_HALF`, grows to fill this lawn. */
export function townScale(boardSize = 32): number {
  return lawnHalf(boardSize) / TOWN_HALF;
}

/** How much a corner landmark, modelled for `CLASSIC_CORNER`, shrinks. */
export function cornerScale(boardSize = 32): number {
  return lotDepth(boardSize) / CLASSIC_CORNER;
}

/** The plot at the screen-top end of the city ground where buildings stand. */
export function buildingBand(boardSize = 32): number {
  return lotDepth(boardSize) * BUILDING_SHARE;
}

/** The strip at the screen-bottom end of each lot with its price or rent. */
export function priceBand(boardSize = 32): number {
  return lotDepth(boardSize) * PRICE_SHARE;
}

type SideFrame = {
  /** Direction of play along this side. */
  readonly along: Vec2;
  /** Unit vector from this side toward the board center. */
  readonly inward: Vec2;
  /** Y rotation mapping lot-local +x to `along` and +z to `inward`. */
  readonly rotation: number;
  /** The two sides nearest the camera. Their screen-top end faces the center. */
  readonly front: boolean;
};

// Side 0 runs from Start (front corner) to the island (left corner), side 1 up
// to the championship (back corner), side 2 to the world tour (right corner)
// and side 3 back down to Start.
const SIDES: readonly SideFrame[] = [
  { along: [-1, 0], inward: [0, -1], rotation: Math.PI, front: true },
  { along: [0, -1], inward: [1, 0], rotation: Math.PI / 2, front: false },
  { along: [1, 0], inward: [0, 1], rotation: 0, front: false },
  { along: [0, 1], inward: [-1, 0], rotation: -Math.PI / 2, front: true },
];

export function tileSide(index: number, boardSize = 32): 0 | 1 | 2 | 3 {
  return (Math.floor(index / sideSpan(boardSize)) % 4) as 0 | 1 | 2 | 3;
}

export function sideFrame(side: number): SideFrame {
  return SIDES[side];
}

export function isCorner(index: number, boardSize = 32) {
  return index % sideSpan(boardSize) === 0;
}

/** [extent along play, extent toward the center] of a tile. */
export function tileSize(index: number, boardSize = 32): Vec2 {
  const depth = lotDepth(boardSize);
  return [isCorner(index, boardSize) ? depth : lotWidth(boardSize), depth];
}

function fromSide(side: number, u: number, v: number): Vec2 {
  // u runs along play from the middle of the side; v is the distance outward
  // from the board center.
  const { along, inward } = SIDES[side];
  return [along[0] * u - inward[0] * v, along[1] * u - inward[1] * v];
}

export function tileCenter(index: number, boardSize = 32): Vec2 {
  const span = sideSpan(boardSize);
  const step = index % span;
  const w = lotWidth(boardSize);
  const outward = BOARD_HALF - lotDepth(boardSize) / 2;
  return fromSide(
    tileSide(index, boardSize),
    step === 0 ? -outward : (step - span / 2) * w,
    outward,
  );
}

/**
 * Center of the bank printed on Start, as fractions of its texture (x to the
 * right, y down). Start's printed face is unrotated, so texture right is world
 * +x and texture down is world +z there.
 */
export const START_BANK_PRINT: Vec2 = [0.74, 0.27];

/** World x/z of the bank printed on Start, where bank money flies. */
export function startBankPoint(boardSize = 32): Vec2 {
  const [x, z] = tileCenter(0, boardSize);
  const side = lotDepth(boardSize);
  return [
    x + (START_BANK_PRINT[0] - 0.5) * side,
    z + (START_BANK_PRINT[1] - 0.5) * side,
  ];
}

/** Tile-local coordinates (x along play, z toward the center) to world x/z. */
export function tilePoint(
  index: number,
  localX: number,
  localZ: number,
  boardSize = 32,
): Vec2 {
  const [x, z] = tileCenter(index, boardSize);
  const { along, inward } = SIDES[tileSide(index, boardSize)];
  return [
    x + along[0] * localX + inward[0] * localZ,
    z + along[1] * localX + inward[1] * localZ,
  ];
}

export function tileRotation(index: number, boardSize = 32) {
  return SIDES[tileSide(index, boardSize)].rotation;
}

/**
 * Y rotation of a tile's printed face. Text reads left to right and stays
 * upright on screen on every side, as on the reference boards.
 */
export function faceRotation(index: number, boardSize = 32) {
  const { rotation, front } = SIDES[tileSide(index, boardSize)];
  return front ? rotation + Math.PI : rotation;
}

/**
 * Sign of the tile-local z axis that points up the screen. Buildings stand at
 * that end of a lot, so they never hide its printed name and price.
 */
export function screenTop(index: number, boardSize = 32): 1 | -1 {
  return SIDES[tileSide(index, boardSize)].front ? 1 : -1;
}

/** Tile-local z of the center of the building plot. */
export function buildingBandZ(index: number, boardSize = 32) {
  return (
    screenTop(index, boardSize) *
    (lotDepth(boardSize) / 2 - buildingBand(boardSize) / 2)
  );
}

/** Tile-local z of the center of the price strip. */
export function priceBandZ(index: number, boardSize = 32) {
  return (
    -screenTop(index, boardSize) *
    (lotDepth(boardSize) / 2 - priceBand(boardSize) / 2)
  );
}

/**
 * Signs of the tile-local x and z faces turned toward the camera. Windows and
 * doors go on these faces so every building shows its facade.
 */
export function visibleFaces(index: number, boardSize = 32): Vec2 {
  const { along, inward } = SIDES[tileSide(index, boardSize)];
  const along2 = CAMERA_OFFSET[0] * along[0] + CAMERA_OFFSET[2] * along[1];
  const inward2 = CAMERA_OFFSET[0] * inward[0] + CAMERA_OFFSET[2] * inward[1];
  return [along2 > 0 ? 1 : -1, inward2 > 0 ? 1 : -1];
}

const PAWN_SLOTS: readonly Vec2[] = [
  // Seats 0-3 retain exact classic corner & road clearances.
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
  // Seats 4-7 interleave cleanly inside the remaining road & corner bands.
  [0, -1.15],
  [0, 1.15],
  [-1.2, 0],
  [1.2, 0],
];

/**
 * Where a seat's pawn stands for a tile. Pawns walk on the road just inside
 * the lots, side by side, never on a printed amount or inside a building. A
 * modelled city fills its corners, so there they wait on the road beside one.
 */
export function pawnSpot(
  seat: Seat,
  index: number,
  boardSize = 32,
  city = false,
): Vec2 {
  const span = sideSpan(boardSize);
  const side = tileSide(index, boardSize);
  const step = index % span;
  const [slotAlong, slotAcross] = PAWN_SLOTS[seat] ?? PAWN_SLOTS[0];
  const w = lotWidth(boardSize);
  const inner = innerHalf(boardSize);
  if (city && isCorner(index, boardSize)) {
    // Mirrored, so the slots beside the neighbouring lot belong to one seat.
    const reach = inner - ROAD_WIDTH / 2 + 0.06;
    return fromSide(side, -reach + slotAlong * 0.17, reach + slotAcross * 0.17);
  }
  if (isCorner(index, boardSize)) {
    // The inner quarter of a corner square stays free of its landmark; on
    // small corners the pawns keep enough room to stay off the road.
    const reach = inner + Math.max(lotDepth(boardSize) / 4, 0.26);
    return fromSide(side, -reach - slotAlong * 0.19, reach + slotAcross * 0.19);
  }
  const scale = w / LOT_WIDTH;
  // The lots beside a corner share the road's corner square. Their pawns step
  // away from it, and slots mirror around each corner, so the only slots that
  // come close there always belong to the same seat.
  const towardCorner = step < span / 2 ? -1 : 1;
  const clearance =
    step === 1 || step === span - 1 ? (city ? 0.4 : 0.22) * scale : 0;
  return fromSide(
    side,
    (step - span / 2) * w -
      towardCorner * clearance +
      towardCorner * slotAlong * 0.17 * scale,
    inner - ROAD_WIDTH / 2 + slotAcross * 0.155,
  );
}

/**
 * Where a walking pawn touches down on a tile it only passes. A corner is
 * counted like any tile, but the pawn keeps to the road and turns on the road's
 * corner square instead of climbing onto the corner and back down.
 */
export function passingSpot(
  seat: Seat,
  index: number,
  boardSize = 32,
  city = false,
): Vec2 {
  if (!isCorner(index, boardSize))
    return pawnSpot(seat, index, boardSize, city);
  // On the road's corner square, a pawn's width inside its outer edge, clear
  // of the pawns standing on the lots beside it.
  const turn = innerHalf(boardSize) - 0.2;
  return fromSide(tileSide(index, boardSize), -turn, turn);
}

/**
 * Each seat keeps its cash reserve beside a board edge (1 per side for 1-4p, 2 per
 * side for 5-8p). A modelled city has a narrower pavement with stairs on its two
 * front sides: there the piles are smaller and stand clear of them. Keep these in
 * step with `taken` in tools/art/cities/city.py, which plants nothing under them.
 */
export function reserveAnchor(
  seat: Seat,
  city = false,
): {
  position: Vec2;
  rotation: number;
  scale: number;
} {
  const side = seat % 4;
  const { rotation, along } = SIDES[side];
  if (city) {
    const front = SIDES[side].front ? 1 : -1;
    const at = seat < 4 ? 1.45 : -4.3 * front;
    return {
      position: fromSide(side, at * (along[0] + along[1]), 5.78),
      rotation,
      scale: 0.8,
    };
  }
  return {
    position: fromSide(side, seat < 4 ? 0 : 2.35, BOARD_HALF + 1.2),
    rotation,
    scale: 1,
  };
}

/** Orthographic screen coordinates (x right, y up) of a world point. */
export function screenPoint(x: number, y: number, z: number): Vec2 {
  const [cx, cy, cz] = CAMERA_OFFSET;
  const length = Math.hypot(cx, cy, cz);
  const forward = [-cx / length, -cy / length, -cz / length];
  // right = forward × up(0, 1, 0)
  const right = [-forward[2], 0, forward[0]];
  const rightLength = Math.hypot(right[0], right[2]);
  const rx = right[0] / rightLength;
  const rz = right[2] / rightLength;
  // up = right × forward
  const ux = -rz * forward[1];
  const uy = rz * forward[0] - rx * forward[2];
  const uz = rx * forward[1];
  return [x * rx + z * rz, x * ux + y * uy + z * uz];
}
