import { useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { BoardSize, CountryMapId } from "../../shared/board/index.js";
import type { PublicState, Seat } from "../../shared/engine/index.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import {
  CITY_ROAD_TOP,
  isCorner,
  pawnSpot,
  ROAD_TOP,
  sideFrame,
  tileSide,
} from "./board-layout.js";

export type CameraMode = "overview" | "first-person";

export type FirstPersonLook = {
  /** Horizontal head-turn offset in radians relative to the road heading. */
  yaw: number;
  /** Vertical look pitch in radians (negative looks slightly down at the road). */
  pitch: number;
  /** Vertical field of view in degrees. */
  fov: number;
};

export const DEFAULT_FP_LOOK: FirstPersonLook = {
  yaw: 0,
  pitch: -0.15,
  fov: 64,
};

export const FP_MIN_PITCH = -0.58;
export const FP_MAX_PITCH = 0.72;
export const FP_MIN_FOV = 50;
export const FP_MAX_FOV = 82;

/** Character eye height above the pawn's standing surface. */
const EYE_HEIGHT = 0.62;
/** Slight forward offset so the camera sits cleanly ahead of the token center. */
const EYE_FORWARD = 0.1;
/** Inward tilt ratio so the road, buildings and central monument frame together. */
const INWARD_BIAS = 0.14;

export function clampFirstPersonLook(look: FirstPersonLook): FirstPersonLook {
  return {
    yaw: look.yaw,
    pitch: THREE.MathUtils.clamp(look.pitch, FP_MIN_PITCH, FP_MAX_PITCH),
    fov: THREE.MathUtils.clamp(look.fov, FP_MIN_FOV, FP_MAX_FOV),
  };
}

/** Shortest signed angle difference in [-PI, PI]. */
function shortestAngleDelta(from: number, to: number): number {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/** Natural clockwise street heading (radians) for a character standing on `tile`. */
export function tileForwardHeading(tile: number, boardSize: number): number {
  const side = tileSide(tile, boardSize);
  const { along, inward } = sideFrame(side);
  const bias = isCorner(tile, boardSize) ? INWARD_BIAS * 1.15 : INWARD_BIAS;
  const fx = along[0] + inward[0] * bias;
  const fz = along[1] + inward[1] * bias;
  return Math.atan2(fx, fz);
}

/** Procedural 360-degree equirectangular sky dome texture for First-Person view. */
function createSkyDomeTexture(
  atmosphere: AtmosphereMode,
  countryMap: CountryMapId,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (atmosphere === "night") {
    grad.addColorStop(0, "#0b142c");
    grad.addColorStop(0.35, "#172a52");
    grad.addColorStop(0.52, "#243f70");
    grad.addColorStop(0.68, "#162647");
    grad.addColorStop(1, "#0b1324");
  } else if (atmosphere === "sunset") {
    grad.addColorStop(0, "#494885");
    grad.addColorStop(0.28, "#8c6196");
    grad.addColorStop(0.46, "#ea8b7a");
    grad.addColorStop(0.55, "#ffca8a");
    grad.addColorStop(0.72, "#7d5b75");
    grad.addColorStop(1, "#352942");
  } else if (countryMap === "eg") {
    grad.addColorStop(0, "#4ea3e0");
    grad.addColorStop(0.35, "#94d4f5");
    grad.addColorStop(0.51, "#fff1cf");
    grad.addColorStop(0.66, "#e3cfa3");
    grad.addColorStop(1, "#9c8d71");
  } else if (countryMap === "jp") {
    grad.addColorStop(0, "#5da9e8");
    grad.addColorStop(0.34, "#a6daf8");
    grad.addColorStop(0.51, "#ffeef4");
    grad.addColorStop(0.66, "#b8d6e8");
    grad.addColorStop(1, "#799db5");
  } else {
    grad.addColorStop(0, "#469ce0");
    grad.addColorStop(0.34, "#8fd1f7");
    grad.addColorStop(0.5, "#e6f7ff");
    grad.addColorStop(0.65, "#aad4e8");
    grad.addColorStop(1, "#6297b5");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Horizon atmospheric glow & soft painted clouds wrapped cleanly across x = 0 / width
  const drawRadialWrapped = (
    cx: number,
    cy: number,
    r0: number,
    r1: number,
    stops: readonly [number, string][],
  ) => {
    for (const offset of [-width, 0, width]) {
      const gx = cx + offset;
      if (gx + r1 < 0 || gx - r1 > width) continue;
      const g = ctx.createRadialGradient(gx, cy, r0, gx, cy, r1);
      for (const [pos, col] of stops) g.addColorStop(pos, col);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, cy, r1, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (atmosphere === "night") {
    ctx.fillStyle = "rgba(255, 248, 224, 0.85)";
    for (let i = 0; i < 95; i++) {
      const sx = ((i * 73 + 19) % width) + 0.5;
      const sy = ((i * 41 + 11) % Math.floor(height * 0.44)) + 4;
      const r = i % 7 === 0 ? 1.5 : 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    drawRadialWrapped(130, 62, 3, 38, [
      [0, "rgba(255, 250, 226, 0.96)"],
      [0.28, "rgba(180, 214, 255, 0.35)"],
      [1, "rgba(180, 214, 255, 0)"],
    ]);
  } else {
    const sunY = atmosphere === "sunset" ? 118 : 72;
    drawRadialWrapped(140, sunY, 5, 58, [
      [
        0,
        atmosphere === "sunset"
          ? "rgba(255, 242, 186, 0.96)"
          : "rgba(255, 253, 232, 0.94)",
      ],
      [
        0.35,
        atmosphere === "sunset"
          ? "rgba(255, 178, 108, 0.38)"
          : "rgba(255, 244, 200, 0.28)",
      ],
      [1, "rgba(255, 244, 200, 0)"],
    ]);
  }

  // Soft banded horizon clouds wrapped across the seam for a continuous 360 sky
  const cloudColor =
    atmosphere === "night"
      ? "rgba(96, 130, 188, 0.24)"
      : atmosphere === "sunset"
        ? "rgba(255, 224, 198, 0.42)"
        : "rgba(255, 255, 255, 0.5)";
  ctx.fillStyle = cloudColor;
  for (let i = 0; i < 24; i++) {
    const cx = (i * 23 + 17) % width;
    const cy = 94 + (i % 5) * 8;
    const rx = 24 + (i % 4) * 14;
    const ry = 5 + (i % 3) * 3;
    for (const offset of [-width, 0, width]) {
      if (cx + offset + rx < 0 || cx + offset - rx > width) continue;
      ctx.beginPath();
      ctx.ellipse(cx + offset, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function FirstPersonSkyDome({
  atmosphere,
  countryMap,
}: {
  atmosphere: AtmosphereMode;
  countryMap: CountryMapId;
}) {
  const texture = useMemo(
    () => createSkyDomeTexture(atmosphere, countryMap),
    [atmosphere, countryMap],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh name="first-person-sky-dome" renderOrder={-20} raycast={() => {}}>
      <sphereGeometry args={[72, 28, 18]} />
      <meshBasicMaterial
        map={texture}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        toneMapped={false}
      />
    </mesh>
  );
}

export function FirstPersonRig({
  active,
  seat,
  state,
  boardSize,
  city = false,
  pawns,
  lookRef,
  reducedMotion,
  onRestoreOverview,
  onInvalidateRef,
}: {
  active: boolean;
  seat: Seat;
  state: PublicState | null;
  boardSize: BoardSize;
  /** A modelled city: its road lies on the board. */
  city?: boolean;
  pawns: MutableRefObject<(THREE.Group | null)[]>;
  lookRef: MutableRefObject<FirstPersonLook>;
  reducedMotion: boolean;
  onRestoreOverview: (ortho: THREE.OrthographicCamera) => void;
  onInvalidateRef: MutableRefObject<(() => void) | null>;
}) {
  const { camera, set, size, invalidate } = useThree();
  const orthoRef = useRef<THREE.OrthographicCamera | null>(null);
  const fpCamera = useMemo(
    () => new THREE.PerspectiveCamera(DEFAULT_FP_LOOK.fov, 1, 0.05, 140),
    [],
  );

  // Capture the default orthographic camera once so toggling never remounts Canvas.
  if (camera instanceof THREE.OrthographicCamera && !orthoRef.current) {
    orthoRef.current = camera;
  }

  // Pre-allocated scratch vectors (zero allocations inside useFrame).
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const lookPoint = useMemo(() => new THREE.Vector3(), []);
  const prevPawnPos = useMemo(() => new THREE.Vector3(), []);
  const tracker = useRef({
    initialized: false,
    seat: -1,
    baseYaw: 0,
    targetYaw: 0,
    lastYawOffset: 0,
    lastPitch: DEFAULT_FP_LOOK.pitch,
    lastFov: DEFAULT_FP_LOOK.fov,
  });

  useEffect(() => {
    onInvalidateRef.current = invalidate;
    return () => {
      onInvalidateRef.current = null;
    };
  }, [invalidate, onInvalidateRef]);

  // Swap active R3F camera cleanly without unmounting WebGL or recompiling shaders.
  useEffect(() => {
    if (active) {
      fpCamera.aspect = Math.max(1, size.width) / Math.max(1, size.height);
      fpCamera.fov = lookRef.current.fov;
      fpCamera.updateProjectionMatrix();
      tracker.current.initialized = false;
      set({ camera: fpCamera });
      invalidate();
      return;
    }
    const ortho = orthoRef.current;
    if (ortho && camera !== ortho) {
      set({ camera: ortho });
      onRestoreOverview(ortho);
      invalidate();
    }
  }, [
    active,
    fpCamera,
    size.width,
    size.height,
    set,
    invalidate,
    camera,
    lookRef,
    onRestoreOverview,
  ]);

  // Keep perspective aspect ratio synced on viewport resize.
  useEffect(() => {
    if (!active) return;
    fpCamera.aspect = Math.max(1, size.width) / Math.max(1, size.height);
    fpCamera.updateProjectionMatrix();
    invalidate();
  }, [active, fpCamera, size.width, size.height, invalidate]);

  // Hide the viewed character's own mesh so it never clips the first-person lens.
  useEffect(() => {
    if (!active) return;
    const watched = pawns.current[seat];
    if (watched) watched.visible = false;
    invalidate();
    return () => {
      const player = state?.players.find((p) => p.seat === seat);
      const token = pawns.current[seat];
      if (token) token.visible = !(player?.bankrupt ?? false);
      invalidate();
    };
  }, [active, seat, pawns, state, invalidate]);

  const playerTile = state?.players.find((p) => p.seat === seat)?.position ?? 0;

  useFrame((_, delta) => {
    if (!active) return;

    const watched = pawns.current[seat];
    if (watched) {
      if (watched.visible) watched.visible = false;
      targetPos.copy(watched.position);
    } else {
      const [px, pz] = pawnSpot(seat, playerTile, boardSize, city);
      targetPos.set(px, (city ? CITY_ROAD_TOP : ROAD_TOP) + 0.004, pz);
    }

    const stateRef = tracker.current;
    const look = lookRef.current;
    const standingHeading = tileForwardHeading(playerTile, boardSize);

    if (!stateRef.initialized || stateRef.seat !== seat) {
      stateRef.initialized = true;
      stateRef.seat = seat;
      stateRef.baseYaw = standingHeading;
      stateRef.targetYaw = standingHeading;
      prevPawnPos.copy(targetPos);
      camPos.set(targetPos.x, targetPos.y + EYE_HEIGHT, targetPos.z);
    } else {
      // If the pawn is moving, smoothly steer baseYaw along its walking path.
      const moveX = targetPos.x - prevPawnPos.x;
      const moveZ = targetPos.z - prevPawnPos.z;
      const moveDistSq = moveX * moveX + moveZ * moveZ;
      if (moveDistSq > 0.00004) {
        stateRef.targetYaw = Math.atan2(moveX, moveZ);
      } else {
        stateRef.targetYaw = standingHeading;
      }
      prevPawnPos.copy(targetPos);

      const dt = Math.min(delta, 0.05);
      const posAlpha = reducedMotion ? 1 : 1 - Math.exp(-12 * dt);
      const yawAlpha = reducedMotion ? 1 : 1 - Math.exp(-8 * dt);

      camPos.x += (targetPos.x - camPos.x) * posAlpha;
      camPos.y += (targetPos.y + EYE_HEIGHT - camPos.y) * posAlpha;
      camPos.z += (targetPos.z - camPos.z) * posAlpha;
      stateRef.baseYaw +=
        shortestAngleDelta(stateRef.baseYaw, stateRef.targetYaw) * yawAlpha;
    }

    const totalYaw = stateRef.baseYaw + look.yaw;
    const pitch = look.pitch;
    const cosPitch = Math.cos(pitch);
    const dirX = Math.sin(totalYaw) * cosPitch;
    const dirY = Math.sin(pitch);
    const dirZ = Math.cos(totalYaw) * cosPitch;

    fpCamera.position.set(
      camPos.x + dirX * EYE_FORWARD,
      camPos.y,
      camPos.z + dirZ * EYE_FORWARD,
    );
    lookPoint.set(
      fpCamera.position.x + dirX * 4,
      fpCamera.position.y + dirY * 4,
      fpCamera.position.z + dirZ * 4,
    );
    fpCamera.lookAt(lookPoint);

    if (Math.abs(fpCamera.fov - look.fov) > 0.05) {
      fpCamera.fov = look.fov;
      fpCamera.updateProjectionMatrix();
    }

    // Keep frameloop="demand" rendering smoothly until damping settles.
    const posErr =
      Math.abs(targetPos.x - camPos.x) +
      Math.abs(targetPos.y + EYE_HEIGHT - camPos.y) +
      Math.abs(targetPos.z - camPos.z);
    const yawErr = Math.abs(
      shortestAngleDelta(stateRef.baseYaw, stateRef.targetYaw),
    );
    const lookChanged =
      Math.abs(stateRef.lastYawOffset - look.yaw) > 0.0005 ||
      Math.abs(stateRef.lastPitch - look.pitch) > 0.0005 ||
      Math.abs(stateRef.lastFov - look.fov) > 0.05;
    stateRef.lastYawOffset = look.yaw;
    stateRef.lastPitch = look.pitch;
    stateRef.lastFov = look.fov;

    if (posErr > 0.002 || yawErr > 0.002 || lookChanged) {
      invalidate();
    }
  });

  return null;
}
