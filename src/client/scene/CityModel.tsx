import { useFrame, useThree } from "@react-three/fiber";
import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import * as THREE from "three";
import {
  type BoardSize,
  type CityMapId,
  chanceVariant,
  type getBoard,
  type Tile,
} from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import {
  buildingBandZ,
  innerHalf,
  LOT_TOP,
  lotDepth,
  tileCenter,
  tilePoint,
  tileSide,
} from "./board-layout.js";
import { citySkyOf, useCity } from "./miniatures.js";
import { STANDS_STILL } from "./still-picture.js";
import { cityPlastic } from "./toy-shading.js";

// The ten modelled cities. `tools/art/cities/game.py` writes one GLB per map from
// the design itself: the streets with the body of the board (`city`), the park in
// its middle (`town`), what stands on the special tiles, the traffic (`ride*`,
// `mini*`), and the houses and hotel of the country. Repeated models are stored
// once and placed by reference, so each layer draws as one batch.

type Placed = {
  readonly geometry: THREE.BufferGeometry;
  readonly matrix: THREE.Matrix4;
};

function layerMaterial(
  layer: string,
  atmosphere: AtmosphereMode,
  sky: THREE.Texture,
) {
  const plastic = cityPlastic(sky);
  const night = atmosphere === "night";
  const sunset = atmosphere === "sunset";
  const looks: Record<string, THREE.MeshStandardMaterialParameters> = {
    glass: {
      roughness: 0.22,
      emissive: "#ffc65c",
      emissiveIntensity: night ? 0.55 : sunset ? 0.16 : 0,
    },
    glow: {
      roughness: 0.25,
      // By day a lamp glows in its own colour, as in the designs.
      emissive: night || sunset ? "#ffcf6b" : "#ffffff",
      emissiveIntensity: night ? 1.9 : sunset ? 1.1 : 0.7,
      toneMapped: atmosphere === "day",
    },
    water: { roughness: 0.18 },
    metal: { roughness: 0.34, metalness: 0.25 },
    matte: { roughness: 0.85 },
  };
  // Grass and leaves barely shine; only the physical material can say so.
  if (layer === "matte") {
    const matte = new THREE.MeshPhysicalMaterial({
      ...plastic,
      ...looks.matte,
    });
    matte.specularIntensity = 0.2;
    matte.defines = { ...plastic.defines, PHYSICAL: "" };
    return matte;
  }
  const material = new THREE.MeshStandardMaterial({
    ...plastic,
    ...looks[layer],
  });
  if (layer === "glow" && !night && !sunset)
    material.defines = { ...plastic.defines, OWN_GLOW: "" };
  return material;
}

/** One batched mesh per material layer over every placed model. */
function batchLayers(
  groups: readonly THREE.Object3D[],
  atmosphere: AtmosphereMode,
  sky: THREE.Texture,
  still: boolean,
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
      layerMaterial(layer, atmosphere, sky),
    );
    batch.name = layer;
    // The city runs past the screen: skip each model outside the view.
    batch.frustumCulled = batch.sortObjects = false;
    batch.receiveShadow = layer !== "glow";
    batch.castShadow = true;
    const ids = new Map(
      shapes.map((shape) => [shape, batch.addGeometry(shape)]),
    );
    for (const { geometry, matrix } of placed)
      batch.setMatrixAt(batch.addInstance(ids.get(geometry) ?? 0), matrix);
    batch.userData = { placed, still };
    return batch;
  });
}

function CityLayers({
  name,
  map,
  groups,
  atmosphere,
  drive,
}: {
  name: string;
  map: CityMapId;
  groups: readonly THREE.Object3D[];
  atmosphere: AtmosphereMode;
  /** Moves the groups each frame; the batches follow. */
  drive?: (seconds: number) => void;
}) {
  const root = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const sky = citySkyOf(useCity(map));
  const still = !drive;
  // Batches are made where they are released: a disposed one cannot be reused.
  useLayoutEffect(() => {
    const batches = batchLayers(groups, atmosphere, sky, still);
    root.current?.add(...batches);
    invalidate();
    return () => {
      for (const batch of batches) {
        batch.removeFromParent();
        batch.dispose();
        (batch.material as THREE.Material).dispose();
      }
    };
  }, [groups, atmosphere, sky, still, invalidate]);
  useFrame(({ clock }) => {
    if (!drive || !root.current) return;
    drive(clock.elapsedTime);
    for (const group of groups) group.updateMatrixWorld(true);
    for (const batch of root.current.children as THREE.BatchedMesh[]) {
      const placed: readonly Placed[] = batch.userData.placed;
      for (let i = 0; i < placed.length; i++)
        batch.setMatrixAt(i, placed[i].matrix);
    }
  });
  return <group ref={root} name={name} />;
}

/** Ground under the last street, where the model ends. */
const GROUND = -0.24;

// Traffic keeps to straight roads. One axis drives while the other waits, each car
// leaves the view at one end, returns at the other and stops where it was parked:
// nobody meets at a crossing, and every pause shows the design.
const DRIVE_SECONDS = 16;
const DRIVE_LENGTH = 32;

export function driven(seconds: number, axis: 0 | 1) {
  const phase = seconds / DRIVE_SECONDS;
  if (Math.floor(phase) % 2 !== axis) return 0;
  return THREE.MathUtils.smoothstep(phase % 1, 0, 1) * DRIVE_LENGTH;
}

/** A coordinate that drove past one end of the road comes back at the other. */
export function wrapRoad(at: number) {
  return (
    THREE.MathUtils.euclideanModulo(at + DRIVE_LENGTH / 2, DRIVE_LENGTH) -
    DRIVE_LENGTH / 2
  );
}

function named(nodes: Record<string, THREE.Object3D>, prefix: string) {
  const pattern = new RegExp(`^${prefix}\\d+$`);
  return Object.keys(nodes)
    .filter((name) => pattern.test(name))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((name) => nodes[name]);
}

function CityTraffic({
  map,
  atmosphere,
  animated,
}: {
  map: CityMapId;
  atmosphere: AtmosphereMode;
  animated: boolean;
}) {
  const nodes = useCity(map);
  const homes = useMemo(() => named(nodes, "ride"), [nodes]);
  const cars = useMemo(() => homes.map((home) => home.clone()), [homes]);
  const drive = useCallback(
    (seconds: number) => {
      for (let i = 0; i < cars.length; i++) {
        const { position, quaternion } = homes[i];
        // Every car faces along an axis: its heading is (cos yaw, -sin yaw).
        const cos = Math.round(1 - 2 * quaternion.y ** 2);
        const sin = Math.round(2 * quaternion.y * quaternion.w);
        const distance = animated ? driven(seconds, cos ? 0 : 1) : 0;
        cars[i].position.x = wrapRoad(position.x + cos * distance);
        cars[i].position.z = wrapRoad(position.z - sin * distance);
      }
    },
    [homes, cars, animated],
  );
  return (
    <CityLayers
      name="traffic"
      map={map}
      groups={cars}
      atmosphere={atmosphere}
      drive={drive}
    />
  );
}

/** Streets, parks and towers around the board, and the body it lies on. */
export function CitySurround({
  map,
  atmosphere,
  players = 0,
  animated = true,
}: {
  map: CityMapId;
  atmosphere: AtmosphereMode;
  /** Seats that keep cash beside the board: people and shrubs make way there. */
  players?: number;
  animated?: boolean;
}) {
  const nodes = useCity(map);
  const groups = useMemo(() => [nodes.city], [nodes]);
  const yards = useMemo(
    () => named(nodes, "yard").slice(players),
    [nodes, players],
  );
  return (
    <group name={`city-surround-${map}`}>
      <CityLayers
        name="streets"
        map={map}
        groups={groups}
        atmosphere={atmosphere}
      />
      <CityLayers
        name="yards"
        map={map}
        groups={yards}
        atmosphere={atmosphere}
      />
      <mesh
        position={[0, GROUND, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        userData={STANDS_STILL}
      >
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#6d7072" roughness={0.95} />
      </mesh>
      <CityTraffic map={map} atmosphere={atmosphere} animated={animated} />
    </group>
  );
}

const CORNER_PIECE: Partial<Record<Tile["kind"], string>> = {
  start: "start",
  island: "island",
  championship: "arena",
  "world-tour": "airport",
};

/** The model that stands on a tile, by its name in the city file. */
export function cityPiece(tile: Tile, boardSize: BoardSize): string | null {
  if (tile.kind === "chance")
    return chanceVariant(tile) === "fortune" ? "chest" : "wheel";
  if (tile.kind === "tax") return "safe";
  // A beach is drawn once per view: along the side, mirrored, and mirrored right.
  if (tile.kind === "resort")
    return `spa${tileSide(tile.index, boardSize) % 2 ? tileSide(tile.index, boardSize) : 0}`;
  return CORNER_PIECE[tile.kind] ?? null;
}

/** The miniature cars drive where pawns walk, and make room for them. */
const CAR_ROOM = [0.34, 0.6] as const;

/** The park in the middle of the board and everything on its special tiles. */
export function CityBoard({
  map,
  board,
  boardSize,
  atmosphere,
  pawns,
}: {
  map: CityMapId;
  board: ReturnType<typeof getBoard>;
  boardSize: BoardSize;
  atmosphere: AtmosphereMode;
  pawns: RefObject<(THREE.Group | null)[]>;
}) {
  const nodes = useCity(map);
  // The design is a 32-tile board; the denser ones fit it to their lots.
  const park = innerHalf(boardSize) / innerHalf();
  const lot = lotDepth(boardSize) / lotDepth();
  const pieces = useMemo(() => {
    const town = nodes.town.clone();
    town.position.y = LOT_TOP;
    town.scale.setScalar(park);
    const stand = board.flatMap((tile) => {
      const name = cityPiece(tile, boardSize);
      if (!name) return [];
      const corner = tile.kind in CORNER_PIECE;
      const [x, z] = corner
        ? tileCenter(tile.index, boardSize)
        : tilePoint(
            tile.index,
            0,
            buildingBandZ(tile.index, boardSize),
            boardSize,
          );
      const piece = nodes[name].clone();
      piece.position.set(x, LOT_TOP, z);
      piece.scale.setScalar(lot);
      return [piece];
    });
    return [town, ...stand];
  }, [nodes, board, boardSize, park, lot]);
  const cars = useMemo(
    () =>
      named(nodes, "mini").map((home) => {
        const car = home.clone();
        car.position.multiplyScalar(park);
        car.position.y += LOT_TOP;
        return car;
      }),
    [nodes, park],
  );
  const makeRoom = useCallback(() => {
    for (const car of cars) {
      let size = park;
      for (const pawn of pawns.current ?? []) {
        if (!pawn?.visible) continue;
        const gap = Math.hypot(
          pawn.position.x - car.position.x,
          pawn.position.z - car.position.z,
        );
        size = Math.min(
          size,
          park * THREE.MathUtils.smoothstep(gap, CAR_ROOM[0], CAR_ROOM[1]),
        );
      }
      car.scale.setScalar(size);
    }
  }, [cars, park, pawns]);
  return (
    <>
      <CityLayers
        name="city-board"
        map={map}
        groups={pieces}
        atmosphere={atmosphere}
      />
      <CityLayers
        name="city-cars"
        map={map}
        groups={cars}
        atmosphere={atmosphere}
        drive={makeRoom}
      />
    </>
  );
}
