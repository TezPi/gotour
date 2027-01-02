import { useFrame } from "@react-three/fiber";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import * as THREE from "three";
import type { CountryMapId } from "../../shared/board/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import type { Vec3 } from "./board-layout.js";
import {
  createSoftCloudTexture,
  createSunbeamTexture,
} from "./island-textures.js";
import { bake } from "./Landmarks.js";

/**
 * Soft sky layer in front of the orthographic camera's far plane
 * (`CAMERA_OFFSET = [16, 16, 16]`): feathered cloud sprites, diagonal sunbeams,
 * gulls and night stars, all drawn over the harbor and behind the land.
 */

type SkyPalette = {
  cloudTop: string;
  cloudBottom: string;
  beam: string;
  bird: string;
  cloudOpacity: number;
  seaOpacity: number;
};

const NO_RAYCAST = () => {};
/** The sea sheet sorts nearer than the sky, so the sky is drawn after it. */
const ABOVE_SEA = 5;

/**
 * Maps screen-space `(right, up)` offsets and `behind` distance (along the
 * orthographic view ray from `[16, 16, 16]` through `[0, 0, 0]`) to world XYZ.
 */
export function skyPosition(right: number, up: number, behind: number): Vec3 {
  const s2 = Math.SQRT1_2;
  const s6 = 1 / Math.sqrt(6);
  const s3 = 1 / Math.sqrt(3);
  return [
    right * s2 - up * s6 - behind * s3,
    up * 2 * s6 - behind * s3,
    -right * s2 - up * s6 - behind * s3,
  ];
}

/** `skyPosition` for per-frame use: writes into the target, no allocation. */
function setSkyPosition(
  target: THREE.Vector3,
  right: number,
  up: number,
  behind: number,
) {
  const s2 = Math.SQRT1_2;
  const s6 = 1 / Math.sqrt(6);
  const s3 = 1 / Math.sqrt(3);
  target.set(
    right * s2 - up * s6 - behind * s3,
    up * 2 * s6 - behind * s3,
    -right * s2 - up * s6 - behind * s3,
  );
}

function skyPaletteFor(
  countryMap: CountryMapId,
  atmosphere: AtmosphereMode,
): SkyPalette {
  if (atmosphere === "night") {
    return {
      cloudTop: "rgba(116, 148, 206, 0.72)",
      cloudBottom: "rgba(44, 62, 102, 0.55)",
      beam: "rgba(140, 185, 255, 0.08)",
      bird: "#6f8ab8",
      cloudOpacity: 0.42,
      seaOpacity: 0.34,
    };
  }
  if (atmosphere === "sunset") {
    return {
      cloudTop: "rgba(255, 232, 204, 0.92)",
      cloudBottom: "rgba(222, 142, 160, 0.75)",
      beam: "rgba(255, 210, 145, 0.16)",
      bird: "#fff1e2",
      cloudOpacity: 0.78,
      seaOpacity: 0.48,
    };
  }
  switch (countryMap) {
    case "eg":
      return {
        cloudTop: "rgba(255, 252, 240, 0.9)",
        cloudBottom: "rgba(235, 218, 188, 0.65)",
        beam: "rgba(255, 238, 180, 0.14)",
        bird: "#ffffff",
        cloudOpacity: 0.75,
        seaOpacity: 0.46,
      };
    case "jp":
      return {
        cloudTop: "rgba(255, 255, 255, 0.94)",
        cloudBottom: "rgba(235, 218, 235, 0.65)",
        beam: "rgba(255, 246, 230, 0.12)",
        bird: "#ffffff",
        cloudOpacity: 0.78,
        seaOpacity: 0.48,
      };
    default:
      return {
        cloudTop: "rgba(255, 255, 255, 0.94)",
        cloudBottom: "rgba(196, 228, 248, 0.68)",
        beam: "rgba(255, 252, 224, 0.13)",
        bird: "#ffffff",
        cloudOpacity: 0.78,
        seaOpacity: 0.48,
      };
  }
}

/** Graceful soaring sky bird V-silhouette. */
function buildBirdGeometry(color: string): THREE.BufferGeometry {
  return bake([
    {
      geometry: new THREE.BoxGeometry(0.2, 0.022, 0.06),
      color,
      position: [-0.09, 0.025, 0],
      rotation: [0, 0, -0.28],
    },
    {
      geometry: new THREE.BoxGeometry(0.2, 0.022, 0.06),
      color,
      position: [0.09, 0.025, 0],
      rotation: [0, 0, 0.28],
    },
  ]);
}

type CloudSpec = {
  readonly right: number;
  readonly up: number;
  readonly behind: number;
  readonly w: number;
  readonly h: number;
  readonly speed: number;
  readonly drift: number;
  readonly phase: number;
};

const UPPER_CLOUDS: readonly CloudSpec[] = [
  {
    right: -10.8,
    up: 4.8,
    behind: 23,
    w: 6.2,
    h: 3.6,
    speed: 0.12,
    drift: 1.1,
    phase: 0.4,
  },
  {
    right: -3.2,
    up: 5.7,
    behind: 26,
    w: 5.4,
    h: 3.1,
    speed: 0.1,
    drift: 0.9,
    phase: 1.9,
  },
  {
    right: 5.8,
    up: 5.2,
    behind: 24,
    w: 6.0,
    h: 3.4,
    speed: 0.11,
    drift: 1.0,
    phase: 3.2,
  },
  {
    right: 12.2,
    up: 3.6,
    behind: 21,
    w: 6.4,
    h: 3.7,
    speed: 0.14,
    drift: 1.0,
    phase: 4.8,
  },
  {
    right: -13.0,
    up: 0.2,
    behind: 25,
    w: 5.2,
    h: 3.0,
    speed: 0.11,
    drift: 0.85,
    phase: 2.5,
  },
  {
    right: 13.2,
    up: -0.8,
    behind: 25,
    w: 5.5,
    h: 3.2,
    speed: 0.12,
    drift: 0.9,
    phase: 5.5,
  },
];

const CLOUD_SEA: readonly CloudSpec[] = [
  {
    right: -9.5,
    up: -5.2,
    behind: 24,
    w: 9.2,
    h: 4.2,
    speed: 0.07,
    drift: 0.9,
    phase: 0.2,
  },
  {
    right: -1.8,
    up: -6.0,
    behind: 26,
    w: 10.6,
    h: 4.6,
    speed: 0.06,
    drift: 1.0,
    phase: 1.6,
  },
  {
    right: 6.2,
    up: -5.6,
    behind: 25,
    w: 9.8,
    h: 4.4,
    speed: 0.08,
    drift: 0.95,
    phase: 3.1,
  },
  {
    right: 11.8,
    up: -4.6,
    behind: 23,
    w: 8.6,
    h: 4.0,
    speed: 0.07,
    drift: 0.85,
    phase: 4.5,
  },
];

const BIRDS: readonly {
  readonly right: number;
  readonly up: number;
  readonly behind: number;
  readonly radius: number;
  readonly speed: number;
  readonly phase: number;
}[] = [
  { right: -7.8, up: 4.5, behind: 18, radius: 1.6, speed: 0.3, phase: 0.3 },
  { right: -6.9, up: 4.8, behind: 18.4, radius: 1.5, speed: 0.3, phase: 0.7 },
  { right: 7.6, up: 4.1, behind: 19, radius: 1.8, speed: 0.28, phase: 2.5 },
  { right: 8.5, up: 3.7, behind: 19.4, radius: 1.7, speed: 0.28, phase: 2.9 },
];

const STAR_COUNT = 44;

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export const SkyBackdrop = memo(function SkyBackdrop({
  countryMap,
  atmosphere,
  animated = true,
  lowGraphics = false,
}: {
  countryMap: CountryMapId;
  atmosphere: AtmosphereMode;
  animated?: boolean;
  lowGraphics?: boolean;
}) {
  const p = useMemo(
    () => skyPaletteFor(countryMap, atmosphere),
    [countryMap, atmosphere],
  );
  const cloudTex = useMemo(
    () => createSoftCloudTexture(p.cloudTop, p.cloudBottom),
    [p.cloudTop, p.cloudBottom],
  );
  const beamTex = useMemo(() => createSunbeamTexture(p.beam), [p.beam]);
  const birdGeo = useMemo(() => buildBirdGeometry(p.bird), [p.bird]);

  const upperRef = useRef<THREE.InstancedMesh>(null);
  const seaRef = useRef<THREE.InstancedMesh>(null);
  const birdsRef = useRef<THREE.InstancedMesh>(null);
  const starsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const starData = useMemo(() => {
    const rand = seeded(90421);
    return Array.from({ length: STAR_COUNT }, () => ({
      pos: skyPosition(
        (rand() - 0.5) * 28,
        -1.5 + rand() * 9.5,
        34 + rand() * 3,
      ),
      size: 0.04 + rand() * 0.052,
      phase: rand() * Math.PI * 2,
    }));
  }, []);

  const upperBase = useMemo(
    () => UPPER_CLOUDS.map((c) => skyPosition(c.right, c.up, c.behind)),
    [],
  );
  const seaBase = useMemo(
    () => CLOUD_SEA.map((c) => skyPosition(c.right, c.up, c.behind)),
    [],
  );
  const beamOrigin = useMemo(
    () =>
      atmosphere === "sunset"
        ? skyPosition(-9.2, 4.5, 33)
        : skyPosition(-9.8, 5.4, 33),
    [atmosphere],
  );

  // Billboard orientation facing the fixed orthographic camera [16, 16, 16]
  const billboardQuat = useMemo(() => {
    const m = new THREE.Matrix4().lookAt(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(16, 16, 16),
      new THREE.Vector3(0, 1, 0),
    );
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }, []);

  useEffect(() => () => cloudTex?.dispose(), [cloudTex]);
  useEffect(() => () => beamTex?.dispose(), [beamTex]);
  useEffect(() => () => birdGeo.dispose(), [birdGeo]);

  useEffect(() => {
    const mesh = starsRef.current;
    if (!mesh || atmosphere !== "night") return;
    for (let i = 0; i < STAR_COUNT; i++) {
      const s = starData[i];
      dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(s.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [atmosphere, starData, dummy]);

  // Each kind of scenery is one instanced draw; `t` null is the resting pose.
  const pose = useCallback(
    (t: number | null) => {
      const s2 = Math.SQRT1_2;
      const upper = upperRef.current;
      if (upper) {
        dummy.quaternion.copy(billboardQuat);
        for (let i = 0; i < UPPER_CLOUDS.length; i++) {
          const c = UPPER_CLOUDS[i];
          const base = upperBase[i];
          const dx = t === null ? 0 : Math.sin(t * c.speed + c.phase) * c.drift;
          const dy =
            t === null ? 0 : Math.cos(t * c.speed * 0.7 + c.phase) * 0.12;
          dummy.position.set(
            base[0] + dx * s2,
            base[1] + dy,
            base[2] - dx * s2,
          );
          dummy.scale.set(c.w, c.h, 1);
          dummy.updateMatrix();
          upper.setMatrixAt(i, dummy.matrix);
        }
        upper.instanceMatrix.needsUpdate = true;
      }
      const sea = seaRef.current;
      if (sea) {
        dummy.quaternion.copy(billboardQuat);
        for (let i = 0; i < CLOUD_SEA.length; i++) {
          const c = CLOUD_SEA[i];
          const base = seaBase[i];
          const dx = t === null ? 0 : Math.sin(t * c.speed + c.phase) * c.drift;
          dummy.position.set(base[0] + dx * s2, base[1], base[2] - dx * s2);
          dummy.scale.set(c.w, c.h, 1);
          dummy.updateMatrix();
          sea.setMatrixAt(i, dummy.matrix);
        }
        sea.instanceMatrix.needsUpdate = true;
      }
      const birds = birdsRef.current;
      if (birds) {
        dummy.scale.setScalar(1);
        for (let i = 0; i < BIRDS.length; i++) {
          const b = BIRDS[i];
          if (t === null) {
            setSkyPosition(dummy.position, b.right, b.up, b.behind);
            dummy.rotation.set(0, 0, 0);
          } else {
            const a = t * b.speed + b.phase;
            setSkyPosition(
              dummy.position,
              b.right + Math.cos(a) * b.radius,
              b.up + Math.sin(a * 1.4) * 0.32,
              b.behind,
            );
            dummy.rotation.set(
              0,
              -a + Math.PI / 4,
              Math.sin(t * 5.0 + b.phase) * 0.22,
            );
          }
          dummy.updateMatrix();
          birds.setMatrixAt(i, dummy.matrix);
        }
        birds.instanceMatrix.needsUpdate = true;
      }
    },
    [dummy, billboardQuat, upperBase, seaBase],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the listed props decide which instances are mounted and need a first pose.
  useLayoutEffect(() => pose(null), [pose, atmosphere, cloudTex, lowGraphics]);

  useFrame(({ clock }) => {
    if (!animated || lowGraphics) return;
    const t = clock.elapsedTime;
    pose(t);

    if (atmosphere === "night" && starsRef.current) {
      const mesh = starsRef.current;
      for (let i = 0; i < STAR_COUNT; i++) {
        const s = starData[i];
        const pulse = 0.65 + 0.45 * Math.sin(t * 1.8 + s.phase);
        dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s.size * pulse);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  if (lowGraphics) return null;

  return (
    <group name={`sky-backdrop-${countryMap}-${atmosphere}`}>
      {/* Gentle sunbeam shafts */}
      {atmosphere !== "night" && beamTex && (
        <group position={beamOrigin} quaternion={billboardQuat}>
          <mesh
            position={[3.8, -4.6, -0.1]}
            rotation={[0, 0, -0.58]}
            renderOrder={ABOVE_SEA}
            raycast={NO_RAYCAST}
          >
            <planeGeometry args={[5.5, 16]} />
            <meshBasicMaterial
              map={beamTex}
              transparent
              opacity={0.7}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh
            position={[6.8, -5.2, -0.12]}
            rotation={[0, 0, -0.45]}
            renderOrder={ABOVE_SEA}
            raycast={NO_RAYCAST}
          >
            <planeGeometry args={[4.4, 15]} />
            <meshBasicMaterial
              map={beamTex}
              transparent
              opacity={0.5}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      {/* Night twinkling 3D starfield */}
      {atmosphere === "night" && (
        <instancedMesh
          ref={starsRef}
          args={[undefined, undefined, STAR_COUNT]}
          frustumCulled={false}
          renderOrder={ABOVE_SEA}
          raycast={NO_RAYCAST}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial
            color="#fff6d6"
            transparent
            opacity={0.88}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>
      )}

      {/* Each layer below is one instanced draw. Three sorts transparent objects
          by their origin, which instances share, so the order is explicit. */}
      {/* 3. Soft feathered lower cloud-sea mist deck hovering beneath the island */}
      {cloudTex && (
        <instancedMesh
          ref={seaRef}
          args={[undefined, undefined, CLOUD_SEA.length]}
          frustumCulled={false}
          raycast={NO_RAYCAST}
          renderOrder={ABOVE_SEA}
        >
          <planeGeometry />
          <meshBasicMaterial
            map={cloudTex}
            transparent
            opacity={p.seaOpacity}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {/* 4. Dreamy soft feathered parallax sky clouds */}
      {cloudTex && (
        <instancedMesh
          ref={upperRef}
          args={[undefined, undefined, UPPER_CLOUDS.length]}
          frustumCulled={false}
          raycast={NO_RAYCAST}
          renderOrder={ABOVE_SEA + 0.1}
        >
          <planeGeometry />
          <meshBasicMaterial
            map={cloudTex}
            transparent
            opacity={p.cloudOpacity}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {/* Soaring distant sky birds (day & sunset) */}
      {atmosphere !== "night" && (
        <instancedMesh
          ref={birdsRef}
          args={[undefined, undefined, BIRDS.length]}
          geometry={birdGeo}
          frustumCulled={false}
          raycast={NO_RAYCAST}
          renderOrder={ABOVE_SEA + 0.2}
        >
          <meshBasicMaterial
            vertexColors
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </instancedMesh>
      )}
    </group>
  );
});
