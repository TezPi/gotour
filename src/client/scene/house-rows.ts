import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  type ClassicMapId,
  type CountryMapId,
  isCityMapId,
} from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import {
  cityBuilding,
  citySkyOf,
  mesh,
  useCity,
  useMiniatures,
} from "./miniatures.js";
import { cityPlastic } from "./toy-shading.js";

const STYLES = 20;
const FIRST: Record<ClassicMapId, number> = {
  vn: 13,
  saigon: 14,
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
  count = STYLES,
) {
  let next = isCityMapId(map) ? 0 : FIRST[map];
  return board.map((tile) => (tile.kind === "city" ? next++ % count : -1));
}

export function windowLight(
  atmosphere: AtmosphereMode,
  city: THREE.MeshStandardMaterialParameters | null,
): THREE.MeshStandardMaterialParameters {
  // By day the panes of a city house keep the colours of its design.
  if (city && atmosphere === "day") return { ...city, roughness: 0.22 };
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
  const city = useCity(map);
  const rows = useMemo(() => {
    const homes = city
      ? Object.keys(city)
          .filter((name) => /^home\d+$/.test(name))
          .map((name) => cityBuilding(city[name]))
      : Array.from({ length: STYLES }, (_, i) => {
          const name = `home${String(i).padStart(2, "0")}`;
          return {
            body: mesh(nodes, `${name}_body`).geometry,
            trim: mesh(nodes, `${name}_trim`).geometry,
            glass: mesh(nodes, `${name}_glass`).geometry,
          };
        });
    const plastic = city && cityPlastic(citySkyOf(city));
    const styles = streetStyles(board, map, homes.length);
    const group = new THREE.Group();
    function layer(
      name: "body" | "trim" | "glass",
      params: THREE.MeshStandardMaterialParameters,
    ) {
      const shapes = homes.map((home) => home[name]);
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
            ...plastic,
          }),
          layer("trim", {
            vertexColors: true,
            roughness: 0.55,
            metalness: 0.14,
            ...plastic,
          }),
          layer("glass", windowLight(atmosphere, plastic)),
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
  }, [nodes, city, atmosphere, board, map]);
  useEffect(() => rows.mount(), [rows]);
  return rows;
}
