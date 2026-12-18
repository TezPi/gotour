import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  type BoardRule,
  boardSizeOf,
  type CountryMapId,
  DEFAULT_COUNTRY_MAP,
  getBoard,
  getCountryMap,
} from "../../shared/board/index.js";
import type { GameConfig, PublicState } from "../../shared/engine/index.js";
import {
  boardRule,
  economyRule,
  getProperty,
} from "../../shared/engine/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { PLAYER_COLORS, tileColor } from "../ui/board-display.js";
import { LAWN_TOP, visibleFaces } from "./board-layout.js";
import { mix } from "./board-textures.js";
import { CountryDioramaLandmarks } from "./country-dioramas.js";
import { CountryCenterpiece } from "./monopoly-models.js";
import {
  avenuePoint,
  FERRIS_WHEEL,
  FERRIS_WHEEL_RADIUS,
  FOUNTAINS,
  PLOT_DEPTH,
  PLOT_WIDTH,
  TOWN_TREES,
  type TownPlot,
  type TownTree,
  townCircuit,
  townPlots,
} from "./town-layout.js";

// The living town in the middle of the board. Its plots mirror the board:
// each city or resort has one, empty and wooded until someone buys it, then
// built to the same level as the lot, under the owner's color. Construction
// is played by the Director like the lot's own buildings. Cars, the big
// wheel, the carousel, a sailing boat, a helicopter and the fountains only
// add ambient life during a match; lobby previews and reduced motion keep
// them still.

export type TownGrowth = { tile: number; progress: number };
export type DowntownHandle = {
  draw: (state: PublicState | null, growth: TownGrowth | null) => void;
};

const CAR_SPEED = 0.42;
const CAR_COLORS = [
  "#fffaf0",
  "#ffcb55",
  "#8fd8c8",
  "#f6a97a",
  "#c9d3da",
  "#f3e27a",
  "#a8d4f0",
] as const;
const CABIN_COLORS = [
  "#ff8f7a",
  "#ffd166",
  "#7fd1ae",
  "#82c4f2",
  "#c7a6ee",
  "#ffb26b",
  "#9fe08a",
  "#f59fc1",
] as const;
const WINDOW_COLOR = "#35546a";
const WATER_COLOR = "#68cbe2";
const GOLD = "#f4c24f";
const growthEase = gsap.parseEase("back.out(2.2)");

// One building per plot and level, in plot-local units: x along play, z
// toward the board center, y up from the lawn. Owner parts take the owner's
// color; facades take a light tint of the city's country.
type Part = {
  readonly shape: "plinth" | "wall" | "gable" | "crown" | "spire" | "pole";
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly paint: "owner" | "facade" | "gold" | "water" | "pole";
};

function part(
  shape: Part["shape"],
  paint: Part["paint"],
  [x, y, z]: readonly [number, number, number],
  [width, height, depth]: readonly [number, number, number],
): Part {
  return { shape, paint, x, y, z, width, height, depth };
}

const PLINTH = part("plinth", "owner", [0, 0, 0], [0.34, 0.03, 0.38]);
const CITY_LEVELS: readonly (readonly Part[])[] = [
  // Land: a staked plot with a flag.
  [
    PLINTH,
    part("pole", "pole", [-0.12, 0.03, 0.12], [0.014, 0.24, 0.014]),
    part("crown", "owner", [-0.065, 0.2, 0.12], [0.1, 0.065, 0.01]),
  ],
  // One house.
  [
    PLINTH,
    part("wall", "facade", [0, 0.03, 0], [0.22, 0.15, 0.22]),
    part("gable", "owner", [0, 0.18, 0], [0.26, 0.1, 0.26]),
  ],
  // A town house.
  [
    PLINTH,
    part("wall", "facade", [0, 0.03, 0], [0.27, 0.25, 0.28]),
    part("gable", "owner", [0, 0.28, 0], [0.31, 0.11, 0.32]),
  ],
  // An apartment block with a flat roof.
  [
    PLINTH,
    part("wall", "facade", [0, 0.03, 0], [0.3, 0.36, 0.32]),
    part("crown", "owner", [0, 0.39, 0], [0.32, 0.04, 0.34]),
  ],
  // A hotel tower on its podium.
  [
    PLINTH,
    part("wall", "facade", [0, 0.03, 0], [0.32, 0.1, 0.34]),
    part("wall", "facade", [0, 0.13, 0], [0.24, 0.4, 0.26]),
    part("crown", "owner", [0, 0.53, 0], [0.27, 0.045, 0.29]),
  ],
  // A landmark tower with a golden spire.
  [
    PLINTH,
    part("wall", "facade", [0, 0.03, 0], [0.32, 0.08, 0.34]),
    part("wall", "facade", [0, 0.11, 0], [0.22, 0.42, 0.22]),
    part("crown", "owner", [0, 0.53, 0], [0.26, 0.035, 0.26]),
    part("spire", "gold", [0, 0.565, 0], [0.05, 0.115, 0.05]),
  ],
];
const RESORT: readonly Part[] = [
  PLINTH,
  part("crown", "water", [0.02, 0.03, 0.02], [0.24, 0.018, 0.26]),
  part("pole", "pole", [-0.11, 0.03, -0.12], [0.012, 0.19, 0.012]),
  part("spire", "owner", [-0.11, 0.2, -0.12], [0.11, 0.045, 0.11]),
];

const SHAPES = ["plinth", "wall", "gable", "crown", "spire", "pole"] as const;
const CAPACITY = {
  plinth: 48,
  wall: 96,
  gable: 48,
  crown: 48,
  spire: 48,
  pole: 48,
};
const WINDOWS = 960;
const TREES = 96;
const TREE_PUFFS = TREES * 2;

function owned(
  view: PublicState | null,
  plot: TownPlot,
  preview: boolean,
  _rule: BoardRule,
  _countryMap: CountryMapId,
  _maxLevel: number,
) {
  const property = view ? getProperty(view, plot.tile) : null;
  if (property?.owner != null)
    return { level: property.level, color: PLAYER_COLORS[property.owner] };
  // Keep inner park plots clear during Welcome/Lobby previews so the 5 country
  // landmarks stand out cleanly (the outer board lots still show preview builds).
  if (preview) return null;
  return null;
}

function TownBuildings({
  state,
  config,
  preview,
  atmosphere,
  handle,
}: {
  state: PublicState | null;
  config?: GameConfig;
  preview: boolean;
  atmosphere: AtmosphereMode;
  handle: { current: DowntownHandle | null };
}) {
  const boardConfig = state?.config ?? config;
  const rule = boardConfig ? boardRule(boardConfig) : "country";
  const size = boardSizeOf(boardConfig);
  const countryMap = boardConfig?.countryMap ?? DEFAULT_COUNTRY_MAP;
  const theme = getCountryMap(countryMap);
  const maxLevel =
    boardConfig && economyRule(boardConfig) === "prototype" ? 5 : 4;
  const plots = townPlots({ boardRule: rule, boardSize: size });
  const board = getBoard({ boardRule: rule, boardSize: size });
  const meshes = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const windows = useRef<THREE.InstancedMesh>(null);
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const crane = useRef<THREE.Group>(null);
  const jib = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const gableGeometry = useMemo(() => {
    const triangle = new THREE.Shape();
    triangle.moveTo(-0.5, 0);
    triangle.lineTo(0.5, 0);
    triangle.lineTo(0, 1);
    triangle.closePath();
    const geometry = new THREE.ExtrudeGeometry(triangle, {
      depth: 1,
      bevelEnabled: false,
    });
    geometry.translate(0, 0, -0.5);
    return geometry;
  }, []);
  const spireGeometry = useMemo(() => {
    const geometry = new THREE.ConeGeometry(0.5, 1, 8);
    geometry.translate(0, 0.5, 0);
    return geometry;
  }, []);
  const facades = useMemo(
    () =>
      new Map(
        plots.map((plot) => [
          plot.tile,
          mix(
            tileColor(plot.tile, {
              boardRule: rule,
              boardSize: size,
              countryMap,
            }),
            "#fffaf0",
            0.78,
          ),
        ]),
      ),
    [plots, rule, size, countryMap],
  );
  const draw = useCallback(
    (view: PublicState | null, growth: TownGrowth | null) => {
      const instanced = meshes.current;
      const glass = windows.current;
      const trunk = trunks.current;
      const crown = crowns.current;
      if (!glass || !trunk || !crown) return;
      const counts: Record<string, number> = {};
      for (const shape of SHAPES) counts[shape] = 0;
      let windowCount = 0;
      let treeCount = 0;
      let puffCount = 0;
      const palette = theme.treePalette;
      const plantTree = (tree: TownTree, index: number) => {
        const radius = Math.min(0.115, tree.height * 0.36);
        const [x, z] = tree.position;
        dummy.rotation.set(0, index, 0);
        dummy.position.set(x, LAWN_TOP + (tree.height - radius * 1.5) / 2, z);
        dummy.scale.set(0.028, tree.height - radius * 1.5, 0.028);
        dummy.updateMatrix();
        trunk.setMatrixAt(treeCount, dummy.matrix);
        // Primary sculpted canopy puff
        dummy.position.set(x, LAWN_TOP + tree.height - radius * 1.05, z);
        dummy.scale.set(radius, radius * 1.12, radius);
        dummy.updateMatrix();
        crown.setMatrixAt(puffCount, dummy.matrix);
        crown.setColorAt(puffCount, color.set(palette[index % palette.length]));
        puffCount += 1;
        // Secondary organic side foliage puff for fuller 3D trees
        const angle = index * 2.1;
        dummy.position.set(
          x + Math.cos(angle) * radius * 0.48,
          LAWN_TOP + tree.height - radius * 1.38,
          z + Math.sin(angle) * radius * 0.48,
        );
        dummy.scale.set(radius * 0.72, radius * 0.74, radius * 0.72);
        dummy.updateMatrix();
        crown.setMatrixAt(puffCount, dummy.matrix);
        crown.setColorAt(
          puffCount,
          color.set(palette[(index + 1) % palette.length]),
        );
        puffCount += 1;
        treeCount += 1;
      };
      for (const [index, tree] of TOWN_TREES.entries()) plantTree(tree, index);
      let craneAt: TownPlot | null = null;
      for (const plot of plots) {
        // An unsold plot stays an empty outline; only purchases build here.
        const building = owned(view, plot, preview, rule, countryMap, maxLevel);
        if (!building) continue;
        const growing = growth?.tile === plot.tile ? growth.progress : null;
        let rise = 1;
        let spread = 1;
        if (growing !== null) {
          // The town answers just after the lot: a short delay, then the
          // building pops out of its plot with the lot's own overshoot.
          const progress = THREE.MathUtils.clamp((growing - 0.12) / 0.7, 0, 1);
          rise = Math.max(0.02, growthEase(progress));
          spread = 0.75 + 0.25 * Math.min(1, progress * 1.6);
          if (board[plot.tile].kind === "city") craneAt = plot;
        }
        const parts =
          board[plot.tile].kind === "resort"
            ? RESORT
            : CITY_LEVELS[building.level];
        const [faceX, faceZ] = visibleFaces(plot.tile, size);
        const [px, pz] = plot.position;
        const plotScale = plot.width / PLOT_WIDTH;
        const cos = Math.cos(plot.rotation);
        const sin = Math.sin(plot.rotation);
        for (const piece of parts) {
          const mesh = instanced[piece.shape];
          if (!mesh) continue;
          const plinth = piece.shape === "plinth";
          const height = piece.height * (plinth ? 1 : rise);
          const width = piece.width * plotScale * (plinth ? 1 : spread);
          const depth = piece.depth * (plinth ? 1 : spread);
          const base = LAWN_TOP + piece.y * (plinth ? 1 : rise);
          const x = px + piece.x * plotScale * cos + piece.z * sin;
          const z = pz - piece.x * plotScale * sin + piece.z * cos;
          dummy.rotation.set(0, plot.rotation, 0);
          const centered = piece.shape === "plinth" || piece.shape === "wall";
          dummy.position.set(
            x,
            centered || piece.shape === "pole" || piece.shape === "crown"
              ? base + height / 2
              : base,
            z,
          );
          dummy.scale.set(width, height, depth);
          dummy.updateMatrix();
          const slot = counts[piece.shape]++;
          mesh.setMatrixAt(slot, dummy.matrix);
          mesh.setColorAt(
            slot,
            color.set(
              piece.paint === "owner"
                ? building.color
                : piece.paint === "facade"
                  ? (facades.get(plot.tile) ?? "#fffaf0")
                  : piece.paint === "gold"
                    ? GOLD
                    : piece.paint === "water"
                      ? WATER_COLOR
                      : "#e7e3dc",
            ),
          );
          if (piece.shape !== "wall" || piece.height < 0.09) continue;
          // Windows on the two faces the camera sees, a row per storey.
          const rows = Math.max(1, Math.round(piece.height / 0.1));
          const pane = Math.min(0.05, (height / rows) * 0.45);
          for (let row = 0; row < rows; row++) {
            const y = base + (height * (row + 0.55)) / rows;
            for (const column of [-1, 1]) {
              const lx = piece.x + column * width * 0.24;
              const lz = piece.z + faceZ * (depth / 2 + 0.004);
              dummy.position.set(
                px + lx * cos + lz * sin,
                y,
                pz - lx * sin + lz * cos,
              );
              dummy.scale.set(width * 0.2, pane, 0.01);
              dummy.updateMatrix();
              if (windowCount < WINDOWS)
                glass.setMatrixAt(windowCount++, dummy.matrix);
              const sx = piece.x + faceX * (width / 2 + 0.004);
              const sz = piece.z + column * depth * 0.24;
              dummy.position.set(
                px + sx * cos + sz * sin,
                y,
                pz - sx * sin + sz * cos,
              );
              dummy.scale.set(0.01, pane, depth * 0.2);
              dummy.updateMatrix();
              if (windowCount < WINDOWS)
                glass.setMatrixAt(windowCount++, dummy.matrix);
            }
          }
        }
      }
      for (const shape of SHAPES) {
        const mesh = instanced[shape];
        if (!mesh) continue;
        mesh.count = counts[shape];
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
      glass.count = windowCount;
      trunk.count = treeCount;
      crown.count = puffCount;
      for (const mesh of [glass, trunk, crown]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
      // A crane works beside a city while it is being built, on the side of
      // the plot that faces the camera so it never stands behind the town.
      const rig = crane.current;
      if (rig) {
        rig.visible = craneAt !== null && growth !== null;
        if (craneAt && growth) {
          const [faceX, faceZ] = visibleFaces(craneAt.tile);
          const lx = -faceX * 0.13;
          const lz = faceZ * (PLOT_DEPTH / 2 + 0.07);
          const cos = Math.cos(craneAt.rotation);
          const sin = Math.sin(craneAt.rotation);
          rig.position.set(
            craneAt.position[0] + lx * cos + lz * sin,
            LAWN_TOP,
            craneAt.position[1] - lx * sin + lz * cos,
          );
          rig.scale.set(1, Math.min(1, growth.progress * 5), 1);
          if (jib.current)
            jib.current.rotation.y =
              craneAt.rotation + Math.PI / 2 + growth.progress * Math.PI * 0.8;
        }
      }
    },
    [
      preview,
      dummy,
      color,
      facades,
      plots,
      board,
      rule,
      countryMap,
      theme.treePalette,
      maxLevel,
      size,
    ],
  );
  useEffect(() => {
    handle.current = { draw };
    return () => {
      handle.current = null;
    };
  }, [handle, draw]);
  useEffect(() => draw(state, null), [state, draw]);
  useEffect(
    () => () => {
      gableGeometry.dispose();
      spireGeometry.dispose();
    },
    [gableGeometry, spireGeometry],
  );
  const register = (shape: string) => (mesh: THREE.InstancedMesh | null) => {
    meshes.current[shape] = mesh;
  };
  const windowColor =
    atmosphere === "night"
      ? "#ffe184"
      : atmosphere === "sunset"
        ? "#ffd58a"
        : WINDOW_COLOR;
  return (
    <>
      {SHAPES.map((shape) => (
        <instancedMesh
          key={shape}
          ref={register(shape)}
          args={[
            shape === "gable"
              ? gableGeometry
              : shape === "spire"
                ? spireGeometry
                : undefined,
            undefined,
            CAPACITY[shape],
          ]}
          castShadow={shape !== "plinth"}
          receiveShadow
        >
          {shape === "gable" || shape === "spire" ? null : <boxGeometry />}
          <meshStandardMaterial
            roughness={shape === "spire" ? 0.25 : 0.72}
            metalness={shape === "spire" ? 0.65 : 0.06}
          />
        </instancedMesh>
      ))}
      <instancedMesh ref={windows} args={[undefined, undefined, WINDOWS]}>
        <boxGeometry />
        <meshBasicMaterial
          color={windowColor}
          toneMapped={atmosphere === "day"}
        />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, TREES]}>
        <cylinderGeometry args={[0.5, 0.7, 1, 6]} />
        <meshStandardMaterial color="#8c5f38" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        ref={crowns}
        args={[undefined, undefined, TREE_PUFFS]}
        castShadow
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.88} flatShading />
      </instancedMesh>
      <group ref={crane} visible={false}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[0.035, 0.84, 0.035]} />
          <meshStandardMaterial color="#f2b632" />
        </mesh>
        <group ref={jib} position={[0, 0.84, 0]}>
          <mesh position={[0.17, 0, 0]} castShadow>
            <boxGeometry args={[0.46, 0.028, 0.028]} />
            <meshStandardMaterial color="#f2b632" />
          </mesh>
          <mesh position={[-0.09, -0.02, 0]}>
            <boxGeometry args={[0.07, 0.05, 0.05]} />
            <meshStandardMaterial color="#5c6b74" />
          </mesh>
          <mesh position={[0.3, -0.16, 0]}>
            <boxGeometry args={[0.006, 0.3, 0.006]} />
            <meshBasicMaterial color="#3f4b52" />
          </mesh>
        </group>
      </group>
    </>
  );
}

/** Pre-computed circuit as a flat array for allocation-free lookups. */
function circuitBuffer() {
  const points = townCircuit();
  const buffer = new Float32Array(points.length * 2);
  for (const [index, [x, z]] of points.entries()) {
    buffer[index * 2] = x;
    buffer[index * 2 + 1] = z;
  }
  return buffer;
}

function AmbientLife({
  animated,
  atmosphere,
  countryMap,
}: {
  animated: boolean;
  atmosphere: AtmosphereMode;
  countryMap: CountryMapId;
}) {
  const showLondonEye = countryMap === "world";
  const circuit = useMemo(circuitBuffer, []);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const cabins = useRef<THREE.InstancedMesh>(null);
  const headlights = useRef<THREE.InstancedMesh>(null);
  const wheel = useRef<THREE.Group>(null);
  const gondolas = useRef<THREE.InstancedMesh>(null);
  const jets = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const hub = FERRIS_WHEEL.height - FERRIS_WHEEL_RADIUS - 0.06;
  const lampsOn = atmosphere === "night" || atmosphere === "sunset";

  useEffect(() => {
    const body = bodies.current;
    const gondola = gondolas.current;
    const color = new THREE.Color();
    if (body)
      for (let car = 0; car < CAR_COLORS.length; car++)
        body.setColorAt(car, color.set(CAR_COLORS[car]));
    if (gondola && showLondonEye)
      for (let cabin = 0; cabin < CABIN_COLORS.length; cabin++)
        gondola.setColorAt(cabin, color.set(CABIN_COLORS[cabin]));
    for (const mesh of [body, gondola])
      if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [showLondonEye]);

  useFrame(({ clock }) => {
    // Reduced motion freezes the town at a tidy moment.
    const time = animated ? clock.elapsedTime : 0;
    const body = bodies.current;
    const cabin = cabins.current;
    const beams = headlights.current;
    if (body && cabin) {
      const samples = circuit.length / 2;
      for (let car = 0; car < CAR_COLORS.length; car++) {
        const travel =
          (time * CAR_SPEED) / 0.02 + (car * samples) / CAR_COLORS.length;
        const index = Math.floor(travel) % samples;
        const fraction = travel - Math.floor(travel);
        const next = (index + 1) % samples;
        const ahead = (index + 5) % samples;
        const behind = (index - 5 + samples) % samples;
        const x =
          circuit[index * 2] +
          (circuit[next * 2] - circuit[index * 2]) * fraction;
        const z =
          circuit[index * 2 + 1] +
          (circuit[next * 2 + 1] - circuit[index * 2 + 1]) * fraction;
        const heading = Math.atan2(
          -(circuit[ahead * 2 + 1] - circuit[behind * 2 + 1]),
          circuit[ahead * 2] - circuit[behind * 2],
        );
        dummy.rotation.set(0, heading, 0);
        dummy.position.set(x, LAWN_TOP + 0.035, z);
        dummy.scale.set(0.17, 0.05, 0.085);
        dummy.updateMatrix();
        body.setMatrixAt(car, dummy.matrix);
        dummy.position.set(
          x - Math.cos(heading) * 0.015,
          LAWN_TOP + 0.077,
          z + Math.sin(heading) * 0.015,
        );
        dummy.scale.set(0.09, 0.04, 0.075);
        dummy.updateMatrix();
        cabin.setMatrixAt(car, dummy.matrix);
        if (beams) {
          dummy.position.set(
            x + Math.cos(heading) * 0.09,
            LAWN_TOP + 0.036,
            z - Math.sin(heading) * 0.09,
          );
          dummy.scale.set(0.022, 0.018, 0.07);
          dummy.updateMatrix();
          beams.setMatrixAt(car, dummy.matrix);
        }
      }
      body.instanceMatrix.needsUpdate = true;
      cabin.instanceMatrix.needsUpdate = true;
      if (beams) beams.instanceMatrix.needsUpdate = true;
    }
    // London Eye turns on the World Tour map; its gondolas hang upright.
    if (showLondonEye) {
      const turn = (time / 40) * Math.PI * 2;
      if (wheel.current) wheel.current.rotation.z = turn;
      const gondola = gondolas.current;
      if (gondola) {
        for (let seat = 0; seat < CABIN_COLORS.length; seat++) {
          const angle = turn + (seat * Math.PI * 2) / CABIN_COLORS.length;
          dummy.rotation.set(0, 0, 0);
          dummy.position.set(
            Math.cos(angle) * FERRIS_WHEEL_RADIUS,
            hub + Math.sin(angle) * FERRIS_WHEEL_RADIUS - 0.035,
            0,
          );
          dummy.scale.set(0.07, 0.06, 0.06);
          dummy.updateMatrix();
          gondola.setMatrixAt(seat, dummy.matrix);
        }
        gondola.instanceMatrix.needsUpdate = true;
      }
    }
    const jet = jets.current;
    if (jet) {
      for (let index = 0; index < FOUNTAINS.length; index++) {
        const fountain = FOUNTAINS[index];
        const pulse = 0.75 + Math.sin(time * 2.6 + index * 1.7) * 0.25;
        dummy.rotation.set(0, 0, 0);
        dummy.position.set(
          fountain.position[0],
          LAWN_TOP + 0.03 + 0.08 * pulse,
          fountain.position[1],
        );
        dummy.scale.set(1, pulse, 1);
        dummy.updateMatrix();
        jet.setMatrixAt(index, dummy.matrix);
      }
      jet.instanceMatrix.needsUpdate = true;
    }
  });

  const spokes = useMemo(() => {
    const transforms: THREE.Matrix4[] = [];
    const object = new THREE.Object3D();
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = (spoke * Math.PI) / 4;
      object.position.set(
        (Math.cos(angle) * FERRIS_WHEEL_RADIUS) / 2,
        (Math.sin(angle) * FERRIS_WHEEL_RADIUS) / 2,
        0,
      );
      object.rotation.set(0, 0, angle);
      object.scale.set(FERRIS_WHEEL_RADIUS, 0.012, 0.012);
      object.updateMatrix();
      transforms.push(object.matrix.clone());
    }
    return transforms;
  }, []);
  const spokeMesh = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!showLondonEye) return;
    const mesh = spokeMesh.current;
    if (!mesh) return;
    for (const [index, matrix] of spokes.entries())
      mesh.setMatrixAt(index, matrix);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [spokes, showLondonEye]);
  const legSpread = 0.17;
  const legLength = Math.hypot(legSpread, hub);
  const legTilt = Math.atan2(legSpread, hub);
  const fountainBasins = useRef<THREE.InstancedMesh>(null);
  const lampPoles = useRef<THREE.InstancedMesh>(null);
  const lampBulbs = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const basins = fountainBasins.current;
    const poles = lampPoles.current;
    const bulbs = lampBulbs.current;
    const object = new THREE.Object3D();
    if (basins) {
      for (const [index, fountain] of FOUNTAINS.entries()) {
        object.position.set(
          fountain.position[0],
          LAWN_TOP + 0.015,
          fountain.position[1],
        );
        object.updateMatrix();
        basins.setMatrixAt(index, object.matrix);
      }
      basins.instanceMatrix.needsUpdate = true;
      basins.computeBoundingSphere();
    }
    if (poles && bulbs) {
      let slot = 0;
      for (const corner of [0, 1, 2, 3]) {
        for (const side of [-1, 1]) {
          const [lx, lz] = avenuePoint(corner, 2.15, side * 0.24);
          object.position.set(lx, LAWN_TOP + 0.095, lz);
          object.updateMatrix();
          poles.setMatrixAt(slot, object.matrix);
          object.position.set(lx, LAWN_TOP + 0.2, lz);
          object.updateMatrix();
          bulbs.setMatrixAt(slot, object.matrix);
          slot += 1;
        }
      }
      poles.instanceMatrix.needsUpdate = true;
      poles.computeBoundingSphere();
      bulbs.instanceMatrix.needsUpdate = true;
      bulbs.computeBoundingSphere();
    }
  }, []);

  return (
    <>
      <instancedMesh
        ref={bodies}
        args={[undefined, undefined, CAR_COLORS.length]}
        frustumCulled={false}
        castShadow
      >
        <boxGeometry />
        <meshStandardMaterial roughness={0.38} metalness={0.22} />
      </instancedMesh>
      <instancedMesh
        ref={cabins}
        args={[undefined, undefined, CAR_COLORS.length]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#3d6277"
          roughness={0.22}
          metalness={0.18}
        />
      </instancedMesh>
      <instancedMesh
        ref={headlights}
        args={[undefined, undefined, CAR_COLORS.length]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial
          color={lampsOn ? "#fff2a8" : "#dce6ec"}
          toneMapped={!lampsOn}
        />
      </instancedMesh>
      {/* Miniature glowing park streetlamps flanking the 4 diagonal avenues */}
      <instancedMesh ref={lampPoles} args={[undefined, undefined, 8]}>
        <cylinderGeometry args={[0.008, 0.012, 0.19, 6]} />
        <meshStandardMaterial color="#3d4952" metalness={0.5} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={lampBulbs} args={[undefined, undefined, 8]}>
        <sphereGeometry args={[0.022, 8, 6]} />
        <meshStandardMaterial
          color={lampsOn ? "#fff3b8" : "#f5f1e4"}
          emissive="#ffca5e"
          emissiveIntensity={
            atmosphere === "night" ? 1.85 : atmosphere === "sunset" ? 0.9 : 0.1
          }
          toneMapped={false}
        />
      </instancedMesh>
      {/* London Eye Ferris Wheel turns on the World Tour map. */}
      {showLondonEye && (
        <group
          position={[
            FERRIS_WHEEL.position[0],
            LAWN_TOP,
            FERRIS_WHEEL.position[1],
          ]}
          rotation={[0, Math.PI / 4, 0]}
        >
          {[-1, 1].map((front) =>
            [-1, 1].map((side) => (
              <mesh
                key={`${front}${side}`}
                position={[(side * legSpread) / 2, hub / 2, front * 0.045]}
                rotation={[0, 0, side * legTilt]}
                castShadow
              >
                <boxGeometry args={[0.022, legLength, 0.022]} />
                <meshStandardMaterial color="#fffaf0" />
              </mesh>
            )),
          )}
          <group ref={wheel} position={[0, hub, 0]}>
            <mesh castShadow>
              <torusGeometry args={[FERRIS_WHEEL_RADIUS, 0.013, 6, 40]} />
              <meshStandardMaterial
                color="#e2574a"
                emissive={lampsOn ? "#ff9248" : "#000000"}
                emissiveIntensity={atmosphere === "night" ? 0.55 : 0.2}
              />
            </mesh>
            <mesh>
              <torusGeometry
                args={[FERRIS_WHEEL_RADIUS * 0.55, 0.008, 5, 28]}
              />
              <meshStandardMaterial
                color="#fffaf0"
                emissive={lampsOn ? "#ffe184" : "#000000"}
                emissiveIntensity={atmosphere === "night" ? 0.85 : 0.25}
              />
            </mesh>
            <instancedMesh ref={spokeMesh} args={[undefined, undefined, 8]}>
              <boxGeometry />
              <meshStandardMaterial color="#fffaf0" />
            </instancedMesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.11, 10]} />
              <meshStandardMaterial
                color={GOLD}
                metalness={0.6}
                roughness={0.3}
              />
            </mesh>
          </group>
          <instancedMesh
            ref={gondolas}
            args={[undefined, undefined, CABIN_COLORS.length]}
            frustumCulled={false}
            castShadow
          >
            <boxGeometry />
            <meshStandardMaterial roughness={0.5} />
          </instancedMesh>
        </group>
      )}
      <instancedMesh
        ref={fountainBasins}
        args={[undefined, undefined, FOUNTAINS.length]}
        receiveShadow
      >
        <cylinderGeometry args={[0.075, 0.08, 0.03, 14]} />
        <meshStandardMaterial color="#efe7d6" />
      </instancedMesh>
      <instancedMesh
        ref={jets}
        args={[undefined, undefined, FOUNTAINS.length]}
        frustumCulled={false}
      >
        <coneGeometry args={[0.035, 0.16, 8]} />
        <meshStandardMaterial
          color="#bfeefa"
          transparent
          opacity={0.85}
          roughness={0.2}
        />
      </instancedMesh>
    </>
  );
}

export function Downtown({
  state,
  config,
  preview = false,
  animated,
  atmosphere = "day",
  handle,
}: {
  state: PublicState | null;
  config?: GameConfig;
  preview?: boolean;
  /** Ambient life plays; see `useAmbientMotion`, which keeps frames coming. */
  animated: boolean;
  atmosphere?: AtmosphereMode;
  handle: { current: DowntownHandle | null };
}) {
  const countryMap =
    (state?.config ?? config)?.countryMap ?? DEFAULT_COUNTRY_MAP;
  return (
    <group>
      <TownBuildings
        state={state}
        config={config}
        preview={preview}
        atmosphere={atmosphere}
        handle={handle}
      />
      <AmbientLife
        animated={animated}
        atmosphere={atmosphere}
        countryMap={countryMap}
      />
      <CountryDioramaLandmarks
        countryMap={countryMap}
        atmosphere={atmosphere}
        animated={animated}
      />
      <CountryCenterpiece
        countryMap={countryMap}
        atmosphere={atmosphere}
        animated={animated}
      />
    </group>
  );
}
