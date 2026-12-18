import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { boardSizeOf } from "../../shared/board/index.js";
import type { PublicState } from "../../shared/engine/index.js";
import { LOT_TOP, tileCenter } from "./board-layout.js";

// A festival city throws a party while the match's ambient life plays:
// fireworks burst above it, confetti swirls down and a dance-floor light
// changes colour under the garland. Reduced motion, low graphics, lobby
// previews and paused matches keep only the static garland.

/** Festivals and the championship host together never exceed this. */
const MAX_PARTIES = 8;
const BURSTS = 2;
const SPARKS = 28;
/** One rocket plus its sparks for every burst. */
const POINTS_PER_BURST = SPARKS + 1;
const POINT_CAPACITY = MAX_PARTIES * BURSTS * POINTS_PER_BURST;
const CONFETTI = 22;
const PERIOD = 2.6;
const ROCKET_TIME = 0.55;
const SPARK_LIFE = 1.5;
const PALETTES = [
  ["#ff4f6d", "#ffd23f"],
  ["#3ec6ff", "#b388ff"],
  ["#7cff8a", "#ffe066"],
  ["#ff8a3d", "#ff5ec4"],
] as const;
const CONFETTI_COLORS = [
  "#ff4f6d",
  "#ffd23f",
  "#3ec6ff",
  "#7cff8a",
  "#b388ff",
  "#ff8a3d",
];

/** Deterministic pseudo-random in [0, 1), so every client sees the same show. */
function noise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function write(
  target: Float32Array,
  index: number,
  a: number,
  b: number,
  c: number,
) {
  target[index * 3] = a;
  target[index * 3 + 1] = b;
  target[index * 3 + 2] = c;
}

function rgba(
  target: Float32Array,
  index: number,
  r: number,
  g: number,
  b: number,
  a: number,
) {
  target[index * 4] = r;
  target[index * 4 + 1] = g;
  target[index * 4 + 2] = b;
  target[index * 4 + 3] = a;
}

/** A soft round dot, so square GL points read as glowing sparks. */
function sparkTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.8)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
  }
  return new THREE.CanvasTexture(canvas);
}

export function festivalTiles(state: PublicState | null): number[] {
  if (!state) return [];
  return [
    ...new Set([
      ...state.festivalTiles,
      ...(state.championshipHost ? [state.championshipHost.tile] : []),
    ]),
  ].slice(0, MAX_PARTIES);
}

export function FestivalParty({
  state,
  animated,
}: {
  state: PublicState | null;
  animated: boolean;
}) {
  const boardSize = boardSizeOf(state?.config);
  const key = festivalTiles(state).join(",");
  const spots = useMemo(
    () =>
      (key ? key.split(",").map(Number) : []).map((tile) =>
        tileCenter(tile, boardSize),
      ),
    [key, boardSize],
  );
  const points = useRef<THREE.Points>(null);
  const confetti = useRef<THREE.InstancedMesh>(null);
  const floors = useRef<(THREE.Mesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(), []);
  const texture = useMemo(sparkTexture, []);
  const buffers = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(POINT_CAPACITY * 3);
    // RGBA: sparks keep their colour and fade through alpha, which reads on
    // the bright day sky as well as at night.
    const colors = new Float32Array(POINT_CAPACITY * 4);
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage),
    );
    // Unit directions on a sphere, flattened a little so bursts read as rings.
    const directions = new Float32Array(SPARKS * 3);
    for (let spark = 0; spark < SPARKS; spark++) {
      const a = (spark / SPARKS) * Math.PI * 2 + noise(spark) * 0.2;
      const lift = (noise(spark + 50) - 0.5) * 1.4;
      const flat = Math.sqrt(Math.max(0, 1 - lift * lift * 0.25));
      directions.set(
        [Math.cos(a) * flat, lift * 0.5, Math.sin(a) * flat],
        spark * 3,
      );
    }
    const palette = PALETTES.map((pair) =>
      pair.map((hex) => new THREE.Color(hex)),
    );
    return { geometry, positions, colors, directions, palette };
  }, []);

  useEffect(
    () => () => {
      buffers.geometry.dispose();
      texture.dispose();
    },
    [buffers, texture],
  );

  // Confetti keeps one colour each; only their matrices move. The mesh only
  // exists while the party plays, so colour it whenever it (re)appears.
  const showing = animated && spots.length > 0;
  useEffect(() => {
    const mesh = confetti.current;
    if (!mesh || !showing) return;
    for (let index = 0; index < MAX_PARTIES * CONFETTI; index++)
      mesh.setColorAt(
        index,
        tint.set(CONFETTI_COLORS[index % CONFETTI_COLORS.length]),
      );
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [tint, showing]);

  useFrame(({ clock }) => {
    if (!animated) return;
    const time = clock.elapsedTime;
    const { positions, colors, directions, palette } = buffers;
    let point = 0;
    for (let party = 0; party < spots.length; party++) {
      const [x, z] = spots[party];
      for (let burst = 0; burst < BURSTS; burst++) {
        const t = (time + party * 0.73 + burst * 1.31) % PERIOD;
        // Each launch drifts to a new spot above the city.
        const round = Math.floor((time + party * 0.73 + burst * 1.31) / PERIOD);
        const originX = x + (noise(party * 7 + burst * 3 + round) - 0.5) * 0.5;
        const originZ = z + (burst ? 0.2 : -0.2);
        const apex = LOT_TOP + 1.25 + burst * 0.25;
        const [first, second] =
          palette[(party + burst + round) % palette.length];
        // The rocket climbs, then vanishes as it bursts.
        const rising = t < ROCKET_TIME;
        const climb = rising ? 1 - (1 - t / ROCKET_TIME) ** 2 : 1;
        write(
          positions,
          point,
          originX,
          LOT_TOP + 0.1 + (apex - LOT_TOP - 0.1) * climb,
          originZ,
        );
        rgba(colors, point, 1, 0.93, 0.6, rising ? 1 : 0);
        point += 1;
        const age = t - ROCKET_TIME;
        const alive = age > 0 && age < SPARK_LIFE;
        const fade = alive ? 1 - (age / SPARK_LIFE) ** 1.6 : 0;
        const spread = alive ? 0.75 * age * (1 - age * 0.3) : 0;
        const drop = alive ? 0.35 * age * age : 0;
        for (let spark = 0; spark < SPARKS; spark++) {
          const d = spark * 3;
          write(
            positions,
            point,
            originX + directions[d] * spread,
            apex + directions[d + 1] * spread - drop,
            originZ + directions[d + 2] * spread,
          );
          const color = spark % 2 ? first : second;
          rgba(colors, point, color.r, color.g, color.b, fade);
          point += 1;
        }
      }
    }
    buffers.geometry.setDrawRange(0, point);
    buffers.geometry.attributes.position.needsUpdate = true;
    buffers.geometry.attributes.color.needsUpdate = true;

    const mesh = confetti.current;
    if (mesh) {
      let piece = 0;
      for (let party = 0; party < spots.length; party++) {
        const [x, z] = spots[party];
        for (let index = 0; index < CONFETTI; index++) {
          const seed = party * 31 + index;
          const fall =
            (time * (0.32 + noise(seed) * 0.18) + noise(seed + 9)) % 1;
          const swirl = time * 1.6 + noise(seed + 3) * 6.28;
          const radius = 0.18 + noise(seed + 5) * 0.32;
          dummy.position.set(
            x + Math.cos(swirl) * radius,
            LOT_TOP + 1.05 - fall,
            z + Math.sin(swirl) * radius,
          );
          dummy.rotation.set(time * 4 + seed, time * 3 + seed, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(piece++, dummy.matrix);
        }
      }
      mesh.count = piece;
      mesh.instanceMatrix.needsUpdate = true;
    }

    for (let party = 0; party < spots.length; party++) {
      const floor = floors.current[party];
      if (!floor || !(floor.material instanceof THREE.MeshBasicMaterial))
        continue;
      floor.material.color.setHSL((time * 0.25 + party * 0.2) % 1, 0.9, 0.6);
      floor.material.opacity = 0.35 + 0.2 * Math.sin(time * 6 + party);
    }
  });

  if (!showing) return null;
  return (
    <group>
      <points ref={points} geometry={buffers.geometry} frustumCulled={false}>
        <pointsMaterial
          size={9}
          sizeAttenuation={false}
          map={texture}
          vertexColors
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </points>
      <instancedMesh
        ref={confetti}
        args={[undefined, undefined, MAX_PARTIES * CONFETTI]}
        frustumCulled={false}
      >
        <planeGeometry args={[0.045, 0.028]} />
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      {spots.map(([x, z], party) => (
        <mesh
          key={`${x}:${z}`}
          ref={(mesh) => {
            floors.current[party] = mesh;
          }}
          position={[x, LOT_TOP + 0.006, z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.18, 0.4, 32]} />
          <meshBasicMaterial
            transparent
            opacity={0.4}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
