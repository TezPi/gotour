import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ModelId } from "../characters/skins.js";
import { type PawnPose, restPose, stepLeg } from "./choreography.js";
import { mesh, useMiniatures } from "./miniatures.js";

const STILL = restPose();

export interface FigureMotion {
  pose?: PawnPose;
  animated?: boolean;
  phase?: number;
  board?: boolean;
}

/** Where a cheering arm stops, in radians up from hanging straight down. */
const CHEER_ARM = 2.2;

/** How far this arm still has to rise; some are sculpted already waving. */
function cheerReach(arm: THREE.Mesh) {
  arm.geometry.computeBoundingBox();
  const { x, y } = (arm.geometry.boundingBox as THREE.Box3).getCenter(
    new THREE.Vector3(),
  );
  return Math.max(0, CHEER_ARM - Math.atan2(Math.abs(x), -y));
}

// Reuse the gltfjsx meshes and their Blender joint origins. Each player gets
// independent transforms, even when several seats share the same character.
export function Mascot({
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
    function part(name: string) {
      const source = mesh(nodes, `${model}_${name}`);
      const piece = new THREE.Mesh(source.geometry, material);
      piece.position.copy(source.position);
      piece.castShadow = true;
      piece.receiveShadow = true;
      return piece;
    }
    const head = part("head");
    const eyes = part("eyes");
    eyes.position.sub(head.position);
    head.add(eyes);
    const armL = part("armL");
    const armR = part("armR");
    const legL = part("legL");
    const legR = part("legR");
    const tail = model === "indigo" ? null : part("tail");
    const root = new THREE.Group();
    root.add(part("body"), head, armL, armR, legL, legR);
    if (tail) root.add(tail);
    return {
      root,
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
      reachL: cheerReach(armL),
      reachR: cheerReach(armR),
    };
  }, [nodes, model]);
  useEffect(() => () => rig.material.dispose(), [rig]);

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
  });

  return <primitive object={rig.root} position={[0, 0.07, 0]} dispose={null} />;
}
