import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CityMapId } from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { LAWN_TOP } from "./board-layout.js";
import { useCity } from "./miniatures.js";
import {
  SAIGON_ROAD_Y,
  VehicleFleet,
  type VehicleSpec,
} from "./SaigonCitySurround.js";
import {
  CAROUSEL,
  CENTERPIECE,
  FERRIS_WHEEL,
  HELIPAD,
  POND,
} from "./town-layout.js";

// The ten modelled cities. `tools/art/cities/game.py` writes one GLB per map:
// the streets around the board (`city`), its great sight (`hero`), four smaller
// ones (`park0-3`) and the houses and hotel of the country. Repeated models are
// stored once and placed by reference, so each layer draws as one batch.

type Placed = {
  readonly geometry: THREE.BufferGeometry;
  readonly matrix: THREE.Matrix4;
};

function layerMaterial(layer: string, atmosphere: AtmosphereMode) {
  const night = atmosphere === "night";
  const sunset = atmosphere === "sunset";
  const looks: Record<string, THREE.MeshStandardMaterialParameters> = {
    glass: {
      roughness: 0.2,
      metalness: 0.36,
      emissive: "#ffc65c",
      emissiveIntensity: night ? 0.55 : sunset ? 0.16 : 0,
    },
    glow: {
      roughness: 0.25,
      emissive: "#ffcf6b",
      emissiveIntensity: night ? 1.9 : sunset ? 1.1 : 0.3,
      toneMapped: atmosphere === "day",
    },
    water: { roughness: 0.12, metalness: 0.2 },
    metal: { roughness: 0.32, metalness: 0.42 },
  };
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02,
    ...looks[layer],
  });
}

/** One batched mesh per material layer over every placed model. */
function batchLayers(
  groups: readonly THREE.Object3D[],
  atmosphere: AtmosphereMode,
): THREE.BatchedMesh[] {
  const layers = new Map<string, Placed[]>();
  for (const group of groups) {
    group.updateMatrixWorld(true);
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const layer = (node.material as THREE.Material).name;
      const placed = layers.get(layer) ?? [];
      placed.push({ geometry: node.geometry, matrix: node.matrixWorld });
      layers.set(layer, placed);
    });
  }
  return [...layers].map(([layer, placed]) => {
    const shapes = [...new Set(placed.map(({ geometry }) => geometry))];
    const batch = new THREE.BatchedMesh(
      placed.length,
      shapes.reduce((n, shape) => n + shape.attributes.position.count, 0),
      shapes.reduce((n, shape) => n + (shape.index?.count ?? 0), 0),
      layerMaterial(layer, atmosphere),
    );
    batch.name = layer;
    // The city runs past the screen: skip each model outside the view.
    batch.frustumCulled = batch.sortObjects = false;
    batch.receiveShadow = layer !== "glow";
    batch.castShadow = layer === "solid" || layer === "metal";
    const ids = new Map(
      shapes.map((shape) => [shape, batch.addGeometry(shape)]),
    );
    for (const { geometry, matrix } of placed)
      batch.setMatrixAt(batch.addInstance(ids.get(geometry) ?? 0), matrix);
    return batch;
  });
}

function CityLayers({
  name,
  groups,
  atmosphere,
}: {
  name: string;
  groups: readonly THREE.Object3D[];
  atmosphere: AtmosphereMode;
}) {
  const root = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  // Batches are made where they are released: a disposed one cannot be reused.
  useLayoutEffect(() => {
    const batches = batchLayers(groups, atmosphere);
    root.current?.add(...batches);
    invalidate();
    return () => {
      for (const batch of batches) {
        batch.removeFromParent();
        batch.dispose();
        (batch.material as THREE.Material).dispose();
      }
    };
  }, [groups, atmosphere, invalidate]);
  return <group ref={root} name={name} />;
}

const RING_ROAD = 7.5;
const CITY_TRAFFIC: readonly VehicleSpec[] = [
  ["#f5c02e", 0.08, 1],
  ["#f5c02e", 0.125, 1],
  ["#d9534a", 0.36, 1],
  ["#f4f1ea", 0.61, 1],
  ["#f5c02e", 0.86, 1],
  ["#4a7fc0", 0.15, -1],
  ["#f5c02e", 0.42, -1],
  ["#4c9a78", 0.72, -1],
].map(([color, phase, dir]) => ({
  loopRadius: RING_ROAD,
  laneOffset: dir === 1 ? 0.3 : -0.3,
  dir: dir as 1 | -1,
  speed: 0.036,
  phase: phase as number,
  color: color as string,
  isBus: false,
}));

/** Streets, parks and towers around the board. */
export function CitySurround({
  map,
  atmosphere,
  animated = true,
}: {
  map: CityMapId;
  atmosphere: AtmosphereMode;
  animated?: boolean;
}) {
  const nodes = useCity(map);
  const groups = useMemo(() => (nodes ? [nodes.city] : []), [nodes]);
  return (
    <group name={`city-surround-${map}`}>
      <CityLayers name="streets" groups={groups} atmosphere={atmosphere} />
      <mesh
        position={[0, SAIGON_ROAD_Y - 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#6d7072" roughness={0.95} />
      </mesh>
      <VehicleFleet
        specs={CITY_TRAFFIC}
        isBus={false}
        animated={animated}
        atmosphere={atmosphere}
      />
    </group>
  );
}

// The great sight stands behind the dice; a smaller one takes each corner that
// the town keeps free for a landmark. Sizes fit the envelopes in town-layout.
const HERO_SCALE = 0.46;
const PARK_SCALE = 0.56;
const PARKS = [FERRIS_WHEEL, CAROUSEL, POND, HELIPAD];

export function CitySights({
  map,
  atmosphere,
}: {
  map: CityMapId;
  atmosphere: AtmosphereMode;
}) {
  const nodes = useCity(map);
  const groups = useMemo(() => {
    if (!nodes) return [];
    const place = (name: string, x: number, z: number, scale: number) => {
      const sight = nodes[name].clone();
      sight.position.set(x, LAWN_TOP, z);
      sight.scale.setScalar(scale);
      return sight;
    };
    return [
      place("hero", CENTERPIECE.offset, CENTERPIECE.offset, HERO_SCALE),
      ...PARKS.map(({ position: [x, z] }, i) =>
        place(`park${i}`, x, z, PARK_SCALE),
      ),
    ];
  }, [nodes]);
  return (
    <CityLayers name="city-sights" groups={groups} atmosphere={atmosphere} />
  );
}
