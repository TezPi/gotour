import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";

// Every printed tile lives in one texture, so the whole track is one draw call
// instead of one per tile. A changed tile uploads its own cell only.

const MAX_WIDTH = 2048;
/** Margin repeating a tile's edge colours, so mipmaps never mix neighbours. */
const GUTTER = 16;

export type AtlasCell = { x: number; y: number; width: number; height: number };

/** Packs the cells in rows, in order; `x`/`y` exclude the gutter. */
export function packCells(
  sizes: readonly { width: number; height: number }[],
  maxWidth = MAX_WIDTH,
) {
  const cells: AtlasCell[] = [];
  let x = 0;
  let y = 0;
  let row = 0;
  let width = 0;
  for (const size of sizes) {
    const outerWidth = size.width + GUTTER * 2;
    const outerHeight = size.height + GUTTER * 2;
    if (x > 0 && x + outerWidth > maxWidth) {
      x = 0;
      y += row;
      row = 0;
    }
    cells.push({ x: x + GUTTER, y: y + GUTTER, ...size });
    x += outerWidth;
    row = Math.max(row, outerHeight);
    width = Math.max(width, x);
  }
  return { cells, width, height: y + row };
}

/** What to print on one tile. The same key always paints the same picture. */
export type TilePrint = { key: string; paint: () => THREE.CanvasTexture };

export function useTileAtlas(
  sizes: readonly { width: number; height: number }[],
  prints: readonly TilePrint[],
) {
  const { gl, invalidate } = useThree();
  const atlas = useMemo(() => {
    const { cells, width, height } = packCells(sizes);
    // Storage only: the cells are copied in below.
    const texture = new THREE.DataTexture(null, width, height);
    texture.source.dataReady = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.flipY = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return { cells, texture, printed: [] as string[] };
  }, [sizes]);

  // A restored graphics context comes back with an empty texture.
  const [restored, setRestored] = useState(0);
  useEffect(() => {
    const canvas = gl.domElement;
    const reprint = () => {
      atlas.printed.length = 0;
      setRestored((count) => count + 1);
    };
    canvas.addEventListener("webglcontextrestored", reprint);
    return () => canvas.removeEventListener("webglcontextrestored", reprint);
  }, [gl, atlas]);

  useLayoutEffect(
    () => () => {
      atlas.printed.length = 0;
      atlas.texture.dispose();
    },
    [atlas],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: a restored context must print every cell again.
  useLayoutEffect(() => {
    const { cells, texture, printed } = atlas;
    const changed: number[] = [];
    for (let index = 0; index < prints.length; index++)
      if (printed[index] !== prints[index].key) changed.push(index);
    if (!changed.length) return;
    gl.initTexture(texture);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    const stamp = new THREE.CanvasTexture(canvas);
    const corner = new THREE.Vector2();
    for (const [order, index] of changed.entries()) {
      const { x, y, width, height } = cells[index];
      const art: HTMLCanvasElement = prints[index].paint().image;
      canvas.width = width + GUTTER * 2;
      canvas.height = height + GUTTER * 2;
      context.drawImage(art, 0, 0, canvas.width, canvas.height);
      context.drawImage(art, GUTTER, GUTTER, width, height);
      // Each copy would rebuild the mipmaps; only the last one needs to.
      texture.generateMipmaps = order === changed.length - 1;
      gl.copyTextureToTexture(
        stamp,
        texture,
        null,
        corner.set(x - GUTTER, y - GUTTER),
      );
      printed[index] = prints[index].key;
    }
    texture.generateMipmaps = true;
    invalidate();
  }, [atlas, prints, gl, invalidate, restored]);

  return atlas;
}
