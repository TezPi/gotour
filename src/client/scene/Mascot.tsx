import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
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
      roughness: 0.57,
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
      const raise = cheer * 1.6 + breath * 0.055;
      armL.rotation.set(swing, 0, -raise);
      armR.rotation.set(-swing, 0, raise);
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
