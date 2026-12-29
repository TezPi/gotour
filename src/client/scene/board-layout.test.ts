import { describe, expect, it } from "vitest";
import { BOARD, BOARD_SIZE } from "../../shared/board/index.js";
import type { Seat } from "../../shared/engine/index.js";
import {
  BOARD_HALF,
  buildingBand,
  buildingBandZ,
  faceRotation,
  innerHalf,
  isCorner,
  LOT_ASPECT,
  LOT_TOP,
  lotDepth,
  lotWidth,
  passingSpot,
  pawnSpot,
  priceBand,
  priceBandZ,
  ROAD_WIDTH,
  reserveAnchor,
  screenPoint,
  screenTop,
  tileCenter,
  tilePoint,
  tileRotation,
  tileSize,
  visibleFaces,
} from "./board-layout.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

function screen(index: number) {
  const [x, z] = tileCenter(index);
  return screenPoint(x, LOT_TOP, z);
}

/** World direction of a tile-local axis after a y rotation. */
function rotate(rotation: number, x: number, z: number) {
  return [
    x * Math.cos(rotation) + z * Math.sin(rotation),
    -x * Math.sin(rotation) + z * Math.cos(rotation),
  ] as const;
}

function screenDirection(x: number, z: number) {
  const [ax, ay] = screenPoint(0, 0, 0);
  const [bx, by] = screenPoint(x, 0, z);
  return [bx - ax, by - ay] as const;
}

describe("board layout", () => {
  it("puts Start in front and the other corners left, back and right", () => {
    const corners = [0, 8, 16, 24].map(screen);
    const [start, island, championship, worldTour] = corners;
    const ys = corners.map(([, y]) => y);
    const xs = corners.map(([x]) => x);
    expect(start[1]).toBe(Math.min(...ys));
    expect(championship[1]).toBe(Math.max(...ys));
    expect(island[0]).toBe(Math.min(...xs));
    expect(worldTour[0]).toBe(Math.max(...xs));
    expect(Math.abs(start[0])).toBeLessThan(1e-9);
  });

  it("leaves Start towards the left and runs clockwise on screen", () => {
    expect(screen(1)[0]).toBeLessThan(screen(0)[0]);
    expect(screen(31)[0]).toBeGreaterThan(screen(0)[0]);
    // Shoelace sum over screen points: negative means clockwise with y up.
    let area = 0;
    for (let index = 0; index < BOARD_SIZE; index++) {
      const [x1, y1] = screen(index);
      const [x2, y2] = screen((index + 1) % BOARD_SIZE);
      area += x1 * y2 - x2 * y1;
    }
    expect(area).toBeLessThan(0);
  });

  it("tiles every lot inside the square without overlaps", () => {
    const rectangles = BOARD.map((tile) => {
      const [x, z] = tileCenter(tile.index);
      const [along, depth] = tileSize(tile.index);
      const [ax, az] = rotate(tileRotation(tile.index), along, depth);
      const halfX = Math.abs(ax) / 2;
      const halfZ = Math.abs(az) / 2;
      return {
        minX: x - halfX,
        maxX: x + halfX,
        minZ: z - halfZ,
        maxZ: z + halfZ,
      };
    });
    let area = 0;
    for (const [index, a] of rectangles.entries()) {
      expect(a.minX).toBeGreaterThanOrEqual(-BOARD_HALF - 1e-9);
      expect(a.maxX).toBeLessThanOrEqual(BOARD_HALF + 1e-9);
      expect(a.minZ).toBeGreaterThanOrEqual(-BOARD_HALF - 1e-9);
      expect(a.maxZ).toBeLessThanOrEqual(BOARD_HALF + 1e-9);
      area += (a.maxX - a.minX) * (a.maxZ - a.minZ);
      for (const b of rectangles.slice(index + 1)) {
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
        expect(overlapX <= 1e-9 || overlapZ <= 1e-9).toBe(true);
      }
    }
    // Lots and corners exactly fill the ring around the inner square.
    expect(area).toBeCloseTo(4 * BOARD_HALF ** 2 - 4 * innerHalf() ** 2, 9);
  });

  it("makes lots deeper than wide with square corners and room for labels at every size", () => {
    for (const boardSize of [32, 40, 48] as const)
      for (let index = 0; index < boardSize; index++) {
        const [along, depth] = tileSize(index, boardSize);
        expect(depth).toBeCloseTo(lotDepth(boardSize));
        expect(depth / along).toBeCloseTo(
          isCorner(index, boardSize) ? 1 : LOT_ASPECT,
        );
        expect(
          depth - buildingBand(boardSize) - priceBand(boardSize),
        ).toBeGreaterThan(lotWidth(boardSize) * 0.39);
        expect(along).toBeGreaterThan(0.73);
      }
  });

  it("prints every face upright and left to right on screen", () => {
    for (const tile of BOARD) {
      const rotation = faceRotation(tile.index);
      // Canvas right is plane +x; canvas top is plane +y, laid flat as -z.
      const [rightX] = screenDirection(...rotate(rotation, 1, 0));
      const [, upY] = screenDirection(...rotate(rotation, 0, -1));
      expect(rightX).toBeGreaterThan(0);
      expect(upY).toBeGreaterThan(0);
    }
  });

  it("keeps the building plot at the top of each lot on screen", () => {
    for (const tile of BOARD) {
      if (tile.index % 8 === 0) continue;
      const band = tilePoint(tile.index, 0, buildingBandZ(tile.index));
      const print = tilePoint(
        tile.index,
        0,
        -screenTop(tile.index) * (lotDepth() / 2 - buildingBand()),
      );
      expect(screenPoint(band[0], LOT_TOP, band[1])[1]).toBeGreaterThan(
        screenPoint(print[0], LOT_TOP, print[1])[1],
      );
    }
  });

  it("prints the price strip below the city ground, clear of its buildings", () => {
    // The name sits on the ground between the building plot and the strip.
    expect(lotDepth() - buildingBand() - priceBand()).toBeGreaterThan(
      lotDepth() * 0.29,
    );
    for (const tile of BOARD) {
      if (tile.index % 8 === 0) continue;
      const [bandX, bandZ] = tilePoint(
        tile.index,
        0,
        buildingBandZ(tile.index),
      );
      const [priceX, priceZ] = tilePoint(tile.index, 0, priceBandZ(tile.index));
      expect(screenPoint(priceX, LOT_TOP, priceZ)[1]).toBeLessThan(
        screenPoint(bandX, LOT_TOP, bandZ)[1],
      );
      // The strip ends exactly at the lot's screen-bottom edge.
      expect(Math.abs(priceBandZ(tile.index)) + priceBand() / 2).toBeCloseTo(
        lotDepth() / 2,
        9,
      );
    }
  });

  it("turns facades toward the camera", () => {
    for (const tile of BOARD) {
      const [faceX, faceZ] = visibleFaces(tile.index);
      for (const [x, z] of [
        [faceX, 0],
        [0, faceZ],
      ] as const) {
        const [, depth] = screenDirection(
          ...rotate(tileRotation(tile.index), x, z),
        );
        // Moving toward a visible face moves toward the camera: down the screen.
        expect(depth).toBeLessThan(0);
      }
    }
  });

  it("stands lot pawns on the road in front of their own lot", () => {
    for (const tile of BOARD) {
      if (tile.index % 8 === 0) continue;
      for (const seat of SEATS) {
        const [x, z] = pawnSpot(seat, tile.index);
        const ring = Math.max(Math.abs(x), Math.abs(z));
        expect(ring).toBeGreaterThan(innerHalf() - ROAD_WIDTH + 0.1);
        expect(ring).toBeLessThan(innerHalf() - 0.1);
        // Measured along the side, the pawn stays within its own lot.
        const [cx, cz] = tileCenter(tile.index);
        const along = Math.min(Math.abs(x - cx), Math.abs(z - cz));
        expect(along).toBeLessThan(0.5);
      }
    }
  });

  it("stands corner pawns on the free inner quarter of the corner", () => {
    for (const index of [0, 8, 16, 24]) {
      const [cx, cz] = tileCenter(index);
      for (const seat of SEATS) {
        const [x, z] = pawnSpot(seat, index);
        // Closer to the board center than the corner's own center, on both axes.
        expect(Math.abs(x)).toBeLessThan(Math.abs(cx));
        expect(Math.abs(z)).toBeLessThan(Math.abs(cz));
        expect(Math.min(Math.abs(x), Math.abs(z))).toBeGreaterThan(innerHalf());
      }
    }
  });

  it("never lets two different players' pawns collide", () => {
    const spots = BOARD.flatMap((tile) =>
      SEATS.map((seat) => ({
        seat,
        tile: tile.index,
        at: pawnSpot(seat, tile.index),
      })),
    );
    for (const [index, a] of spots.entries())
      for (const b of spots.slice(index + 1)) {
        if (a.seat === b.seat) continue;
        const distance = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
        expect(
          distance,
          `${a.seat}@${a.tile} / ${b.seat}@${b.tile}`,
        ).toBeGreaterThan(0.3);
      }
  });

  it("turns passing pawns on the road, clear of every standing pawn", () => {
    const standing = BOARD.flatMap((tile) =>
      SEATS.map((seat) => pawnSpot(seat, tile.index)),
    );
    for (const index of [0, 8, 16, 24]) {
      const [cx, cz] = tileCenter(index);
      for (const seat of SEATS) {
        const [x, z] = passingSpot(seat, index);
        // On the road's corner square, beside its own corner, never on it.
        for (const at of [x, z]) {
          expect(Math.abs(at)).toBeGreaterThan(innerHalf() - ROAD_WIDTH);
          expect(Math.abs(at)).toBeLessThan(innerHalf() - 0.15);
        }
        expect(Math.sign(x)).toBe(Math.sign(cx));
        expect(Math.sign(z)).toBe(Math.sign(cz));
        for (const [sx, sz] of standing)
          expect(Math.hypot(x - sx, z - sz)).toBeGreaterThan(0.34);
      }
    }
  });

  it("passes lots on the spot where a pawn would stop", () => {
    for (const tile of BOARD) {
      if (tile.index % 8 === 0) continue;
      for (const seat of SEATS)
        expect(passingSpot(seat, tile.index)).toEqual(
          pawnSpot(seat, tile.index),
        );
    }
  });

  it("puts each cash reserve beside its corner HUD", () => {
    const [left, right, bottom, top] = [-1, 1, -1, 1];
    const expected: readonly (readonly [number, number])[] = [
      [left, bottom],
      [left, top],
      [right, top],
      [right, bottom],
    ];
    for (const seat of SEATS) {
      const [x, z] = reserveAnchor(seat).position;
      const [sx, sy] = screenPoint(x, 0, z);
      expect(Math.sign(sx)).toBe(expected[seat][0]);
      expect(Math.sign(sy)).toBe(expected[seat][1]);
    }
  });

  it("assigns distinct finite pawn spots and reserve anchors for all 8 seats", () => {
    const allSeats: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];
    for (const tile of BOARD) {
      const spots = allSeats.map((seat) => pawnSpot(seat, tile.index));
      for (const [i, a] of spots.entries()) {
        expect(Number.isFinite(a[0]) && Number.isFinite(a[1])).toBe(true);
        for (const b of spots.slice(i + 1)) {
          expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.14);
        }
      }
    }
    const anchors = allSeats.map((seat) => reserveAnchor(seat).position);
    for (const [i, a] of anchors.entries()) {
      expect(Number.isFinite(a[0]) && Number.isFinite(a[1])).toBe(true);
      for (const b of anchors.slice(i + 1)) {
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.5);
      }
    }
  });

  it("packs 40 and 48-tile boards inside the same square ring without overlaps", () => {
    const allSeats: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];
    for (const boardSize of [40, 48] as const) {
      const rectangles = Array.from({ length: boardSize }, (_, index) => {
        const [x, z] = tileCenter(index, boardSize);
        const [along, depth] = tileSize(index, boardSize);
        const [ax, az] = rotate(tileRotation(index, boardSize), along, depth);
        const halfX = Math.abs(ax) / 2;
        const halfZ = Math.abs(az) / 2;
        return {
          minX: x - halfX,
          maxX: x + halfX,
          minZ: z - halfZ,
          maxZ: z + halfZ,
        };
      });
      let area = 0;
      for (const [index, a] of rectangles.entries()) {
        expect(a.minX).toBeGreaterThanOrEqual(-BOARD_HALF - 1e-9);
        expect(a.maxX).toBeLessThanOrEqual(BOARD_HALF + 1e-9);
        expect(a.minZ).toBeGreaterThanOrEqual(-BOARD_HALF - 1e-9);
        expect(a.maxZ).toBeLessThanOrEqual(BOARD_HALF + 1e-9);
        area += (a.maxX - a.minX) * (a.maxZ - a.minZ);
        for (const b of rectangles.slice(index + 1)) {
          const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
          const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
          expect(overlapX <= 1e-9 || overlapZ <= 1e-9).toBe(true);
        }
      }
      expect(area).toBeCloseTo(
        4 * BOARD_HALF ** 2 - 4 * innerHalf(boardSize) ** 2,
        9,
      );

      for (let tile = 0; tile < boardSize; tile++) {
        const rotation = faceRotation(tile, boardSize);
        const [rightX] = screenDirection(...rotate(rotation, 1, 0));
        const [, upY] = screenDirection(...rotate(rotation, 0, -1));
        expect(rightX).toBeGreaterThan(0);
        expect(upY).toBeGreaterThan(0);
        const spots = allSeats.map((seat) => pawnSpot(seat, tile, boardSize));
        for (const [i, a] of spots.entries()) {
          expect(Number.isFinite(a[0]) && Number.isFinite(a[1])).toBe(true);
          for (const b of spots.slice(i + 1)) {
            expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.11);
          }
        }
      }
    }
  });
});

describe("modelled cities", () => {
  const seats: readonly Seat[] = [0, 1, 2, 3, 4, 5, 6, 7];

  it("keeps every pawn on the park road, clear of the others", () => {
    for (const boardSize of [32, 40, 48])
      for (let tile = 0; tile < boardSize; tile++) {
        const spots = seats.map((seat) =>
          pawnSpot(seat, tile, boardSize, true),
        );
        for (const [x, z] of spots) {
          const out = Math.max(Math.abs(x), Math.abs(z));
          expect(out).toBeLessThan(innerHalf(boardSize));
          expect(out).toBeGreaterThan(innerHalf(boardSize) - ROAD_WIDTH);
        }
        for (const [i, [x, z]] of spots.entries())
          for (const [u, v] of spots.slice(i + 1))
            expect(Math.hypot(x - u, z - v)).toBeGreaterThan(0.12);
      }
  });

  it("spreads the cash piles over the pavement, off the stairs", () => {
    const anchors = seats.map((seat) => reserveAnchor(seat, true).position);
    for (const [x, z] of anchors)
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeGreaterThan(BOARD_HALF);
    for (const [i, [x, z]] of anchors.entries()) {
      // Both stairs climb to the board 1.2 units off the middle of a front side.
      expect(Math.hypot(x + 1.2, z - 5.4)).toBeGreaterThan(1.4);
      expect(Math.hypot(x - 5.4, z + 1.2)).toBeGreaterThan(1.4);
      for (const [u, v] of anchors.slice(i + 1))
        expect(Math.hypot(x - u, z - v)).toBeGreaterThan(1.9);
    }
  });
});
