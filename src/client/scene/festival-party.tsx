import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { boardSizeOf } from "../../shared/board/index.js";
import type { PublicState } from "../../shared/engine/index.js";
import { LOT_TOP, tileCenter } from "./board-layout.js";

// A festival city throws a party while the match's ambient life plays:
// confetti swirls down and a soft dance-floor light changes colour under the
// garland. Fireworks were removed as too glaring. Reduced motion, low graphics, lobby
// previews and paused matches keep only the static garland.

/** Festivals and the championship host together never exceed this. */
const MAX_PARTIES = 8;
const CONFETTI = 22;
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
  const confetti = useRef<THREE.InstancedMesh>(null);
  const floors = useRef<(THREE.Mesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(), []);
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
      floor.material.color.setHSL((time * 0.08 + party * 0.2) % 1, 0.6, 0.65);
      floor.material.opacity = 0.22 + 0.05 * Math.sin(time * 1.5 + party);
    }
  });

  if (!showing) return null;
  return (
    <group>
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
            opacity={0.25}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
