import { useFrame, useLoader } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinnedScene } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  isStandaloneModel,
  type StandaloneModelId,
} from "../characters/cast.js";
import type { ModelId } from "../characters/skins.js";
import { type PawnPose, restPose, stepLeg } from "./choreography.js";
import { mesh, useMiniatures } from "./miniatures.js";
import { releaseBatch, rigidBatch } from "./rigid-batch.js";

const STILL = restPose();

export interface FigureMotion {
  pose?: PawnPose;
  animated?: boolean;
  phase?: number;
  board?: boolean;
}

type StandaloneSpec = {
  readonly url: string;
  readonly targetHeight: number;
  /** Optional raw-space X/Z point that sits over the center of the plinth. */
  readonly anchorRawXZ?: readonly [number, number];
  /** Optional mesh names from the source GLB to hide (e.g. a redundant scan base). */
  readonly hideMeshes?: readonly string[];
  readonly yawOffset?: number;
};

const STANDALONE_SPECS: Record<StandaloneModelId, StandaloneSpec> = {
  judgeman: {
    url: "/assets/miniatures/judgeman.glb",
    targetHeight: 0.54,
    // Keep Higuruma's boots planted on the plinth while Judgeman looms behind.
    anchorRawXZ: [0.02, 0.42],
  },
  rengoku: {
    url: "/assets/miniatures/rengoku.glb",
    targetHeight: 0.56,
    // Hide the scan's flat black disc so Rengoku stands directly on the gold collar.
    hideMeshes: ["Object_5"],
  },
  inosuke: {
    url: "/assets/miniatures/inosuke.glb",
    targetHeight: 0.55,
    // Hide the large flat shadow-catcher floor plane and center his lunging stance.
    hideMeshes: ["Object_6"],
    anchorRawXZ: [2.4, 4.8],
    yawOffset: -0.32,
  },
  miwa: {
    url: "/assets/miniatures/miwa.glb",
    targetHeight: 0.56,
    // Keep her loafers centered on the plinth while her katana extends behind.
    anchorRawXZ: [0.0, 0.04],
  },
  yuji: {
    url: "/assets/miniatures/yuji.glb",
    targetHeight: 0.56,
  },
};

function StandalonePlaceholder() {
  return (
    <group position={[0, 0.07, 0]}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.2, 6, 12]} />
        <meshStandardMaterial color="#e8d8be" roughness={0.5} />
      </mesh>
    </group>
  );
}

function StandaloneMascot({
  model,
  animated,
  phase = 0,
  pose = STILL,
  board,
}: FigureMotion & { model: StandaloneModelId }) {
  const spec = STANDALONE_SPECS[model];
  const gltf = useLoader(GLTFLoader, spec.url);
  const motionRef = useRef<THREE.Group>(null);

  const instance = useMemo(() => {
    const cloned = cloneSkinnedScene(gltf.scene);
    const hidden = spec.hideMeshes ? new Set(spec.hideMeshes) : null;
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (hidden?.has(obj.name)) {
          obj.visible = false;
          return;
        }
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj instanceof THREE.SkinnedMesh) {
          obj.frustumCulled = false;
        }
        // Push Blender Solidify outline meshes slightly back in depth so they
        // frame the silhouette cleanly without z-fighting on front surfaces.
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (const mat of mats) {
          if (mat?.name === "OH_Outline_Material") {
            mat.polygonOffset = true;
            mat.polygonOffsetFactor = 2;
            mat.polygonOffsetUnits = 2;
          }
        }
      }
    });

    cloned.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) bounds.expandByObject(obj);
    });
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    const scale = spec.targetHeight / Math.max(size.y, 0.001);
    const anchorX = spec.anchorRawXZ ? spec.anchorRawXZ[0] : center.x;
    const anchorZ = spec.anchorRawXZ ? spec.anchorRawXZ[1] : center.z;
    cloned.scale.setScalar(scale);
    cloned.position.set(
      -anchorX * scale,
      -bounds.min.y * scale,
      -anchorZ * scale,
    );

    const pivot = new THREE.Group();
    if (spec.yawOffset) pivot.rotation.y = spec.yawOffset;
    pivot.add(cloned);

    let mixer: THREE.AnimationMixer | null = null;
    if (gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      for (const clip of gltf.animations) {
        mixer.clipAction(clip).play();
      }
      // Advance once to pose the armature cleanly even when static.
      mixer.update(0.01);
    }

    return { pivot, mixer };
  }, [gltf, spec]);

  useEffect(
    () => () => {
      instance.mixer?.stopAllAction();
      instance.mixer?.uncacheRoot(instance.pivot);
    },
    [instance],
  );

  useFrame(({ clock }, delta) => {
    if (animated && instance.mixer) {
      instance.mixer.update(Math.min(delta, 0.05));
    }
    const group = motionRef.current;
    if (!group) return;
    const t = animated ? clock.elapsedTime + phase : 0;
    const { walk, cheer } = pose;
    const stride = Math.sin(pose.phase) * walk;
    const hop = Math.abs(Math.sin(pose.phase)) * 0.036 * walk;
    const cheerHop = cheer * Math.abs(Math.sin(t * 7.5)) * 0.055;
    group.position.set(0, 0.07 + hop + cheerHop, 0);
    group.rotation.set(
      (board ? -0.04 : 0) + 0.08 * walk - 0.06 * cheer,
      stride * 0.08,
      Math.cos(pose.phase) * 0.05 * walk + cheer * Math.sin(t * 7.5) * 0.07,
    );
  });

  return (
    <group ref={motionRef} position={[0, 0.07, 0]}>
      <primitive object={instance.pivot} dispose={null} />
    </group>
  );
}

/** Where a cheering arm stops, in radians up from hanging straight down. */
const CHEER_ARM = 2.2;

/** How far this arm still has to rise; some are sculpted already waving. */
function cheerReach(arm: THREE.BufferGeometry) {
  arm.computeBoundingBox();
  const { x, y } = (arm.boundingBox as THREE.Box3).getCenter(
    new THREE.Vector3(),
  );
  return Math.max(0, CHEER_ARM - Math.atan2(Math.abs(x), -y));
}

// Reuse the gltfjsx meshes and their Blender joint origins. Each player gets
// independent transforms, even when several seats share the same character.
export function Mascot(props: FigureMotion & { model: ModelId }) {
  if (isStandaloneModel(props.model)) {
    return (
      <Suspense fallback={<StandalonePlaceholder />}>
        <StandaloneMascot {...props} model={props.model} />
      </Suspense>
    );
  }
  return <CastMascot {...props} />;
}

function CastMascot({
  model,
  animated,
  phase = 0,
  pose = STILL,
  board,
}: FigureMotion & { model: ModelId }) {
  const nodes = useMiniatures("cast");
  const rig = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
    });
    // The joints only carry transforms; one batch draws every piece.
    const joints: THREE.Object3D[] = [];
    const pieces: THREE.BufferGeometry[] = [];
    function part(name: string) {
      const source = mesh(nodes, `${model}_${name}`);
      const joint = new THREE.Object3D();
      joint.position.copy(source.position);
      joints.push(joint);
      pieces.push(source.geometry);
      return joint;
    }
    part("body");
    const head = part("head");
    const eyes = part("eyes");
    eyes.position.sub(head.position);
    head.add(eyes);
    const armL = part("armL");
    const armR = part("armR");
    const legL = part("legL");
    const legR = part("legR");
    const tail = model === "indigo" ? null : part("tail");
    const batch = rigidBatch(pieces, material);
    batch.castShadow = true;
    batch.receiveShadow = true;
    return {
      batch,
      joints,
      head,
      eyes,
      tail,
      armL,
      armR,
      legL,
      legR,
      material,
      hip: legL.position.clone(),
      shoulder: armL.position.clone(),
      reachL: cheerReach(mesh(nodes, `${model}_armL`).geometry),
      reachR: cheerReach(mesh(nodes, `${model}_armR`).geometry),
    };
  }, [nodes, model]);
  useEffect(
    () => () => {
      rig.material.dispose();
      releaseBatch(rig.batch);
    },
    [rig],
  );

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime + phase : 0;
    const breath = Math.sin(2.35 * t);
    const glance = Math.sin(1.17 * t);
    const blink = animated
      ? Math.max(0, 1 - Math.abs((t % 4.1) - 3.6) / 0.095)
      : 0;
    const { walk, cheer } = pose;
    const stride = Math.sin(pose.phase) * walk;
    const lift = Math.cos(pose.phase) * walk;
    const { hip, shoulder } = rig;
    const { head, eyes, tail, armL, armR, legL, legR } = rig;
    // Lift the chin towards the high board camera, while the studio looks level.
    head.rotation.set(
      (board ? -0.23 : 0) + breath * 0.028 - walk * 0.055 - cheer * 0.13,
      glance * 0.16 + stride * 0.09,
      0.04 * glance - stride * 0.07,
    );
    eyes.scale.y = 1 - blink * 0.94;
    if (model === "guardian") {
      // The lion has a short body and longer front legs. Shift the
      // fore and hind steps apart so the paws clear one another at midbody.
      stepLeg(
        legL,
        hip.y,
        hip.z,
        hip.y,
        0.58 * stride - 0.22 * walk,
        Math.max(0, lift),
      );
      stepLeg(
        legR,
        hip.y,
        hip.z,
        hip.y,
        -0.58 * stride - 0.22 * walk,
        Math.max(0, -lift),
      );
      stepLeg(
        armL,
        shoulder.y,
        shoulder.z,
        shoulder.y,
        -0.4 * stride + 0.16 * walk,
        Math.max(0, -lift),
      );
      stepLeg(
        armR,
        shoulder.y,
        shoulder.z,
        shoulder.y,
        0.4 * stride + 0.16 * walk,
        Math.max(0, lift),
      );
    } else {
      stepLeg(legL, hip.y, hip.z, hip.y, stride, Math.max(0, lift));
      stepLeg(legR, hip.y, hip.z, hip.y, -stride, Math.max(0, -lift));
      const swing = stride * 0.64 + breath * 0.06;
      const sway = breath * 0.055;
      armL.rotation.set(swing, 0, -cheer * rig.reachL - sway);
      armR.rotation.set(-swing, 0, cheer * rig.reachR + sway);
    }
    if (tail)
      tail.rotation.set(
        0.12 * breath + 0.12 * walk,
        0.23 * Math.sin(t * 3.1) + stride * 0.21,
        0,
      );
    // The eyes follow the head in this list, so their parent is up to date.
    for (let index = 0; index < rig.joints.length; index++) {
      const joint = rig.joints[index];
      joint.updateMatrix();
      if (joint === eyes) joint.matrix.premultiply(head.matrix);
      rig.batch.setMatrixAt(index, joint.matrix);
    }
  });

  return (
    <primitive object={rig.batch} position={[0, 0.07, 0]} dispose={null} />
  );
}
