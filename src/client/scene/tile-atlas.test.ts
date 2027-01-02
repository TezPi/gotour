import { describe, expect, it } from "vitest";
import { packCells } from "./tile-atlas.js";

const sizes = Array.from({ length: 32 }, (_, index) =>
  index % 8 ? { width: 256, height: 384 } : { width: 384, height: 384 },
);

describe("packCells", () => {
  it("keeps every tile inside the texture with room for its margin", () => {
    const { cells, width, height } = packCells(sizes);
    expect(cells).toHaveLength(sizes.length);
    expect(width).toBeLessThanOrEqual(2048);
    cells.forEach((cell, index) => {
      expect(cell).toMatchObject(sizes[index]);
      expect(cell.x).toBeGreaterThanOrEqual(16);
      expect(cell.y).toBeGreaterThanOrEqual(16);
      expect(cell.x + cell.width + 16).toBeLessThanOrEqual(width);
      expect(cell.y + cell.height + 16).toBeLessThanOrEqual(height);
    });
  });

  it("leaves two margins between neighbouring tiles", () => {
    const { cells } = packCells(sizes);
    for (const a of cells)
      for (const b of cells) {
        if (a === b) continue;
        const apart =
          a.x + a.width + 32 <= b.x ||
          b.x + b.width + 32 <= a.x ||
          a.y + a.height + 32 <= b.y ||
          b.y + b.height + 32 <= a.y;
        expect(apart).toBe(true);
      }
  });
});
