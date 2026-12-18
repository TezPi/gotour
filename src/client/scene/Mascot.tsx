import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ModelId } from "../characters/skins.js";
import { mesh, useMiniatures } from "./miniatures.js";

export function restPose() {
  return { yaw: 0, stride: 0, lean: 0, height: 1, cheer: 0 };
}

export type PawnPose = ReturnType<typeof restPose>;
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
    return { root, head, eyes, tail, armL, armR, legL, legR, material };
  }, [nodes, model]);
  useEffect(() => () => rig.material.dispose(), [rig]);

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime + phase : 0;
    const breath = Math.sin(2.35 * t);
    const glance = Math.sin(1.17 * t);
    const blink = animated
      ? Math.max(0, 1 - Math.abs((t % 4.1) - 3.6) / 0.095)
      : 0;
    const { stride, lean, cheer } = pose;
    const { head, eyes, tail, armL, armR, legL, legR } = rig;
    // Lift the chin towards the high board camera, while the studio looks level.
    head.rotation.set(
      (board ? -0.23 : 0) + breath * 0.028 - lean * 0.6 - cheer * 0.13,
      glance * 0.16 + stride * 0.09,
      0.04 * glance - stride * 0.07,
    );
    eyes.scale.y = 1 - blink * 0.94;
    const swing = stride * 0.82 + breath * 0.06;
    const raise = model === "guardian" ? 0 : cheer * 1.6 + breath * 0.055;
    armL.rotation.set(swing, 0, -raise);
    armR.rotation.set(-swing, 0, raise);
    legL.rotation.x = -stride * 0.85;
    legR.rotation.x = stride * 0.85;
    if (tail)
      tail.rotation.set(
        0.12 * breath + lean,
        0.23 * Math.sin(t * 3.1) + stride * 0.21,
        0,
      );
  });

  return <primitive object={rig.root} position={[0, 0.07, 0]} dispose={null} />;
}
