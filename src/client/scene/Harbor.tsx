import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { bake } from "./Landmarks.js";
import { SHADOW_TINT } from "./toy-shading.js";

/**
 * The harbor around the board: one unlit sea sheet with drawn waves, a painted
 * shoreline where the island meets it, and a few toy boats.
 */

/** Half the square the shoreline is painted on; the sea beyond it is open. */
const SHORE_HALF = 13;
const SHORE_PIXELS = 1024;
/** The sea fades out before the camera's near plane could cut it. */
const SEA_RADIUS = 30;

type SeaPalette = {
  readonly deep: string;
  readonly mid: string;
  readonly shallow: string;
  readonly foam: string;
  readonly wave: number;
  readonly shadow: number;
};

const SEA: Record<AtmosphereMode, SeaPalette> = {
  day: {
    deep: "#2ba9de",
    mid: "#4cc4e8",
    shallow: "#7fe6df",
    foam: "#ffffff",
    wave: 0.34,
    shadow: 0.3,
  },
  sunset: {
    deep: "#c56a86",
    mid: "#e58f84",
    shallow: "#ffc9a0",
    foam: "#fff1dd",
    wave: 0.34,
    shadow: 0.32,
  },
  night: {
    deep: "#16305f",
    mid: "#21477f",
    shallow: "#3f7fae",
    foam: "#bcd9ff",
    wave: 0.2,
    shadow: 0.4,
  },
};

/** Waterline segments [x0, z0, x1, z1, ...] where these meshes cross `seaY`. */
export function shorelineSegments(
  geometries: readonly THREE.BufferGeometry[],
  seaY: number,
): number[] {
  const out: number[] = [];
  for (const geometry of geometries) {
    const position = geometry.getAttribute("position");
    const index = geometry.index;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const hits: number[] = [];
      for (let k = 0; k < 3; k++) {
        const a = index ? index.getX(i + k) : i + k;
        const next = i + ((k + 1) % 3);
        const b = index ? index.getX(next) : next;
        const ya = position.getY(a) - seaY;
        const yb = position.getY(b) - seaY;
        if (ya < 0 === yb < 0) continue;
        const t = ya / (ya - yb);
        hits.push(
          position.getX(a) + (position.getX(b) - position.getX(a)) * t,
          position.getZ(a) + (position.getZ(b) - position.getZ(a)) * t,
        );
      }
      if (hits.length === 4) out.push(...hits);
    }
  }
  return out;
}

/** Closeness to the shore: 1 on the waterline, fading to 0 over 1.5 units. */
function shoreTexture(segments: readonly number[]) {
  const canvas = document.createElement("canvas");
  canvas.width = SHORE_PIXELS;
  canvas.height = SHORE_PIXELS;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#000";
    context.fillRect(0, 0, SHORE_PIXELS, SHORE_PIXELS);
    const scale = SHORE_PIXELS / (SHORE_HALF * 2);
    const path = new Path2D();
    for (let i = 0; i < segments.length; i += 4) {
      path.moveTo(
        (segments[i] + SHORE_HALF) * scale,
        (segments[i + 1] + SHORE_HALF) * scale,
      );
      path.lineTo(
        (segments[i + 2] + SHORE_HALF) * scale,
        (segments[i + 3] + SHORE_HALF) * scale,
      );
    }
    context.lineCap = "round";
    context.lineJoin = "round";
    // Nested strokes build a distance field without a second canvas pass.
    const rings = 28;
    for (let ring = 1; ring <= rings; ring++) {
      const value = Math.round((ring / rings) * 255);
      context.strokeStyle = `rgb(${value} ${value} ${value})`;
      context.lineWidth = (1 - ring / (rings + 1)) * 3 * scale;
      context.stroke(path);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}

const VERTEX = `
varying vec2 vPlane;
void main() {
	vPlane = position.xz;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const FRAGMENT = `
uniform float uTime;
uniform float uWave;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform sampler2D uShore;
varying vec2 vPlane;

// Rounded dashes riding a sine: the painted wave ribbons of a toy sea.
float ribbons( vec2 p, float spacing, float speed ) {
	float row = floor( p.y / spacing );
	float shift = fract( sin( row * 91.7 ) * 437.5 );
	float x = p.x + shift * 9.0 + uTime * speed * ( 0.6 + shift );
	float cell = floor( x / 3.4 );
	float seed = fract( sin( cell * 12.9 + row * 78.2 ) * 437.6 );
	float along = fract( x / 3.4 ) - 0.5;
	float reach = 0.12 + seed * 0.2;
	float bend = sin( along * 15.0 ) * 0.055;
	float away = abs( fract( p.y / spacing ) - 0.5 + bend ) * spacing;
	float taper = 1.0 - smoothstep( reach * 0.6, reach, abs( along ) );
	float width = 0.05 * taper;
	float soft = fwidth( p.y ) + 0.004;
	return step( 0.52, seed ) * ( 1.0 - smoothstep( width, width + soft, away ) ) * step( 0.001, taper );
}

void main() {
	float radius = length( vPlane );
	vec2 shoreUv = vPlane / ${(SHORE_HALF * 2).toFixed(1)} + 0.5;
	vec2 inside = step( vec2( 0.0 ), shoreUv ) * step( shoreUv, vec2( 1.0 ) );
	float shore = texture2D( uShore, shoreUv ).r * inside.x * inside.y;
	float swell = 0.5 + 0.5 * sin( vPlane.x * 0.42 + uTime * 0.25 ) * cos( vPlane.y * 0.37 - uTime * 0.2 );
	vec3 color = mix( uDeep, uMid, swell * 0.55 + smoothstep( 24.0, 9.0, radius ) * 0.45 );
	color = mix( color, uShallow, smoothstep( 0.05, 0.85, shore ) );

	vec2 drift = vec2( vPlane.x - vPlane.y, vPlane.x + vPlane.y ) * 0.7071;
	float waves = ribbons( drift, 1.15, 0.16 ) + ribbons( drift.xy + vec2( 4.0, 0.57 ), 2.3, 0.1 );
	color = mix( color, uFoam, min( waves, 1.0 ) * uWave * ( 1.0 - smoothstep( 0.3, 0.7, shore ) ) );

	// Two foam lines breathe against the rocks, broken up along the coast.
	float wobble = sin( vPlane.x * 3.1 + uTime * 0.7 ) * sin( vPlane.y * 2.7 - uTime * 0.6 );
	float near = shore + wobble * 0.035;
	float line = smoothstep( 0.87, 0.9, near );
	float outerAt = 0.55 + 0.07 * sin( uTime * 0.8 );
	float outer = smoothstep( outerAt - 0.05, outerAt - 0.02, near ) * ( 1.0 - smoothstep( outerAt + 0.02, outerAt + 0.05, near ) );
	color = mix( color, uFoam, max( line * 0.92, outer * 0.5 * smoothstep( -0.5, 0.35, wobble ) ) );

	float alpha = 1.0 - smoothstep( 20.0, ${(SEA_RADIUS - 1).toFixed(1)}, radius );
	gl_FragColor = vec4( color, alpha );
	#include <colorspace_fragment>
}`;

const uniformsFor = (palette: SeaPalette, shore: THREE.Texture) => ({
  uTime: { value: 0 },
  uWave: { value: palette.wave },
  uDeep: { value: new THREE.Color(palette.deep) },
  uMid: { value: new THREE.Color(palette.mid) },
  uShallow: { value: new THREE.Color(palette.shallow) },
  uFoam: { value: new THREE.Color(palette.foam) },
  uShore: { value: shore },
});

/** A boat hull seen from above, bow toward +x, with rounded gunwales. */
function hull(length: number, beam: number, depth: number) {
  const half = length / 2;
  const side = beam / 2;
  const shape = new THREE.Shape();
  shape.moveTo(half, 0);
  shape.quadraticCurveTo(half * 0.62, side, half * 0.1, side);
  shape.lineTo(-half * 0.82, side);
  shape.quadraticCurveTo(-half, side, -half, side * 0.6);
  shape.lineTo(-half, -side * 0.6);
  shape.quadraticCurveTo(-half, -side, -half * 0.82, -side);
  shape.lineTo(half * 0.1, -side);
  shape.quadraticCurveTo(half * 0.62, -side, half, 0);
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 8,
  }).rotateX(-Math.PI / 2);
}

function yacht() {
  return bake([
    { geometry: hull(0.95, 0.3, 0.12), color: "#2f86d6" },
    {
      geometry: hull(0.98, 0.32, 0.03),
      color: "#fffdf6",
      position: [0, 0.14, 0],
    },
    {
      geometry: new THREE.CapsuleGeometry(0.1, 0.22, 4, 12).rotateZ(
        Math.PI / 2,
      ),
      color: "#fffdf6",
      position: [-0.12, 0.22, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.016, 0.02, 0.92, 8),
      color: "#f2c14e",
      position: [0.06, 0.6, 0],
    },
    {
      // A triangular prism, so the sail has a rounded thickness of its own.
      geometry: new THREE.ExtrudeGeometry(
        new THREE.Shape([
          new THREE.Vector2(0, 0),
          new THREE.Vector2(-0.4, 0),
          new THREE.Vector2(0, 0.78),
        ]),
        {
          depth: 0.02,
          bevelEnabled: true,
          bevelThickness: 0.015,
          bevelSize: 0.02,
          bevelSegments: 2,
        },
      ),
      color: "#fffdf6",
      position: [0.02, 0.26, -0.01],
    },
    {
      geometry: new THREE.ExtrudeGeometry(
        new THREE.Shape([
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.28, 0),
          new THREE.Vector2(0, 0.6),
        ]),
        {
          depth: 0.02,
          bevelEnabled: true,
          bevelThickness: 0.015,
          bevelSize: 0.02,
          bevelSegments: 2,
        },
      ),
      color: "#e8443c",
      position: [0.12, 0.26, -0.01],
    },
  ]);
}

function ferry() {
  const windows = [-0.42, -0.22, -0.02, 0.18].flatMap((x) =>
    [-1, 1].map((side) => ({
      geometry: new THREE.BoxGeometry(0.11, 0.08, 0.02),
      color: "#3a7fc4",
      position: [x, 0.36, side * 0.215] as const,
    })),
  );
  return bake([
    { geometry: hull(1.5, 0.52, 0.2), color: "#e8443c" },
    {
      geometry: hull(1.52, 0.54, 0.03),
      color: "#fffdf6",
      position: [0, 0.22, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.86, 0.2, 0.42),
      color: "#fffdf6",
      position: [-0.12, 0.35, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.92, 0.035, 0.48),
      color: "#f6b93b",
      position: [-0.12, 0.465, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.3, 0.15, 0.32),
      color: "#fffdf6",
      position: [0.1, 0.55, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.085, 0.1, 0.24, 14),
      color: "#1e88e5",
      position: [-0.3, 0.6, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14),
      color: "#fffdf6",
      position: [-0.3, 0.7, 0],
    },
    ...windows,
  ]);
}

/** Two thin foam trails opening behind the stern, bow toward +x. */
function wake(length: number, spread: number) {
  const trail = (side: 1 | -1) => {
    const shape = new THREE.Shape();
    shape.moveTo(length * 0.35, side * spread * 0.55);
    shape.quadraticCurveTo(
      -length * 0.3,
      side * spread * 0.75,
      -length,
      side * spread * 1.5,
    );
    shape.quadraticCurveTo(
      -length * 0.3,
      side * spread * 0.4,
      length * 0.35,
      side * spread * 0.55,
    );
    return shape;
  };
  return new THREE.ShapeGeometry([trail(1), trail(-1)], 10).rotateX(
    -Math.PI / 2,
  );
}

type BoatSpec = {
  readonly kind: "yacht" | "ferry";
  /** Middle of its lane, in open water clear of the islets. */
  readonly center: readonly [number, number];
  /** Half the lane's length across the screen, and half its depth. */
  readonly lane: readonly [number, number];
  readonly angle: number;
  readonly speed: number;
  readonly scale: number;
};

const BOATS: readonly BoatSpec[] = [
  {
    kind: "ferry",
    center: [-10.7, -0.9],
    lane: [1.1, 0.5],
    angle: 1.35,
    speed: 0.05,
    scale: 1.05,
  },
  {
    kind: "yacht",
    center: [-2.3, -9.2],
    lane: [0.9, 0.35],
    angle: 1.9,
    speed: -0.07,
    scale: 1.2,
  },
  {
    kind: "yacht",
    center: [-8.9, -3.3],
    lane: [0.7, 0.3],
    angle: 1.7,
    speed: 0.06,
    scale: 0.95,
  },
  {
    kind: "yacht",
    center: [1.3, 10.4],
    lane: [0.9, 0.4],
    angle: 4.6,
    speed: 0.065,
    scale: 1.15,
  },
];

/** Lanes are ellipses lying along the screen, so boats mostly show a side. */
function placeBoat(
  group: THREE.Group,
  boat: BoatSpec,
  y: number,
  time: number,
) {
  const angle = boat.angle + time * boat.speed;
  const across = Math.cos(angle) * boat.lane[0];
  const depth = Math.sin(angle) * boat.lane[1];
  group.position.set(
    boat.center[0] + (across + depth) * Math.SQRT1_2,
    y + Math.sin(time * 1.3 + boat.angle) * 0.025,
    boat.center[1] + (depth - across) * Math.SQRT1_2,
  );
  // The bow (+x) follows the lane's tangent.
  const turn = Math.sign(boat.speed);
  const headingAcross = -Math.sin(angle) * boat.lane[0] * turn;
  const headingDepth = Math.cos(angle) * boat.lane[1] * turn;
  group.rotation.set(
    Math.sin(time * 1.1 + boat.angle * 2) * 0.03,
    Math.atan2(headingAcross - headingDepth, headingAcross + headingDepth),
    0,
  );
}

const NO_RAYCAST = () => {};

export function Harbor({
  y,
  land,
  atmosphere,
  animated,
  lowGraphics,
}: {
  y: number;
  /** Meshes standing in the water; their waterline becomes the shore. */
  land: readonly THREE.BufferGeometry[];
  atmosphere: AtmosphereMode;
  animated: boolean;
  lowGraphics: boolean;
}) {
  const shore = useMemo(
    () => shoreTexture(shorelineSegments(land, y)),
    [land, y],
  );
  const uniforms = useMemo(
    () => uniformsFor(SEA[atmosphere], shore),
    [atmosphere, shore],
  );
  const sheet = useMemo(
    () => new THREE.CircleGeometry(SEA_RADIUS, 48).rotateX(-Math.PI / 2),
    [],
  );
  const models = useMemo(
    () => ({
      yacht: yacht(),
      ferry: ferry(),
      yachtWake: wake(1, 0.26),
      ferryWake: wake(1.4, 0.42),
    }),
    [],
  );
  const boats = useRef<(THREE.Group | null)[]>([]);
  useEffect(() => () => shore.dispose(), [shore]);
  useEffect(() => () => sheet.dispose(), [sheet]);
  useEffect(
    () => () => {
      for (const model of Object.values(models)) model.dispose();
    },
    [models],
  );
  useFrame(({ clock }) => {
    if (!animated || lowGraphics) return;
    const time = clock.elapsedTime;
    uniforms.uTime.value = time;
    for (let i = 0; i < BOATS.length; i++) {
      const group = boats.current[i];
      if (group) placeBoat(group, BOATS[i], y, time);
    }
  });
  const palette = SEA[atmosphere];
  return (
    <group name="harbor">
      {/* Drawn after the land, so it covers every submerged foot of the cliffs
          without writing depth over the clouds. */}
      <mesh
        geometry={sheet}
        position={[0, y, 0]}
        renderOrder={1}
        raycast={NO_RAYCAST}
      >
        <shaderMaterial
          key={atmosphere}
          vertexShader={VERTEX}
          fragmentShader={FRAGMENT}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {!lowGraphics && (
        <mesh
          position={[0, y + 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={2}
          receiveShadow
          raycast={NO_RAYCAST}
        >
          <planeGeometry args={[SHORE_HALF * 2, SHORE_HALF * 2]} />
          <shadowMaterial
            color={SHADOW_TINT}
            opacity={palette.shadow}
            depthWrite={false}
          />
        </mesh>
      )}
      {BOATS.map((boat, i) => (
        <group
          key={boat.center[0]}
          ref={(group) => {
            boats.current[i] = group;
            if (group) placeBoat(group, boat, y, 0);
          }}
          scale={boat.scale}
        >
          <mesh geometry={models[boat.kind]} castShadow raycast={NO_RAYCAST}>
            <meshStandardMaterial
              vertexColors
              roughness={0.3}
              metalness={0.04}
            />
          </mesh>
          <mesh
            geometry={
              boat.kind === "ferry" ? models.ferryWake : models.yachtWake
            }
            position={[-0.15, 0.03, 0]}
            renderOrder={3}
            raycast={NO_RAYCAST}
          >
            <meshBasicMaterial
              color={palette.foam}
              transparent
              opacity={0.85}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
