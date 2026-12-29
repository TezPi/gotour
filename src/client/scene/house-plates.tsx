import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { boardSizeOf, MAX_BOARD_SIZE } from "../../shared/board/index.js";
import type { PublicState } from "../../shared/engine/index.js";
import { PLAYER_COLORS } from "../ui/board-display.js";
import {
  buildingBand,
  buildingBandZ,
  LOT_TOP,
  lotWidth,
  screenTop,
  tilePoint,
  visibleFaces,
} from "./board-layout.js";

const POST_HEIGHT = 0.17;
const PLATE_SIZE = [0.17, 0.115] as const;
const COLUMNS = 8;
const ROWS = Math.ceil(MAX_BOARD_SIZE / COLUMNS);
const CELL = [96, 64] as const;

/**
 * Every street number on one canvas. Channels are masks, not colours: alpha is
 * the plate, red the inner panel that takes the owner's colour and green the
 * digits, so one draw call paints every plate in its owner's colour.
 */
function numberAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = COLUMNS * CELL[0];
  canvas.height = ROWS * CELL[1];
  const context = canvas.getContext("2d");
  if (context) {
    context.font =
      "900 38px 'Paytone One', 'Trebuchet MS', 'Segoe UI', sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (let number = 0; number < MAX_BOARD_SIZE; number++) {
      const x = (number % COLUMNS) * CELL[0];
      const y = Math.floor(number / COLUMNS) * CELL[1];
      context.fillStyle = "rgb(0,0,0)";
      context.beginPath();
      context.roundRect(x + 2, y + 2, CELL[0] - 4, CELL[1] - 4, 12);
      context.fill();
      context.fillStyle = "rgb(255,0,0)";
      context.beginPath();
      context.roundRect(x + 7, y + 7, CELL[0] - 14, CELL[1] - 14, 9);
      context.fill();
      context.fillStyle = "rgb(0,255,0)";
      context.fillText(String(number), x + CELL[0] / 2, y + CELL[1] / 2 + 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  return texture;
}

function plateMaterial(atlas: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      atlas: { value: atlas },
      size: { value: new THREE.Vector2(...PLATE_SIZE) },
      cellSize: { value: new THREE.Vector2(1 / COLUMNS, 1 / ROWS) },
    },
    // A camera-facing quad around each instance's origin, so the number reads
    // upright whichever way the board is turned.
    vertexShader: /* glsl */ `
      attribute vec2 cell;
      attribute vec3 plateColor;
      uniform vec2 size;
      uniform vec2 cellSize;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = (cell + vec2(uv.x, 1.0 - uv.y)) * cellSize;
        vColor = plateColor;
        vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        center.xy += position.xy * size;
        gl_Position = projectionMatrix * center;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D atlas;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vec4 mask = texture2D(atlas, vUv);
        if (mask.a < 0.5) discard;
        vec3 color = mix(vec3(1.0), vColor, mask.r);
        color = mix(color, vec3(1.0), mask.g);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Every bought city or beach shows a little house-number plate on a post in
 * the owner's colour, at the corner of its plot nearest the camera, clear of
 * the buildings, the printed name and the price. Two draw calls in all.
 */
export function HousePlates({ state }: { state: PublicState | null }) {
  const boardSize = boardSizeOf(state?.config);
  const posts = useRef<THREE.InstancedMesh>(null);
  const plates = useRef<THREE.InstancedMesh>(null);
  const atlas = useMemo(numberAtlas, []);
  const material = useMemo(() => plateMaterial(atlas), [atlas]);
  // Per-plate atlas cell and owner colour (linear), set before first render.
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1);
    plane.setAttribute(
      "cell",
      new THREE.InstancedBufferAttribute(
        new Float32Array(MAX_BOARD_SIZE * 2),
        2,
      ),
    );
    plane.setAttribute(
      "plateColor",
      new THREE.InstancedBufferAttribute(
        new Float32Array(MAX_BOARD_SIZE * 3),
        3,
      ),
    );
    return plane;
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(), []);
  useEffect(
    () => () => {
      atlas.dispose();
      material.dispose();
      geometry.dispose();
    },
    [atlas, material, geometry],
  );

  const key = (state?.properties ?? [])
    .filter((property) => property.owner != null)
    .map((property) => `${property.tile}:${property.owner}`)
    .join(",");

  useEffect(() => {
    const postMesh = posts.current;
    const plateMesh = plates.current;
    if (!postMesh || !plateMesh) return;
    const cells = geometry.getAttribute(
      "cell",
    ) as THREE.InstancedBufferAttribute;
    const colors = geometry.getAttribute(
      "plateColor",
    ) as THREE.InstancedBufferAttribute;
    const half = lotWidth(boardSize) / 2;
    let count = 0;
    for (const entry of key ? key.split(",") : []) {
      const [tile, owner] = entry.split(":").map(Number);
      const [faceX] = visibleFaces(tile, boardSize);
      const z =
        buildingBandZ(tile, boardSize) -
        screenTop(tile, boardSize) * (buildingBand(boardSize) / 2 - 0.05);
      const [x, worldZ] = tilePoint(tile, faceX * (half - 0.07), z, boardSize);
      dummy.position.set(x, LOT_TOP + POST_HEIGHT / 2, worldZ);
      dummy.scale.set(1, POST_HEIGHT, 1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(count, dummy.matrix);
      dummy.position.y = LOT_TOP + POST_HEIGHT + 0.05;
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      plateMesh.setMatrixAt(count, dummy.matrix);
      tint.set(PLAYER_COLORS[owner] ?? "#173b45");
      colors.setXYZ(count, tint.r, tint.g, tint.b);
      cells.setXY(count, tile % COLUMNS, Math.floor(tile / COLUMNS));
      count += 1;
    }
    postMesh.count = plateMesh.count = count;
    postMesh.instanceMatrix.needsUpdate = true;
    plateMesh.instanceMatrix.needsUpdate = true;
    colors.needsUpdate = true;
    cells.needsUpdate = true;
  }, [key, boardSize, geometry, dummy, tint]);

  return (
    <>
      <instancedMesh
        ref={posts}
        args={[undefined, undefined, MAX_BOARD_SIZE]}
        frustumCulled={false}
        castShadow
      >
        <cylinderGeometry args={[0.011, 0.013, 1, 6]} />
        <meshStandardMaterial color="#e9e1cf" roughness={0.6} />
      </instancedMesh>
      <instancedMesh
        ref={plates}
        args={[geometry, material, MAX_BOARD_SIZE]}
        frustumCulled={false}
      />
    </>
  );
}
