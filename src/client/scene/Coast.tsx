import { useFrame } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  type BoardRule,
  type BoardSize,
  getBoard,
} from "../../shared/board/index.js";
import {
  buildingBand,
  faceRotation,
  isCorner,
  LOT_GAP,
  LOT_TOP,
  lotDepth,
  lotWidth,
  screenTop,
  tilePoint,
} from "./board-layout.js";
import { useScenery } from "./miniatures.js";

// Match the printed beach: the shoreline is 62% of the building band.
// Each beach has its own phase but all share one material and draw call.
const vertexShader = `
  varying vec2 vUv;
  varying float phase;
  void main() {
    vUv = uv;
    phase = float(gl_InstanceID) * 2.17;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
  }
`;
const fragmentShader = `
  varying vec2 vUv;
  varying float phase;
  uniform float time;
  void main() {
    float t = time + phase;
    float x = vUv.x;
    float ripple = 0.021*sin(32.*x+1.8*t)+0.012*sin(57.*x-2.*t);
    float distanceInland = (1.-vUv.y) + ripple;
    float shore = 0.86 + 0.06*sin(2.1*t + 3.*x);
    float depth = shore-distanceInland;
    float white = 1.-smoothstep(.012,.075,abs(depth));
    float crest = sin(25.*distanceInland-3.8*t+sin(21.*x+t));
    float sparkle = smoothstep(.78,1.,crest)*smoothstep(-.2,.9,cos(25.*x+2.*t));
    vec3 lagoon = mix(vec3(.012,.39,.62),vec3(.19,.88,.81),smoothstep(.0,.9,distanceInland));
    gl_FragColor=vec4(mix(lagoon,vec3(1.),max(white,sparkle*.8)),.93*smoothstep(-.06,.01,depth));
    #include <colorspace_fragment>
  }
`;

export const Coast = memo(function Coast({
  boardRule,
  boardSize,
  animated,
  showWater,
}: {
  boardRule: BoardRule;
  boardSize: BoardSize;
  animated: boolean;
  showWater: boolean;
}) {
  const { palm, parasol } = useScenery();
  const palms = useRef<THREE.InstancedMesh>(null);
  const umbrellas = useRef<THREE.InstancedMesh>(null);
  const water = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const width = lotWidth(boardSize);
  const depth = buildingBand(boardSize) * 0.71;
  const plots = useMemo(
    () =>
      getBoard({ boardRule, boardSize })
        .filter((tile) => tile.kind === "resort")
        .map(({ index }) => {
          const top = screenTop(index, boardSize);
          // Leave the adjacent corner's pawn visible from the board camera.
          const byCorner = isCorner(index - 1, boardSize);
          const point = (x: number, inland: number) =>
            tilePoint(
              index,
              x * width,
              top * (lotDepth(boardSize) / 2 - inland),
              boardSize,
            );
          return {
            water: point(0, depth / 2 + LOT_GAP / 2),
            canopy: point(byCorner ? -0.19 : -0.26, 0.38),
            palm: byCorner ? point(-0.12, 0.13) : point(-0.32, 0.2),
            yaw: faceRotation(index, boardSize),
          };
        }),
    [boardRule, boardSize, width, depth],
  );

  useLayoutEffect(() => {
    const surf = water.current;
    const shades = umbrellas.current;
    if (!shades || !surf) return;
    for (const [index, plot] of plots.entries()) {
      dummy.position.set(plot.water[0], LOT_TOP + 0.003, plot.water[1]);
      dummy.rotation.set(-Math.PI / 2, 0, plot.yaw);
      dummy.scale.set(width - LOT_GAP, depth, 1);
      dummy.updateMatrix();
      surf.setMatrixAt(index, dummy.matrix);
      dummy.position.set(plot.canopy[0], LOT_TOP, plot.canopy[1]);
      dummy.rotation.set(0, plot.yaw + 0.24, 0);
      dummy.scale.setScalar(0.68 * Math.min(1, width));
      dummy.updateMatrix();
      shades.setMatrixAt(index, dummy.matrix);
    }
    for (const mesh of [surf, shades]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [plots, width, depth, dummy]);

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime : 0;
    uniforms.time.value = t;
    const trees = palms.current;
    if (!trees) return;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      dummy.position.set(p.palm[0], LOT_TOP, p.palm[1]);
      dummy.rotation.set(
        0,
        p.yaw + i * 0.6,
        animated ? Math.sin(t * 1.7 + i) * 0.085 : 0,
      );
      dummy.scale.setScalar(0.67 * Math.min(1, width));
      dummy.updateMatrix();
      trees.setMatrixAt(i, dummy.matrix);
    }
    trees.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={palms}
        args={[palm, undefined, plots.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial vertexColors roughness={0.84} />
      </instancedMesh>
      <instancedMesh
        ref={umbrellas}
        args={[parasol, undefined, plots.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.72} />
      </instancedMesh>
      <instancedMesh
        ref={water}
        args={[undefined, undefined, plots.length]}
        visible={showWater}
      >
        <planeGeometry />
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
});
