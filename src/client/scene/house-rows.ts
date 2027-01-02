import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { CountryMapId } from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { mesh, useMiniatures } from "./miniatures.js";

const STYLES = 20;
const FIRST: Record<CountryMapId, number> = {
  vn: 13,
  world: 0,
  jp: 4,
  kr: 10,
  cn: 6,
  us: 1,
  fr: 2,
  it: 8,
  gb: 15,
  eg: 11,
};

export function streetStyles(
  board: readonly { kind: string }[],
  map: CountryMapId,
) {
  let next = FIRST[map];
  return board.map((tile) => (tile.kind === "city" ? next++ % STYLES : -1));
}

export function windowLight(atmosphere: AtmosphereMode) {
  const night = atmosphere === "night";
  const sunset = atmosphere === "sunset";
  return {
    color: night ? "#ffeb9c" : sunset ? "#ffd88a" : "#4c88ad",
    emissive: night ? "#ffbf47" : sunset ? "#ffaa3d" : "#1d3d52",
    emissiveIntensity: night ? 1.4 : sunset ? 0.65 : 0.08,
    roughness: 0.2,
    metalness: atmosphere === "day" ? 0.45 : 0.1,
    toneMapped: atmosphere === "day",
  };
}

// One batch per material across all styles. Reuse slots during construction
// and after a reconnect, even if an earlier property changes its house count.
export function useHouseRows(
  atmosphere: AtmosphereMode,
  board: readonly { kind: string }[],
  map: CountryMapId,
) {
  const nodes = useMiniatures("houses");
  const rows = useMemo(() => {
    const styles = streetStyles(board, map);
    const group = new THREE.Group();
    function layer(
      name: "body" | "trim" | "glass",
      params: THREE.MeshStandardMaterialParameters,
    ) {
      const shapes = Array.from(
        { length: STYLES },
        (_, i) =>
          mesh(nodes, `home${String(i).padStart(2, "0")}_${name}`).geometry,
      );
      const material = new THREE.MeshStandardMaterial(params);
      const batch = new THREE.BatchedMesh(
        board.length * 3,
        shapes.reduce((n, g) => n + g.attributes.position.count, 0),
        shapes.reduce((n, g) => n + g.index.count, 0),
        material,
      );
      batch.frustumCulled =
        batch.perObjectFrustumCulled =
        batch.sortObjects =
          false;
      batch.castShadow = batch.receiveShadow = name !== "glass";
      const ids = shapes.map((shape) => batch.addGeometry(shape));
      // A hidden first slot gives each batch its final shader, colour included,
      // before the first house is built.
      batch.setVisibleAt(batch.addInstance(ids[0]), false);
      if (name === "trim") batch.setColorAt(0, new THREE.Color("#ffffff"));
      group.add(batch);
      return { batch, material, ids };
    }
    const layers: ReturnType<typeof layer>[] = [];
    let slot = 0;
    return {
      group,
      mount() {
        layers.push(
          layer("body", {
            vertexColors: true,
            roughness: 0.78,
            metalness: 0.05,
          }),
          layer("trim", {
            vertexColors: true,
            roughness: 0.55,
            metalness: 0.14,
          }),
          layer("glass", windowLight(atmosphere)),
        );
        return () => {
          group.clear();
          for (const { batch, material } of layers) {
            batch.dispose();
            material.dispose();
          }
          layers.length = 0;
        };
      },
      reset() {
        slot = 0;
      },
      add(tile: number, matrix: THREE.Matrix4, owner: THREE.Color) {
        for (const { batch, ids } of layers) {
          const id = ids[styles[tile]];
          if (slot === batch.instanceCount) batch.addInstance(id);
          else {
            batch.setGeometryIdAt(slot, id);
            batch.setVisibleAt(slot, true);
          }
          batch.setMatrixAt(slot, matrix);
        }
        layers[1].batch.setColorAt(slot++, owner);
      },
      finish() {
        for (const { batch } of layers) {
          batch.visible = slot > 0;
          for (let i = slot; i < batch.instanceCount; i++)
            batch.setVisibleAt(i, false);
        }
      },
    };
  }, [nodes, atmosphere, board, map]);
  useEffect(() => rows.mount(), [rows]);
  return rows;
}
