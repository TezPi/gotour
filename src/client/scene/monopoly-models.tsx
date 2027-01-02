import { useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  type BoardRule,
  type BoardSize,
  type CountryMapId,
  chanceVariant,
  DEFAULT_BOARD_SIZE,
  getBoard,
  getCountryMap,
} from "../../shared/board/index.js";
import type { Seat } from "../../shared/engine/index.js";
import type { Appearance } from "../../shared/protocol/index.js";
import { useSeatAppearance } from "../characters/appearance-store.js";
import { skinOf } from "../characters/skins.js";
import { useLocale } from "../i18n.js";
import type { AtmosphereMode } from "../settings/atmosphere.js";
import { PLAYER_COLORS } from "../ui/board-display.js";
import {
  buildingBandZ,
  cornerScale,
  LAWN_TOP,
  LOT_TOP,
  lotWidth,
  screenTop,
  startBankPoint,
  tilePoint,
  tileRotation,
  type Vec3,
} from "./board-layout.js";
import { deckCardBackTexture } from "./board-textures.js";
import { buildCharacterGeometry, HIP, SHOULDER } from "./character-models.js";
import { type PawnPose, stepLeg } from "./choreography.js";
import { bake } from "./Landmarks.js";
import { type FigureMotion, Mascot } from "./Mascot.js";
import { releaseBatch, rigidBatch } from "./rigid-batch.js";
import { CENTERPIECE } from "./town-layout.js";

// ── Procedural PBR Environment Map ───────────────────────────────────────────

/**
 * Generates an instant studio/sky environment cube map via PMREMGenerator so
 * metallic Monopoly tokens, gold spires, brass rims and glass facades have true
 * specular reflections without external HDRI downloads.
 */
/**
 * The open sky of the city designs (`setup` in tools/art/cities/kit.py): warm at
 * the horizon, cool overhead, sunlit streets below. It carries all soft light.
 */
function citySky() {
  const dome = new THREE.SphereGeometry(20, 32, 32);
  const { position } = dome.attributes;
  const tint = new Float32Array(position.count * 3);
  const horizon = new THREE.Color("#f3e2cf").multiplyScalar(0.92);
  const zenith = new THREE.Color("#c4d9f2").multiplyScalar(0.92);
  const street = new THREE.Color(0.44, 0.4, 0.35);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i) / 20;
    if (height < -0.01) color.copy(street);
    else color.lerpColors(horizon, zenith, Math.min(1, height / 0.75));
    color.toArray(tint, i * 3);
  }
  dome.setAttribute("color", new THREE.BufferAttribute(tint, 3));
  return new THREE.Mesh(
    dome,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }),
  );
}

export const SceneEnvironment = memo(function SceneEnvironment({
  atmosphere,
  lowGraphics,
  city,
}: {
  atmosphere: AtmosphereMode;
  lowGraphics?: boolean;
  /** Light the scene as the city designs were rendered. */
  city?: boolean;
}) {
  const { gl, scene } = useThree();
  useEffect(() => {
    if (lowGraphics) {
      scene.environment = null;
      return;
    }
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();

    const palettes: Record<
      AtmosphereMode,
      { sky: string; horizon: string; ground: string; key: string; rim: string }
    > = {
      day: {
        sky: "#98dcff",
        horizon: "#fff6e5",
        ground: "#9bb885",
        key: "#fff8e8",
        rim: "#b4e3ff",
      },
      sunset: {
        sky: "#624a8c",
        horizon: "#ff9b63",
        ground: "#5c4240",
        key: "#ffbe76",
        rim: "#f28cb5",
      },
      night: {
        sky: "#0f1c3a",
        horizon: "#233c68",
        ground: "#152033",
        key: "#ffd588",
        rim: "#66b2ff",
      },
    };
    const p = palettes[atmosphere];
    const daylight = city && atmosphere === "day";
    if (daylight) envScene.add(citySky());
    else {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(20, 16, 12),
        new THREE.MeshBasicMaterial({ color: p.sky, side: THREE.BackSide }),
      );
      envScene.add(dome);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(18, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: p.ground }),
      );
      floor.position.y = -4;
      envScene.add(floor);

      const keyCard = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshBasicMaterial({ color: p.key, side: THREE.DoubleSide }),
      );
      keyCard.position.set(-10, 12, 8);
      keyCard.lookAt(0, 0, 0);
      envScene.add(keyCard);

      const rimCard = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 8),
        new THREE.MeshBasicMaterial({ color: p.rim, side: THREE.DoubleSide }),
      );
      rimCard.position.set(12, 6, -10);
      rimCard.lookAt(0, 0, 0);
      envScene.add(rimCard);

      const horizonRing = new THREE.Mesh(
        new THREE.CylinderGeometry(16, 16, 5, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: p.horizon,
          side: THREE.BackSide,
        }),
      );
      horizonRing.position.y = 0;
      envScene.add(horizonRing);
    }

    const target = pmrem.fromScene(envScene, 0.04);
    scene.environment = target.texture;
    if ("environmentIntensity" in scene) {
      (
        scene as THREE.Scene & { environmentIntensity: number }
      ).environmentIntensity = daylight
        ? 1
        : atmosphere === "sunset"
          ? 0.62
          : 0.48;
    }

    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      envScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material))
            for (const m of obj.material) m.dispose();
          else obj.material.dispose();
        }
      });
    };
  }, [gl, scene, atmosphere, lowGraphics, city]);

  return null;
});

// ── Monopoly Architectural 3D Buildings (Lots) ──────────────────────────────

function gablePrism() {
  const tri = new THREE.Shape();
  tri.moveTo(-0.5, 0);
  tri.lineTo(0.5, 0);
  tri.lineTo(0, 1);
  tri.closePath();
  return new THREE.ExtrudeGeometry(tri, {
    depth: 1,
    bevelEnabled: false,
    steps: 1,
  }).translate(0, 0, -0.5);
}

/**
 * Iconic Skyscraper Landmark (Level 5, prototype rule set):
 * Tapered marble-and-glass tower crowned with a gleaming golden observation spire.
 */
export function detailedLandmarkGeometry() {
  const box = (x: number, y: number, z: number) =>
    new THREE.BoxGeometry(x, y, z);
  const body = bake([
    {
      geometry: box(0.76, 0.05, 0.4),
      color: "#d2c7b6",
      position: [0, 0.025, 0],
    },
    {
      geometry: box(0.62, 0.16, 0.34),
      color: "#f9f1e2",
      position: [0, 0.13, 0],
    },
    {
      geometry: box(0.42, 0.38, 0.3),
      color: "#fffaf0",
      position: [0, 0.39, 0],
    },
    {
      geometry: box(0.28, 0.22, 0.24),
      color: "#f5ebd8",
      position: [0, 0.67, 0],
    },
    // Golden observation crown & spire
    {
      geometry: new THREE.CylinderGeometry(0.16, 0.18, 0.045, 16),
      color: "#f4c245",
      position: [0, 0.79, 0],
    },
    {
      geometry: new THREE.ConeGeometry(0.075, 0.22, 12),
      color: "#ffcf4a",
      position: [0, 0.92, 0],
    },
  ]);
  const trim = bake([
    {
      geometry: box(0.78, 0.02, 0.42),
      color: "#d0d0d0",
      position: [0, 0.01, 0],
    },
    {
      geometry: box(0.66, 0.03, 0.36),
      color: "#ffffff",
      position: [0, 0.215, 0],
    },
    {
      geometry: box(0.45, 0.032, 0.33),
      color: "#ffffff",
      position: [0, 0.585, 0],
    },
    {
      geometry: box(0.31, 0.03, 0.27),
      color: "#f4f4f4",
      position: [0, 0.77, 0],
    },
  ]);
  const glass = bake([
    {
      geometry: box(0.36, 0.32, 0.308),
      color: "#ffffff",
      position: [0, 0.39, 0],
    },
    {
      geometry: box(0.428, 0.32, 0.24),
      color: "#ffffff",
      position: [0, 0.39, 0],
    },
    {
      geometry: box(0.22, 0.16, 0.248),
      color: "#ffffff",
      position: [0, 0.67, 0],
    },
  ]);
  return { body, trim, glass };
}

/** The dressed character alone, shared by board pawns and the studio preview. */
export function CharacterFigure({
  appearance,
  ...motion
}: { appearance: Appearance } & FigureMotion) {
  const { model } = skinOf(appearance);
  return model ? (
    <Mascot model={model} {...motion} />
  ) : (
    <ClassicFigure appearance={appearance} pose={motion.pose} />
  );
}

function ClassicFigure({
  appearance,
  pose,
}: {
  appearance: Appearance;
  pose?: PawnPose;
}) {
  const articulated = !!pose;
  const character = useMemo(
    () => buildCharacterGeometry(appearance, articulated),
    [appearance, articulated],
  );
  useEffect(
    () => () => {
      if (character.limbs)
        for (const part of Object.values(character.limbs)) part?.dispose();
      character.body.dispose();
      character.metallic?.dispose();
      character.glow?.dispose();
    },
    [character],
  );
  const limbs = character.limbs;
  const armR = useRef<THREE.Group>(null);
  // The joints only carry transforms; one batch draws all four limbs.
  const rig = useMemo(() => {
    if (!limbs) return null;
    const batch = rigidBatch([limbs.legL, limbs.legR, limbs.armL, limbs.armR]);
    batch.castShadow = true;
    const joints = [HIP, HIP, SHOULDER, SHOULDER].map((height) => {
      const joint = new THREE.Object3D();
      joint.position.y = height;
      return joint;
    });
    return { batch, joints };
  }, [limbs]);
  useEffect(
    () => () => {
      if (rig) releaseBatch(rig.batch);
    },
    [rig],
  );
  useFrame(() => {
    if (!pose || !rig) return;
    const [legL, legR, armL, hand] = rig.joints;
    const stride = Math.sin(pose.phase) * pose.walk;
    const lift = Math.cos(pose.phase) * pose.walk;
    stepLeg(legL, HIP, 0, HIP - 0.07, stride, Math.max(0, lift));
    stepLeg(legR, HIP, 0, HIP - 0.07, -stride, Math.max(0, -lift));
    armL.rotation.x = 0.58 * stride;
    hand.rotation.x = -0.27 * stride;
    for (let index = 0; index < rig.joints.length; index++) {
      const joint = rig.joints[index];
      joint.updateMatrix();
      rig.batch.setMatrixAt(index, joint.matrix);
    }
    if (armR.current) armR.current.rotation.x = hand.rotation.x;
  });
  return (
    <>
      {limbs && rig && (
        <>
          <primitive object={rig.batch} dispose={null}>
            <meshStandardMaterial vertexColors roughness={0.52} />
          </primitive>
          {/* Whatever the right hand holds swings with it. */}
          <group ref={armR} position-y={SHOULDER}>
            {limbs.metal && (
              <mesh geometry={limbs.metal} castShadow>
                <meshStandardMaterial
                  vertexColors
                  roughness={0.2}
                  metalness={0.85}
                />
              </mesh>
            )}
            {limbs.glow && (
              <mesh geometry={limbs.glow}>
                <meshBasicMaterial vertexColors toneMapped={false} />
              </mesh>
            )}
          </group>
        </>
      )}
      {/* Glossy vinyl-toy finish: a clear coat over a soft base. */}
      <mesh geometry={character.body} castShadow receiveShadow>
        <meshPhysicalMaterial
          vertexColors
          roughness={0.5}
          metalness={0.02}
          clearcoat={0.65}
          clearcoatRoughness={0.28}
          sheen={0.25}
        />
      </mesh>
      {character.metallic && (
        <mesh geometry={character.metallic} castShadow>
          <meshStandardMaterial vertexColors roughness={0.2} metalness={0.85} />
        </mesh>
      )}
      {character.glow && (
        <mesh geometry={character.glow}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
      )}
    </>
  );
}

export const MonopolyToken = memo(function MonopolyToken({
  seat,
  active,
  groupRef,
  initialPosition,
  pose,
  animated = true,
}: {
  seat: Seat;
  active: boolean;
  groupRef: (group: THREE.Group | null) => void;
  initialPosition: [number, number, number];
  pose: PawnPose;
  animated?: boolean;
}) {
  const color = PLAYER_COLORS[seat] ?? PLAYER_COLORS[0];
  const appearance = useSeatAppearance(seat);
  const legendary = skinOf(appearance).rarity === "legendary";
  const modelRef = useRef<THREE.Group>(null);
  const figureRef = useRef<THREE.Group>(null);
  const standRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime + seat * 0.87 : 0;
    if (modelRef.current) {
      modelRef.current.rotation.y =
        Math.PI / 4 +
        pose.yaw +
        (1 - pose.walk) * Math.sin(t * 1.1) * (active ? 0.1 : 0.035);
    }
    if (figureRef.current && standRef.current) {
      const idle = 1 - pose.walk;
      const height = 1 + idle * Math.sin(t * 2.35) * (active ? 0.019 : 0.011);
      const width = 1 / Math.sqrt(height);
      const sway = Math.cos(pose.phase) * pose.walk;
      standRef.current.scale.set(
        1 - 0.46 * pose.walk,
        1 - 0.97 * pose.walk,
        1 - 0.46 * pose.walk,
      );
      standRef.current.visible = pose.walk < 0.98;
      figureRef.current.scale.set(width, height, width);
      figureRef.current.position.set(
        0.012 * sway,
        0.07 * (standRef.current.scale.y - height),
        0,
      );
      figureRef.current.rotation.set(
        0.06 * pose.walk,
        0,
        idle * Math.sin(t * 1.5) * 0.016 - 0.038 * sway,
      );
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 4.5) * 0.08;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  // Freeze initial mount position so subsequent React re-renders never
  // overwrite GSAP/director pawn coordinates mid-match.
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional mount-only initial position
  const startPos = useMemo(() => initialPosition, []);

  return (
    <group ref={groupRef} position={startPos}>
      {active && (
        <mesh
          ref={ringRef}
          position={[0, 0.032, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.19, 0.255, 28]} />
          <meshBasicMaterial color="#ffd859" toneMapped={false} />
        </mesh>
      )}
      <group ref={modelRef} rotation={[0, Math.PI / 4, 0]} scale={0.94}>
        <group ref={standRef}>
          {/* Chamfered enameled character stand plinth in the player's color */}
          <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.156, 0.178, 0.06, 24]} />
            <meshStandardMaterial
              color={color}
              roughness={0.28}
              metalness={0.18}
            />
          </mesh>
          {/* Brushed gold trim collar */}
          <mesh position={[0, 0.064, 0]}>
            <cylinderGeometry args={[0.142, 0.15, 0.012, 24]} />
            <meshStandardMaterial
              color="#f5cb5c"
              roughness={0.24}
              metalness={0.82}
            />
          </mesh>
        </group>
        {/* Sculpted 3D stylized character figurine */}
        <group ref={figureRef}>
          <CharacterFigure
            appearance={appearance}
            pose={pose}
            animated={animated}
            phase={seat * 0.87}
            board
          />
        </group>
        {legendary && (
          <mesh position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.15, 0.17, 32]} />
            <meshBasicMaterial color="#ffe27a" toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  );
});

// ── 3D Special Tile Props (Start Bank, Chance Fortune Wheels, Tax Vault) ────

function startBankGeometry() {
  const box = (x: number, y: number, z: number) =>
    new THREE.BoxGeometry(x, y, z);
  const body = bake([
    // Marble terrace steps
    {
      geometry: box(0.56, 0.026, 0.44),
      color: "#dcd3c2",
      position: [0, 0.013, 0],
    },
    {
      geometry: box(0.49, 0.024, 0.37),
      color: "#ebe3d5",
      position: [0, 0.038, 0],
    },
    // Main treasury marble hall
    {
      geometry: box(0.42, 0.2, 0.28),
      color: "#fffaf0",
      position: [0, 0.15, -0.02],
    },
    // Grand dark timber entrance doors
    {
      geometry: box(0.11, 0.135, 0.02),
      color: "#4d3524",
      position: [0, 0.118, 0.12],
    },
    // 4 fluted marble columns across front portico
    ...[-0.17, -0.075, 0.075, 0.17].map((x) => ({
      geometry: new THREE.CylinderGeometry(0.019, 0.022, 0.195, 10),
      color: "#fffcf5",
      position: [x, 0.148, 0.14] as Vec3,
    })),
    // Entablature frieze
    {
      geometry: box(0.48, 0.034, 0.35),
      color: "#e8decb",
      position: [0, 0.26, 0],
    },
    // Emerald Monopoly classical pediment roof
    {
      geometry: gablePrism(),
      color: "#227a48",
      position: [0, 0.277, 0],
      scale: [0.5, 0.13, 0.37],
    },
    // Gold pediment ridge trim
    {
      geometry: box(0.035, 0.022, 0.38),
      color: "#ffcf4a",
      position: [0, 0.408, 0],
    },
  ]);
  return body;
}

function taxVaultGeometry() {
  const box = (x: number, y: number, z: number) =>
    new THREE.BoxGeometry(x, y, z);
  const body = bake([
    // Stone plinth
    {
      geometry: box(0.52, 0.035, 0.38),
      color: "#cfc9c0",
      position: [0, 0.0175, 0],
    },
    // Armored brushed-steel vault body
    {
      geometry: box(0.36, 0.29, 0.28),
      color: "#687887",
      position: [-0.04, 0.18, 0],
    },
    // Recessed door border
    {
      geometry: box(0.28, 0.22, 0.02),
      color: "#4b5966",
      position: [-0.04, 0.18, 0.14],
    },
    // Golden vault wheel
    {
      geometry: new THREE.TorusGeometry(0.068, 0.014, 8, 18),
      color: "#ffcf4a",
      position: [-0.04, 0.18, 0.158],
    },
    {
      geometry: box(0.13, 0.016, 0.016),
      color: "#ffcf4a",
      position: [-0.04, 0.18, 0.158],
    },
    {
      geometry: box(0.016, 0.13, 0.016),
      color: "#ffcf4a",
      position: [-0.04, 0.18, 0.158],
    },
    // Stacked gleaming gold coins next to vault
    ...[0, 1, 2, 3].map((i) => ({
      geometry: new THREE.CylinderGeometry(0.052, 0.052, 0.024, 14),
      color: "#ffd24d",
      position: [0.19, 0.045 + i * 0.025, 0.04] as Vec3,
    })),
    ...[0, 1].map((i) => ({
      geometry: new THREE.CylinderGeometry(0.046, 0.046, 0.024, 14),
      color: "#f2ba32",
      position: [0.21, 0.045 + i * 0.025, -0.07] as Vec3,
    })),
  ]);
  return body;
}

function questionMarkGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, 0.21, 0),
    new THREE.Vector3(-0.04, 0.285, 0),
    new THREE.Vector3(0.055, 0.285, 0),
    new THREE.Vector3(0.08, 0.215, 0),
    new THREE.Vector3(0.01, 0.15, 0),
    new THREE.Vector3(0, 0.095, 0),
  ]);
  return bake([
    {
      geometry: new THREE.TubeGeometry(curve, 18, 0.032, 10, false),
      color: "#ffcf4a",
    },
    {
      geometry: new THREE.SphereGeometry(0.036, 10, 8),
      color: "#ffcf4a",
      position: [0, 0.02, 0],
    },
  ]);
}

function fortunePedestalGeometry() {
  const colors = [
    "#ef5b74",
    "#f6b93b",
    "#5bbf74",
    "#41a9d8",
    "#9a6bd0",
    "#f5874a",
  ];
  return bake([
    {
      geometry: new THREE.CylinderGeometry(0.22, 0.25, 0.045, 20),
      color: "#fffaf0",
      position: [0, 0.0225, 0],
    },
    ...colors.map((c, idx) => ({
      geometry: new THREE.CylinderGeometry(
        0.19,
        0.19,
        0.026,
        6,
        1,
        false,
        (idx * Math.PI) / 3,
        Math.PI / 3,
      ),
      color: c,
      position: [0, 0.055, 0] as Vec3,
    })),
    {
      geometry: new THREE.CylinderGeometry(0.06, 0.06, 0.032, 12),
      color: "#fffaf0",
      position: [0, 0.058, 0],
    },
  ]);
}

/** 3D Royal-Blue & Gold Treasure Chest (Rương Khí Vận) overflowing with gold coins. */
function fortuneChestGeometry() {
  return bake([
    // Royal-blue octagonal pedestal base with gold trim
    {
      geometry: new THREE.CylinderGeometry(0.22, 0.25, 0.045, 8),
      color: "#1b4d78",
      position: [0, 0.0225, 0],
    },
    {
      geometry: new THREE.CylinderGeometry(0.2, 0.21, 0.016, 8),
      color: "#f2c85b",
      position: [0, 0.052, 0],
    },
    // Mahogany & royal-blue treasure chest body
    {
      geometry: new THREE.BoxGeometry(0.26, 0.13, 0.18),
      color: "#7c4722",
      position: [0, 0.125, 0],
    },
    // Gold vertical corner bands & lock plate
    ...[-0.105, 0.105].map((x) => ({
      geometry: new THREE.BoxGeometry(0.028, 0.138, 0.19),
      color: "#f3c752",
      position: [x, 0.125, 0] as Vec3,
    })),
    {
      geometry: new THREE.BoxGeometry(0.046, 0.054, 0.022),
      color: "#ffd966",
      position: [0, 0.155, 0.092],
    },
    // Slightly ajar arched chest lid tilted back so the treasure gleams inside
    {
      geometry: new THREE.CylinderGeometry(
        0.088,
        0.088,
        0.26,
        12,
        1,
        false,
        0,
        Math.PI,
      ),
      color: "#9a5a2c",
      position: [0, 0.205, -0.055],
      rotation: [-0.42, 0, Math.PI / 2],
    },
    // Gleaming pile of gold coins & sapphire gem inside the open coffer
    ...[
      [-0.06, 0.195, 0.01],
      [0.0, 0.202, 0.02],
      [0.06, 0.195, 0.01],
      [-0.03, 0.198, -0.02],
      [0.04, 0.204, -0.015],
    ].map(([x, y, z]) => ({
      geometry: new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12),
      color: "#ffd84d",
      position: [x, y, z] as Vec3,
    })),
    {
      geometry: new THREE.OctahedronGeometry(0.036, 0),
      color: "#38c6ff",
      position: [0, 0.228, 0.015],
    },
  ]);
}

/** Floating golden-sapphire fortune star hovering above the Khí Vận chest. */
function fortuneStarGeometry() {
  return bake([
    {
      geometry: new THREE.OctahedronGeometry(0.058, 0),
      color: "#ffd954",
      scale: [0.85, 1.35, 0.45],
    },
    {
      geometry: new THREE.OctahedronGeometry(0.058, 0),
      color: "#ffe88a",
      rotation: [0, 0, Math.PI / 2],
      scale: [0.85, 1.35, 0.45],
    },
    {
      geometry: new THREE.OctahedronGeometry(0.036, 0),
      color: "#36b6f0",
      scale: [0.9, 0.9, 0.9],
    },
  ]);
}

/**
 * Replaces previously flat 2D prints on Start, Cơ Hội, Khí Vận, and Tax squares
 * with lively 3D miniatures (Start Marble Bank, Floating 3D Cơ Hội "?" & Wheel,
 * 3D Khí Vận Treasure Chest & Star, and Armored 3D Tax Treasury Vault).
 */
export const SpecialTileProps = memo(function SpecialTileProps({
  boardRule,
  boardSize = DEFAULT_BOARD_SIZE,
  animated = true,
}: {
  boardRule: BoardRule;
  boardSize?: BoardSize;
  animated?: boolean;
}) {
  const board = useMemo(
    () => getBoard({ boardRule, boardSize }),
    [boardRule, boardSize],
  );
  const propScale = Math.min(1, lotWidth(boardSize));
  const bankGeom = useMemo(startBankGeometry, []);
  const vaultGeom = useMemo(taxVaultGeometry, []);
  const qMarkGeom = useMemo(questionMarkGeometry, []);
  const pedestalGeom = useMemo(fortunePedestalGeometry, []);
  const chestGeom = useMemo(fortuneChestGeometry, []);
  const starGeom = useMemo(fortuneStarGeometry, []);
  const coinRef = useRef<THREE.Mesh>(null);
  const qRefs = useRef<(THREE.Group | null)[]>([]);

  useEffect(
    () => () => {
      bankGeom.dispose();
      vaultGeom.dispose();
      qMarkGeom.dispose();
      pedestalGeom.dispose();
      chestGeom.dispose();
      starGeom.dispose();
    },
    [bankGeom, vaultGeom, qMarkGeom, pedestalGeom, chestGeom, starGeom],
  );

  const chanceTiles = useMemo(
    () => board.filter((tile) => tile.kind === "chance"),
    [board],
  );
  const taxTile = useMemo(
    () => board.find((tile) => tile.kind === "tax"),
    [board],
  );
  const [bankX, bankZ] = startBankPoint(boardSize);
  const corner = cornerScale(boardSize);

  useFrame(({ clock }) => {
    if (!animated) return;
    const t = clock.elapsedTime;
    if (coinRef.current) {
      coinRef.current.rotation.y = t * 1.4;
      coinRef.current.position.y = 0.44 + Math.sin(t * 2.2) * 0.015;
    }
    qRefs.current.forEach((group, idx) => {
      if (!group) return;
      const base = group.userData.baseY ?? 0.14;
      group.rotation.y = t * 1.15 + idx * 1.2;
      group.position.y = base + Math.sin(t * 2.4 + idx) * 0.032;
    });
  });

  // Start bank stands on the outer-right section of Start, clear of pawns & arrow.
  const bankPos: [number, number, number] = [
    bankX + 0.04 * corner,
    LOT_TOP,
    bankZ - 0.02 * corner,
  ];

  return (
    <group>
      {/* 3D Classical Marble Bank on Start */}
      <group
        position={bankPos}
        rotation={[0, Math.PI / 4, 0]}
        scale={0.84 * corner}
      >
        <mesh geometry={bankGeom} castShadow receiveShadow>
          <meshStandardMaterial
            vertexColors
            roughness={0.55}
            metalness={0.12}
          />
        </mesh>
        {/* Spinning 3D Gold Coin Emblem above bank pediment */}
        <mesh
          ref={coinRef}
          position={[0, 0.44, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.075, 0.075, 0.022, 18]} />
          <meshStandardMaterial
            color="#ffd449"
            roughness={0.22}
            metalness={0.85}
          />
        </mesh>
      </group>

      {/* 3D Miniatures on Cơ Hội ("?") and Khí Vận (Treasure Chest) tiles */}
      {chanceTiles.map((tile, idx) => {
        const isFortune = chanceVariant(tile) === "fortune";
        const [x, z] = tilePoint(
          tile.index,
          0,
          buildingBandZ(tile.index, boardSize) +
            screenTop(tile.index, boardSize) * 0.02,
          boardSize,
        );
        return (
          <group
            key={tile.index}
            position={[x, LOT_TOP, z]}
            rotation={[0, tileRotation(tile.index, boardSize), 0]}
            scale={propScale}
          >
            {isFortune ? (
              <>
                <mesh geometry={chestGeom} castShadow receiveShadow>
                  <meshStandardMaterial
                    vertexColors
                    roughness={0.38}
                    metalness={0.35}
                  />
                </mesh>
                <group
                  ref={(node) => {
                    if (node) node.userData.baseY = 0.34;
                    qRefs.current[idx] = node;
                  }}
                  position={[0, 0.34, 0]}
                >
                  <mesh geometry={starGeom} castShadow>
                    <meshStandardMaterial
                      vertexColors
                      roughness={0.2}
                      metalness={0.85}
                      emissive="#3aa8f2"
                      emissiveIntensity={0.28}
                    />
                  </mesh>
                </group>
              </>
            ) : (
              <>
                <mesh geometry={pedestalGeom} castShadow receiveShadow>
                  <meshStandardMaterial
                    vertexColors
                    roughness={0.45}
                    metalness={0.15}
                  />
                </mesh>
                <group
                  ref={(node) => {
                    if (node) node.userData.baseY = 0.14;
                    qRefs.current[idx] = node;
                  }}
                  position={[0, 0.14, 0]}
                >
                  <mesh geometry={qMarkGeom} castShadow>
                    <meshStandardMaterial
                      vertexColors
                      roughness={0.22}
                      metalness={0.82}
                      emissive="#f5a623"
                      emissiveIntensity={0.22}
                    />
                  </mesh>
                </group>
              </>
            )}
          </group>
        );
      })}

      {/* 3D Armored Treasury Vault on Tax tile */}
      {taxTile &&
        (() => {
          const [x, z] = tilePoint(
            taxTile.index,
            0,
            buildingBandZ(taxTile.index, boardSize) +
              screenTop(taxTile.index, boardSize) * 0.02,
            boardSize,
          );
          return (
            <group
              position={[x, LOT_TOP, z]}
              rotation={[
                0,
                tileRotation(taxTile.index, boardSize) + Math.PI,
                0,
              ]}
              scale={propScale}
            >
              <mesh geometry={vaultGeom} castShadow receiveShadow>
                <meshStandardMaterial
                  vertexColors
                  roughness={0.32}
                  metalness={0.72}
                />
              </mesh>
            </group>
          );
        })()}
    </group>
  );
});

function cardDeckTrayGeometry(accentColor: string) {
  return bake([
    // Walnut recessed tray holder
    {
      geometry: new THREE.BoxGeometry(0.62, 0.022, 0.44),
      color: "#5b3922",
      position: [0, 0.011, 0],
    },
    // Coloured velvet bed inside the tray
    {
      geometry: new THREE.BoxGeometry(0.57, 0.01, 0.39),
      color: accentColor,
      position: [0, 0.022, 0],
    },
    // Four brass corner brackets
    ...[-0.285, 0.285].flatMap((x) =>
      [-0.195, 0.195].map((z) => ({
        geometry: new THREE.BoxGeometry(0.055, 0.032, 0.055),
        color: "#e6be58",
        position: [x, 0.016, z] as Vec3,
      })),
    ),
    // Layered physical card stack (slightly organic offsets for tactile realism)
    ...[
      { y: 0.044, rx: 0, ry: 0.015, c: "#f4ead2" },
      { y: 0.068, rx: 0, ry: -0.018, c: "#efe1c0" },
      { y: 0.092, rx: 0, ry: 0.01, c: "#f7efdc" },
      { y: 0.114, rx: 0, ry: -0.008, c: "#ece0c4" },
    ].map((layer) => ({
      geometry: new THREE.BoxGeometry(0.535, 0.024, 0.355),
      color: layer.c,
      position: [0, layer.y, 0] as Vec3,
      rotation: [layer.rx, layer.ry, 0] as Vec3,
    })),
  ]);
}

/**
 * Two physical 3D card stacks inside the center plaza:
 * - Left bay [0.06, 0.86]: KHÍ VẬN (royal blue & gold stack)
 * - Right bay [0.86, 0.06]: CƠ HỘI (terracotta orange & gold stack)
 */
export const CenterCardDecks = memo(function CenterCardDecks({
  animated = true,
}: {
  animated?: boolean;
}) {
  const { locale } = useLocale();
  const fortuneTray = useMemo(() => cardDeckTrayGeometry("#1c4d73"), []);
  const chanceTray = useMemo(() => cardDeckTrayGeometry("#b8431e"), []);
  const fortuneTopTex = useMemo(
    () => deckCardBackTexture("fortune", locale),
    [locale],
  );
  const chanceTopTex = useMemo(
    () => deckCardBackTexture("chance", locale),
    [locale],
  );
  const fortuneTopRef = useRef<THREE.Mesh>(null);
  const chanceTopRef = useRef<THREE.Mesh>(null);

  useEffect(
    () => () => {
      fortuneTray.dispose();
      chanceTray.dispose();
    },
    [fortuneTray, chanceTray],
  );
  useEffect(
    () => () => {
      fortuneTopTex.dispose();
      chanceTopTex.dispose();
    },
    [fortuneTopTex, chanceTopTex],
  );

  useFrame(({ clock }) => {
    if (!animated) return;
    const t = clock.elapsedTime;
    if (fortuneTopRef.current) {
      fortuneTopRef.current.position.y = 0.132 + Math.sin(t * 1.5) * 0.003;
    }
    if (chanceTopRef.current) {
      chanceTopRef.current.position.y =
        0.132 + Math.sin(t * 1.5 + Math.PI) * 0.003;
    }
  });

  return (
    <group name="center-card-decks">
      {/* Left Bay: KHÍ VẬN (Community Chest / Fortune) */}
      <group position={[0.06, LAWN_TOP, 0.86]} rotation={[0, Math.PI / 4, 0]}>
        <mesh geometry={fortuneTray} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.55} metalness={0.2} />
        </mesh>
        <mesh
          ref={fortuneTopRef}
          position={[0, 0.132, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
        >
          <planeGeometry args={[0.53, 0.35]} />
          <meshStandardMaterial
            map={fortuneTopTex}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
      </group>

      {/* Right Bay: CƠ HỘI (Chance) */}
      <group position={[0.86, LAWN_TOP, 0.06]} rotation={[0, Math.PI / 4, 0]}>
        <mesh geometry={chanceTray} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.55} metalness={0.2} />
        </mesh>
        <mesh
          ref={chanceTopRef}
          position={[0, 0.132, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
        >
          <planeGeometry args={[0.53, 0.35]} />
          <meshStandardMaterial
            map={chanceTopTex}
            roughness={0.42}
            metalness={0.08}
          />
        </mesh>
      </group>
    </group>
  );
});

// ── 3D Country Centerpiece Monuments (Mounted on North Plaza Crest) ─────────

function buildCountryMonument(countryMap: CountryMapId): {
  solid: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
} {
  const box = (x: number, y: number, z: number) =>
    new THREE.BoxGeometry(x, y, z);
  const cyl = (rt: number, rb: number, h: number, s = 16) =>
    new THREE.CylinderGeometry(rt, rb, h, s);

  const ring = (radius: number, y: number, color: string, tube = 0.009) => ({
    geometry: new THREE.TorusGeometry(radius, tube, 6, 40).rotateX(Math.PI / 2),
    position: [0, y, 0] as Vec3,
    color,
  });
  const gold = "#f1bd55";
  const terrace = () => [
    {
      geometry: cyl(0.48, CENTERPIECE.radius, 0.026, 40),
      color: "#476060",
      position: [0, 0.013, 0] as Vec3,
    },
    ring(0.48, 0.027, gold),
    ...Array.from({ length: 16 }, (_, i) => ({
      geometry: cyl(0.014, 0.018, 0.024, 8),
      color: "#fff2cf",
      position: [
        0.469 * Math.cos((i * Math.PI) / 8),
        0.036,
        0.469 * Math.sin((i * Math.PI) / 8),
      ] as Vec3,
    })),
  ];
  switch (countryMap) {
    case "saigon": {
      // Saigon District 1 Special Event: Golden Lotus Plaza + Bitexco Event Spire
      const solid = bake([
        ...terrace(),
        // Warm granite & crimson-gold Saigon ceremonial plinth
        {
          geometry: cyl(0.44, 0.47, 0.04, 24),
          color: "#f4ebd6",
          position: [0, 0.02, 0],
        },
        {
          geometry: cyl(0.36, 0.39, 0.035, 24),
          color: "#c9382b",
          position: [0, 0.052, 0],
        },
        // 8 sculpted golden lotus petals framing the central spire
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return {
            geometry: new THREE.ConeGeometry(0.11, 0.24, 5),
            color: i % 2 === 0 ? "#f7c948" : "#e88b35",
            position: [Math.cos(a) * 0.22, 0.14, Math.sin(a) * 0.22] as Vec3,
            rotation: [Math.sin(a) * 0.48, -a, -Math.cos(a) * 0.48] as Vec3,
          };
        }),
        // Sleek miniature Saigon skytower rising from the golden lotus core
        {
          geometry: cyl(0.11, 0.16, 0.42, 12),
          color: "#4da2d6",
          position: [0, 0.28, 0],
          scale: [0.88, 1, 1.12],
        },
        {
          geometry: cyl(0.075, 0.11, 0.34, 12),
          color: "#72c4eb",
          position: [0.02, 0.65, 0],
          scale: [0.88, 1, 1.12],
        },
        // Signature miniature cantilevered golden helipad!
        {
          geometry: cyl(0.11, 0.1, 0.025, 16),
          color: "#fff4d2",
          position: [-0.17, 0.56, 0],
        },
        // Crown spire
        {
          geometry: new THREE.ConeGeometry(0.08, 0.24, 10),
          color: "#f5c542",
          position: [0.025, 0.94, 0],
        },
      ]);
      const glow = bake([
        {
          geometry: cyl(0.08, 0.08, 0.016, 16),
          color: "#ffe169",
          position: [-0.17, 0.578, 0],
        },
        {
          geometry: new THREE.SphereGeometry(0.042, 10, 8),
          color: "#ffe875",
          position: [0.025, 1.08, 0],
        },
        ring(0.37, 0.072, "#ffdb6b", 0.012),
      ]);
      return { solid, glow };
    }
    case "vn": {
      // Việt Nam: Tháp Rùa Hồ Gươm (Turtle Tower on emerald lotus lake) + Lanterns
      const solid = bake([
        ...terrace(),
        // Stone lake rim & emerald water disc
        {
          geometry: cyl(0.46, 0.48, 0.036, 28),
          color: "#dfd3bc",
          position: [0, 0.018, 0],
        },
        {
          geometry: cyl(0.41, 0.41, 0.028, 28),
          color: "#2da8a4",
          position: [0, 0.025, 0],
        },
        // Mossy grass islet
        {
          geometry: cyl(0.27, 0.31, 0.085, 16),
          color: "#5ba84c",
          position: [0, 0.068, 0],
        },
        // Layered cornices and raised ridge ends frame the three storeys.
        ...[
          [0.28, 0.35, 0.27],
          [0.46, 0.28, 0.21],
          [0.603, 0.18, 0.17],
        ].flatMap(([y, w, d]) => [
          {
            geometry: box(w, 0.023, d),
            color: "#863820",
            position: [0, y, 0] as Vec3,
          },
          {
            geometry: box(w + 0.006, 0.009, d + 0.006),
            color: gold,
            position: [0, y + 0.012, 0] as Vec3,
          },
          ...[-1, 1].flatMap((side) =>
            [-1, 1].map((front) => ({
              geometry: box(0.06, 0.015, 0.019),
              color: "#b34928",
              position: [(side * w) / 2, y + 0.023, (front * d) / 2] as Vec3,
              rotation: [0, 0, side * 0.6] as Vec3,
            })),
          ),
        ]),
        ...[-0.075, 0, 0.075].map((x) => ({
          geometry: cyl(0.021, 0.021, 0.23, 16).rotateX(Math.PI / 2),
          color: "#4d3826",
          position: [x, 0.222, 0] as Vec3,
        })),
        {
          geometry: box(0.038, 0.067, 0.113),
          color: "#613e28",
          position: [0, 0.55, 0],
        },
        ...[-0.36, 0.36].map((x) => ({
          geometry: cyl(0.008, 0.011, 0.163, 8),
          color: "#692e23",
          position: [x, 0.092, 0.3] as Vec3,
        })),
        // Tier 1 yellow-ochre heritage base
        {
          geometry: box(0.28, 0.18, 0.22),
          color: "#e6c373",
          position: [0, 0.195, 0],
        },
        // Dark arched windows/doorways on tier 1
        ...[-0.075, 0, 0.075].map((x) => ({
          geometry: box(0.042, 0.095, 0.228),
          color: "#4d3826",
          position: [x, 0.175, 0] as Vec3,
        })),
        // Tier 1 terracotta flared roof
        {
          geometry: new THREE.ConeGeometry(0.23, 0.06, 4).rotateY(Math.PI / 4),
          color: "#9a4a33",
          position: [0, 0.31, 0],
          scale: [1.1, 1, 0.9],
        },
        // Tier 2 ochre story
        {
          geometry: box(0.21, 0.15, 0.17),
          color: "#eccb7d",
          position: [0, 0.39, 0],
        },
        ...[-0.052, 0.052].map((x) => ({
          geometry: box(0.036, 0.08, 0.178),
          color: "#4d3826",
          position: [x, 0.38, 0] as Vec3,
        })),
        // Tier 2 roof
        {
          geometry: new THREE.ConeGeometry(0.18, 0.055, 4).rotateY(Math.PI / 4),
          color: "#9a4a33",
          position: [0, 0.49, 0],
          scale: [1.1, 1, 0.9],
        },
        // Tier 3 top belfry & golden finial
        {
          geometry: box(0.13, 0.11, 0.11),
          color: "#f2d68a",
          position: [0, 0.555, 0],
        },
        {
          geometry: new THREE.ConeGeometry(0.12, 0.085, 4).rotateY(Math.PI / 4),
          color: "#8c3c28",
          position: [0, 0.645, 0],
        },
        {
          geometry: cyl(0.012, 0.016, 0.11, 8),
          color: "#ffcf4a",
          position: [0, 0.725, 0],
        },
        // Floating 3D pink lotus pads & flowers on Hoan Kiem lake
        ...[
          [0.32, 0.14],
          [-0.31, 0.18],
          [0.24, -0.26],
          [-0.28, -0.22],
        ].flatMap(([x, z]) => [
          {
            geometry: cyl(0.055, 0.055, 0.01, 10),
            color: "#3d8e46",
            position: [x, 0.044, z] as Vec3,
          },
          {
            geometry: new THREE.ConeGeometry(0.032, 0.034, 6),
            color: "#ff8fb3",
            position: [x, 0.062, z] as Vec3,
          },
        ]),
        // Arched footbridge with a pair of red rails and gold-capped posts.
        ...Array.from({ length: 11 }, (_, i) => {
          const x = (i - 5) * 0.032,
            y = 0.058 + 0.048 * (1 - (x / 0.16) ** 2);
          return [
            {
              geometry: box(0.034, 0.014, 0.068),
              color: "#bd3929",
              position: [x, y, 0.344] as Vec3,
            },
            ...[0.314, 0.374].flatMap((z) => [
              {
                geometry: box(0.035, 0.011, 0.01),
                color: "#ef4a21",
                position: [x, y + 0.041, z] as Vec3,
                rotation: [0, 0, -x * 3] as Vec3,
              },
              ...(i % 2 === 0
                ? [
                    {
                      geometry: cyl(0.006, 0.008, 0.053, 6),
                      color: gold,
                      position: [x, y + 0.025, z] as Vec3,
                    },
                  ]
                : []),
            ]),
          ];
        }).flat(),
      ]);
      const glow = bake([
        // Golden star pinnacle & festive Hoi An glowing lanterns on corners
        {
          geometry: new THREE.OctahedronGeometry(0.042, 0),
          color: "#ffe14d",
          position: [0, 0.79, 0],
        },
        ...[-0.36, 0.36].map((x) => ({
          geometry: new THREE.SphereGeometry(0.042, 10, 8),
          color: "#ff5a3c",
          position: [x, 0.18, 0.3] as Vec3,
        })),
      ]);
      return { solid, glow };
    }

    case "us": {
      // Mỹ: Statue of Liberty on Star-Fort Granite Pedestal
      const solid = bake([
        ...terrace(),
        // Star fort granite base
        {
          geometry: cyl(0.36, 0.4, 0.07, 10),
          color: "#c9c2b6",
          position: [0, 0.035, 0],
        },
        {
          geometry: box(0.32, 0.18, 0.32),
          color: "#dcd5c9",
          position: [0, 0.155, 0],
        },
        {
          geometry: box(0.26, 0.16, 0.26),
          color: "#e6e0d4",
          position: [0, 0.32, 0],
        },
        ring(0.364, 0.071, gold),
        ...[0.102, 0.253, 0.387].map((y) => ({
          geometry: box(y < 0.3 ? 0.36 : 0.3, 0.023, y < 0.3 ? 0.36 : 0.3),
          color: "#aa9174",
          position: [0, y, 0] as Vec3,
        })),
        ...[-0.096, -0.032, 0.032, 0.096].map((x) => ({
          geometry: box(0.034, 0.052, 0.016),
          color: "#665846",
          position: [x, 0.32, 0.133] as Vec3,
        })),
        ...[-0.08, -0.04, 0, 0.04, 0.08].map((x) => ({
          geometry: cyl(0.009, 0.022, 0.254, 8),
          color: "#469d8b",
          position: [x, 0.516, 0.082] as Vec3,
          rotation: [0, 0, 0.16] as Vec3,
        })),
        // Oxidized copper patina robed body
        {
          geometry: cyl(0.085, 0.125, 0.34, 14),
          color: "#6ec4ad",
          position: [0, 0.56, 0],
        },
        // Head & spiked Liberty crown
        {
          geometry: new THREE.SphereGeometry(0.062, 12, 10),
          color: "#7ad1ba",
          position: [0, 0.78, 0],
        },
        ...[-1.17, -0.78, -0.39, 0, 0.39, 0.78, 1.17].map((ang) => ({
          geometry: new THREE.ConeGeometry(0.012, 0.075, 5),
          color: "#8ce0c9",
          position: [
            Math.sin(ang) * 0.075,
            0.835,
            Math.cos(ang) * 0.025,
          ] as Vec3,
          rotation: [0, 0, -ang * 0.9] as Vec3,
        })),
        // Tablet arm & raised torch arm
        {
          geometry: box(0.085, 0.11, 0.03),
          color: "#5bb09a",
          position: [-0.095, 0.65, 0.05],
          rotation: [0, 0, 0.18],
        },
        {
          geometry: cyl(0.024, 0.028, 0.24, 10),
          color: "#6ec4ad",
          position: [0.095, 0.84, 0.02],
          rotation: [0, 0, -0.22],
        },
        {
          geometry: cyl(0.042, 0.024, 0.06, 10),
          color: "#54a690",
          position: [0.125, 0.96, 0.02],
        },
      ]);
      const glow = bake([
        // Blazing golden flame torch!
        {
          geometry: new THREE.ConeGeometry(0.042, 0.11, 10),
          color: "#ffd84d",
          position: [0.128, 1.03, 0.02],
        },
        {
          geometry: new THREE.SphereGeometry(0.036, 10, 8),
          color: "#ffae36",
          position: [0.128, 0.99, 0.02],
        },
      ]);
      return { solid, glow };
    }

    case "jp": {
      // Nhật Bản: Mount Fuji + Vermilion Torii Gate + Sakura Blossom Tree
      const solid = bake([
        ...terrace(),
        // Zen garden gravel circular terrace
        {
          geometry: cyl(0.45, 0.48, 0.038, 28),
          color: "#ebe4d5",
          position: [0, 0.019, 0],
        },
        // Sculpted Mount Fuji cone (deep indigo-slate base + snow cap)
        {
          geometry: cyl(0.11, 0.37, 0.44, 18),
          color: "#546b8c",
          position: [0, 0.24, -0.05],
        },
        {
          geometry: cyl(0.055, 0.145, 0.18, 18),
          color: "#ffffff",
          position: [0, 0.52, -0.05],
        },
        ...[-1, 1].flatMap((side) => [
          {
            geometry: box(0.09, 0.024, 0.056),
            color: "#232d38",
            position: [side * 0.244, 0.411, 0.22] as Vec3,
            rotation: [0, 0, side * 0.3] as Vec3,
          },
          {
            geometry: cyl(0.032, 0.034, 0.063, 10),
            color: "#343645",
            position: [side * 0.14, 0.069, 0.22] as Vec3,
          },
          {
            geometry: box(0.06, 0.012, 0.06),
            color: "#555863",
            position: [side * 0.24, 0.133, 0.3] as Vec3,
          },
          {
            geometry: cyl(0.022, 0.029, 0.047, 8),
            color: "#808391",
            position: [side * 0.24, 0.058, 0.3] as Vec3,
          },
        ]),
        {
          geometry: box(0.047, 0.069, 0.02),
          color: gold,
          position: [0, 0.349, 0.248],
        },
        ...[
          [-0.31, 0.284, 0.147],
          [-0.208, 0.32, 0.108],
          [0.316, 0.19, 0.161],
          [0.292, 0.236, 0.112],
        ].map(([x, y, z], i) => ({
          geometry: new THREE.SphereGeometry(0.071, 10, 6),
          color: i % 2 ? "#ffc9e0" : "#ff8fac",
          position: [x, y, z] as Vec3,
        })),
        {
          geometry: cyl(0.014, 0.023, 0.168, 8),
          color: "#754537",
          position: [0.305, 0.113, 0.141],
        },
        // Vermilion Torii Gate standing proudly in front of Fuji
        ...[-0.14, 0.14].map((x) => ({
          geometry: cyl(0.022, 0.026, 0.34, 10),
          color: "#db3526",
          position: [x, 0.2, 0.22] as Vec3,
        })),
        // Lower nuki beam & upper kasagi lintel
        {
          geometry: box(0.36, 0.028, 0.032),
          color: "#db3526",
          position: [0, 0.305, 0.22],
        },
        {
          geometry: box(0.44, 0.034, 0.048),
          color: "#db3526",
          position: [0, 0.375, 0.22],
        },
        {
          geometry: box(0.46, 0.018, 0.054),
          color: "#262b30",
          position: [0, 0.398, 0.22],
        },
        // Sakura tree trunk + multi-puff pink cherry blossom canopy
        {
          geometry: cyl(0.016, 0.024, 0.18, 8),
          color: "#694632",
          position: [-0.28, 0.12, 0.05],
        },
        {
          geometry: new THREE.SphereGeometry(0.11, 10, 8),
          color: "#f8a8c0",
          position: [-0.28, 0.25, 0.05],
        },
        {
          geometry: new THREE.SphereGeometry(0.085, 10, 8),
          color: "#ffd1df",
          position: [-0.21, 0.22, 0.09],
        },
      ]);
      const glow = bake([
        // Traditional glowing stone lanterns flanking the Torii
        ...[-0.24, 0.24].map((x) => ({
          geometry: box(0.042, 0.055, 0.042),
          color: "#ffe494",
          position: [x, 0.1, 0.3] as Vec3,
        })),
      ]);
      return { solid, glow };
    }

    case "kr": {
      // Hàn Quốc: N Seoul Tower + Hanok Pavilion on Namsan Terrace
      const solid = bake([
        ...terrace(),
        // Stone hillside terrace
        {
          geometry: cyl(0.44, 0.48, 0.05, 24),
          color: "#d5d1c6",
          position: [0, 0.025, 0],
        },
        {
          geometry: cyl(0.34, 0.38, 0.09, 20),
          color: "#69ad56",
          position: [0, 0.085, -0.02],
        },
        // N Seoul Tower base & tall slender shaft
        {
          geometry: box(0.22, 0.1, 0.22),
          color: "#e8edf0",
          position: [0.06, 0.17, -0.04],
        },
        {
          geometry: cyl(0.044, 0.056, 0.56, 16),
          color: "#f6f8fa",
          position: [0.06, 0.48, -0.04],
        },
        // Observation deck pod
        {
          geometry: cyl(0.13, 0.095, 0.095, 18),
          color: "#dfe8f0",
          position: [0.06, 0.74, -0.04],
        },
        {
          geometry: cyl(0.12, 0.135, 0.055, 18),
          color: "#f6f8fa",
          position: [0.06, 0.81, -0.04],
        },
        {
          geometry: cyl(0.13, 0.135, 0.035, 22),
          color: "#17688c",
          position: [0.06, 0.791, -0.04],
        },
        ...[0.86, 0.935, 1.011].map((y) => ({
          geometry: cyl(0.025, 0.029, 0.032, 10),
          color: "#faf5e6",
          position: [0.06, y, -0.04] as Vec3,
        })),
        ...[-0.226, -0.16, -0.094].map((x) => ({
          geometry: box(0.022, 0.08, 0.015),
          color: "#973a2e",
          position: [x, 0.173, 0.232] as Vec3,
        })),
        {
          geometry: box(0.25, 0.022, 0.24),
          color: "#245e60",
          position: [-0.16, 0.21, 0.15],
        },
        // Red & white antenna spire
        {
          geometry: cyl(0.012, 0.028, 0.26, 10),
          color: "#d93b44",
          position: [0.06, 0.96, -0.04],
        },
        // Traditional Hanok Pavilion beside tower
        {
          geometry: box(0.18, 0.09, 0.16),
          color: "#f5ebd8",
          position: [-0.16, 0.17, 0.15],
        },
        {
          geometry: new THREE.ConeGeometry(0.165, 0.075, 4).rotateY(
            Math.PI / 4,
          ),
          color: "#3f576e",
          position: [-0.16, 0.245, 0.15],
        },
      ]);
      const glow = bake([
        // Iconic glowing neon ring around N Seoul Tower observation pod
        {
          geometry: new THREE.TorusGeometry(0.128, 0.016, 8, 24).rotateX(
            Math.PI / 2,
          ),
          color: "#57d4ff",
          position: [0.06, 0.755, -0.04],
        },
        {
          geometry: new THREE.SphereGeometry(0.028, 10, 8),
          color: "#ff5c7a",
          position: [0.06, 1.09, -0.04],
        },
      ]);
      return { solid, glow };
    }

    case "cn": {
      // Trung Quốc: Temple of Heaven (Thiên Đàn) - Triple Blue-Roof Imperial Rotunda
      const solid = bake([
        ...terrace(),
        // 3-tier circular white marble altar terrace
        {
          geometry: cyl(0.44, 0.47, 0.045, 28),
          color: "#f5f1e8",
          position: [0, 0.0225, 0],
        },
        {
          geometry: cyl(0.36, 0.39, 0.045, 28),
          color: "#faf7f0",
          position: [0, 0.068, 0],
        },
        {
          geometry: cyl(0.29, 0.31, 0.045, 28),
          color: "#ffffff",
          position: [0, 0.112, 0],
        },
        // Imperial vermilion-red circular drum & golden columns
        {
          geometry: cyl(0.22, 0.22, 0.16, 22),
          color: "#c92922",
          position: [0, 0.21, 0],
        },
        ...[
          [0.295, 0.283],
          [0.23, 0.46],
          [0.168, 0.602],
        ].map(([r, y]) => ring(r, y, gold)),
        ...Array.from({ length: 16 }, (_, i) => {
          const angle = (Math.PI * i) / 8;
          return {
            geometry: cyl(0.011, 0.014, 0.155, 8),
            color: gold,
            position: [
              0.22 * Math.cos(angle),
              0.21,
              0.22 * Math.sin(angle),
            ] as Vec3,
          };
        }),
        ...[-0.36, 0.36].map((x) => ({
          geometry: cyl(0.009, 0.013, 0.131, 8),
          color: "#88492e",
          position: [x, 0.075, 0.28] as Vec3,
        })),
        // Tier 1 Royal Cobalt Blue Eaves
        {
          geometry: cyl(0.19, 0.295, 0.095, 24),
          color: "#1e5aa8",
          position: [0, 0.33, 0],
        },
        // Tier 2 drum & blue eaves
        {
          geometry: cyl(0.165, 0.165, 0.095, 20),
          color: "#d4332a",
          position: [0, 0.42, 0],
        },
        {
          geometry: cyl(0.13, 0.23, 0.09, 24),
          color: "#1e5aa8",
          position: [0, 0.505, 0],
        },
        // Tier 3 top conical blue roof
        {
          geometry: cyl(0.11, 0.11, 0.07, 18),
          color: "#d4332a",
          position: [0, 0.575, 0],
        },
        {
          geometry: new THREE.ConeGeometry(0.168, 0.15, 24),
          color: "#1a529c",
          position: [0, 0.675, 0],
        },
      ]);
      const glow = bake([
        // Gleaming imperial gold finial orb
        {
          geometry: new THREE.SphereGeometry(0.042, 12, 10),
          color: "#ffd84d",
          position: [0, 0.775, 0],
        },
        // Glowing red silk lanterns around the marble plaza
        ...[-0.36, 0.36].map((x) => ({
          geometry: new THREE.SphereGeometry(0.045, 10, 8),
          color: "#ff442b",
          position: [x, 0.14, 0.28] as Vec3,
        })),
      ]);
      return { solid, glow };
    }

    case "fr": {
      // Pháp: Arc de Triomphe + Louvre Glass Pyramid + Lavender Planters
      const solid = bake([
        ...terrace(),
        {
          geometry: cyl(0.45, 0.48, 0.045, 24),
          color: "#ebe3d3",
          position: [0, 0.022, 0],
        },
        // Triumphal stone piers & grand vault
        ...[-0.17, 0.17].map((x) => ({
          geometry: box(0.14, 0.42, 0.2),
          color: "#e6dbc5",
          position: [x, 0.25, -0.06] as Vec3,
        })),
        {
          geometry: box(0.48, 0.15, 0.22),
          color: "#efe5d2",
          position: [0, 0.52, -0.06],
        },
        {
          geometry: box(0.52, 0.04, 0.25),
          color: "#d4c4a8",
          position: [0, 0.61, -0.06],
        },
        // Arch inner vault ceiling
        {
          geometry: new THREE.TorusGeometry(0.11, 0.03, 8, 16, Math.PI),
          color: "#cfc0a3",
          position: [0, 0.34, -0.06],
        },
        // Louvre Glass Pyramid standing in the front courtyard
        {
          geometry: new THREE.ConeGeometry(0.18, 0.22, 4).rotateY(Math.PI / 4),
          color: "#8fd2f2",
          position: [0, 0.15, 0.2],
        },
        // Provence lavender shrubs flanking the courtyard
        ...[-0.27, 0.27].map((x) => ({
          geometry: new THREE.SphereGeometry(0.072, 8, 6),
          color: "#8d6bd1",
          position: [x, 0.1, 0.16] as Vec3,
          scale: [1.1, 0.72, 1.1] as Vec3,
        })),
      ]);
      const glow = bake([
        // Eternal flame & pyramid golden reflections
        {
          geometry: new THREE.SphereGeometry(0.03, 8, 6),
          color: "#ffcf5c",
          position: [0, 0.08, -0.06],
        },
        {
          geometry: new THREE.ConeGeometry(0.06, 0.08, 4).rotateY(Math.PI / 4),
          color: "#ffe99e",
          position: [0, 0.22, 0.2],
        },
      ]);
      return { solid, glow };
    }

    case "it": {
      // Ý: Roman Colosseum Amphitheatre + Cypress Pines
      const solid = bake([
        ...terrace(),
        {
          geometry: cyl(0.45, 0.48, 0.045, 24),
          color: "#e6d8be",
          position: [0, 0.022, 0],
        },
        // Outer travertine amphitheatre tiers (open stepped silhouette)
        {
          geometry: cyl(0.32, 0.34, 0.16, 20),
          color: "#dec8a0",
          position: [0, 0.12, 0],
        },
        {
          geometry: cyl(0.31, 0.32, 0.15, 20),
          color: "#e8d5b0",
          position: [0, 0.27, 0],
        },
        // Raised northern iconic attic wall
        {
          geometry: new THREE.CylinderGeometry(
            0.305,
            0.31,
            0.16,
            18,
            1,
            false,
            Math.PI * 0.7,
            Math.PI * 1.1,
          ),
          color: "#d4ba8f",
          position: [0, 0.42, 0],
        },
        // Inner arena sand floor
        {
          geometry: cyl(0.24, 0.24, 0.06, 18),
          color: "#c99b62",
          position: [0, 0.16, 0],
        },
        // Dark arched colonnade accents around the perimeter
        ...Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return {
            geometry: box(0.045, 0.11, 0.03),
            color: "#634c38",
            position: [Math.cos(a) * 0.325, 0.24, Math.sin(a) * 0.325] as Vec3,
            rotation: [0, -a + Math.PI / 2, 0] as Vec3,
          };
        }),
        // Tall slender Italian cypress trees flanking the piazza
        ...[-0.36, 0.36].map((x) => ({
          geometry: new THREE.ConeGeometry(0.055, 0.34, 7),
          color: "#366e3a",
          position: [x, 0.21, 0.18] as Vec3,
        })),
      ]);
      const glow = bake([
        {
          geometry: new THREE.TorusGeometry(0.27, 0.015, 6, 20).rotateX(
            Math.PI / 2,
          ),
          color: "#ffd070",
          position: [0, 0.34, 0],
        },
      ]);
      return { solid, glow };
    }

    case "gb": {
      // Anh Quốc: Big Ben (Elizabeth Tower) & Gothic Palace Roof
      const solid = bake([
        ...terrace(),
        {
          geometry: cyl(0.45, 0.48, 0.045, 24),
          color: "#d8d4c8",
          position: [0, 0.022, 0],
        },
        // Westminster Palace riverside wing
        {
          geometry: box(0.56, 0.16, 0.22),
          color: "#d6c29a",
          position: [-0.04, 0.12, 0.04],
        },
        // Big Ben main sandstone shaft
        {
          geometry: box(0.2, 0.56, 0.2),
          color: "#dec89c",
          position: [0.1, 0.33, -0.02],
        },
        // Belfry gallery & steep Gothic slate spire
        {
          geometry: box(0.24, 0.14, 0.24),
          color: "#e8d5ac",
          position: [0.1, 0.66, -0.02],
        },
        {
          geometry: new THREE.ConeGeometry(0.175, 0.28, 4).rotateY(Math.PI / 4),
          color: "#354454",
          position: [0.1, 0.87, -0.02],
        },
        // Classic bright red double-decker / phone-box miniature accent
        {
          geometry: box(0.065, 0.12, 0.065),
          color: "#cf232b",
          position: [-0.26, 0.1, 0.22],
        },
      ]);
      const glow = bake([
        // Illuminated 4-sided Big Ben clock dials + golden spire tip
        ...(
          [
            [0.1, 0.66, 0.105, 0],
            [0.1, 0.66, -0.145, 0],
            [0.225, 0.66, -0.02, Math.PI / 2],
            [-0.025, 0.66, -0.02, Math.PI / 2],
          ] as const
        ).map(([x, y, z, ry]) => ({
          geometry: box(0.13, 0.11, 0.015),
          color: "#fff2b3",
          position: [x, y, z] as Vec3,
          rotation: [0, ry, 0] as Vec3,
        })),
        {
          geometry: new THREE.SphereGeometry(0.03, 8, 6),
          color: "#ffd95e",
          position: [0.1, 1.02, -0.02],
        },
      ]);
      return { solid, glow };
    }

    case "eg": {
      // Ai Cập: Great Pyramids of Giza + Golden Capstone + Sphinx + Palm
      const solid = bake([
        ...terrace(),
        // Sculpted golden desert terrace
        {
          geometry: cyl(0.45, 0.48, 0.05, 24),
          color: "#e6c47a",
          position: [0, 0.025, 0],
        },
        // Great Pyramid of Khufu
        {
          geometry: new THREE.ConeGeometry(0.34, 0.48, 4).rotateY(Math.PI / 4),
          color: "#dfb262",
          position: [-0.08, 0.29, -0.08],
        },
        // Second Pyramid of Khafre
        {
          geometry: new THREE.ConeGeometry(0.22, 0.32, 4).rotateY(Math.PI / 4),
          color: "#cfa052",
          position: [0.2, 0.21, 0.05],
        },
        // Sculpted Sphinx resting in front
        {
          geometry: box(0.11, 0.08, 0.22),
          color: "#d4a454",
          position: [-0.08, 0.09, 0.22],
        },
        {
          geometry: new THREE.SphereGeometry(0.055, 8, 7),
          color: "#e2b562",
          position: [-0.08, 0.16, 0.28],
        },
        // Oasis palm tree beside the temple court
        {
          geometry: cyl(0.016, 0.026, 0.24, 7),
          color: "#805532",
          position: [-0.31, 0.16, 0.12],
        },
        ...[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return {
            geometry: box(0.14, 0.022, 0.045),
            color: "#4a9944",
            position: [
              -0.31 + Math.cos(a) * 0.07,
              0.28,
              0.12 + Math.sin(a) * 0.07,
            ] as Vec3,
            rotation: [0, -a, -0.35] as Vec3,
          };
        }),
      ]);
      const glow = bake([
        // Gleaming golden pyramidion capstones & temple braziers
        {
          geometry: new THREE.ConeGeometry(0.07, 0.1, 4).rotateY(Math.PI / 4),
          color: "#ffe066",
          position: [-0.08, 0.5, -0.08],
        },
        {
          geometry: new THREE.ConeGeometry(0.048, 0.07, 4).rotateY(Math.PI / 4),
          color: "#ffe066",
          position: [0.2, 0.35, 0.05],
        },
        {
          geometry: new THREE.SphereGeometry(0.032, 8, 6),
          color: "#ff9b38",
          position: [0.1, 0.12, 0.28],
        },
      ]);
      return { solid, glow };
    }

    default: {
      // World Tour: Iconic Miniature Eiffel Tower & Grand Fountain Plaza
      const solid = bake([
        ...terrace(),
        // Octagonal marble podium
        {
          geometry: cyl(0.4, 0.44, 0.05, 8),
          color: "#ece4d3",
          position: [0, 0.025, 0],
        },
        // 4 tapered iron lattice legs converging upward
        ...[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          return {
            geometry: cyl(0.024, 0.052, 0.46, 6),
            color: "#877666",
            position: [Math.cos(a) * 0.145, 0.26, Math.sin(a) * 0.145] as Vec3,
            rotation: [-Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38] as Vec3,
          };
        }),
        ...[0, 1, 2, 3].flatMap((side) => {
          const a = (side * Math.PI) / 2;
          return [
            {
              geometry: new THREE.TorusGeometry(
                0.13,
                0.016,
                6,
                18,
                Math.PI,
              ).rotateY(a),
              color: "#826443",
              position: [
                0.125 * Math.sin(a),
                0.065,
                0.125 * Math.cos(a),
              ] as Vec3,
            },
            ...[-1, 1].map((sign) => ({
              geometry: box(0.017, 0.287, 0.018)
                .rotateZ(sign * 0.637)
                .rotateY(a),
              color: "#755941",
              position: [
                Math.sin(a) * 0.072,
                0.45,
                Math.cos(a) * 0.072,
              ] as Vec3,
            })),
          ];
        }),
        ring(0.38, 0.051, gold),
        // 1st observation deck
        {
          geometry: box(0.28, 0.036, 0.28),
          color: "#9e8c7a",
          position: [0, 0.34, 0],
        },
        // 2nd observation deck
        {
          geometry: box(0.17, 0.032, 0.17),
          color: "#a89684",
          position: [0, 0.56, 0],
        },
        // Upper tapered spire
        {
          geometry: cyl(0.022, 0.072, 0.42, 8),
          color: "#8c7a69",
          position: [0, 0.77, 0],
        },
        {
          geometry: cyl(0.05, 0.046, 0.042, 12),
          color: "#b5a28e",
          position: [0, 0.96, 0],
        },
        {
          geometry: cyl(0.008, 0.014, 0.14, 8),
          color: "#d6c5a3",
          position: [0, 1.04, 0],
        },
      ]);
      const glow = bake([
        // Warm champagne Eiffel summit beacon & deck lights
        {
          geometry: new THREE.SphereGeometry(0.034, 10, 8),
          color: "#ffe066",
          position: [0, 1.12, 0],
        },
        {
          geometry: box(0.295, 0.012, 0.295),
          color: "#ffd870",
          position: [0, 0.34, 0],
        },
        {
          geometry: box(0.185, 0.012, 0.185),
          color: "#ffd870",
          position: [0, 0.56, 0],
        },
      ]);
      return { solid, glow };
    }
  }
}

/** The north side of the dice plaza, facing the camera. */
export const CountryCenterpiece = memo(function CountryCenterpiece({
  countryMap,
  atmosphere,
  animated = true,
}: {
  countryMap: CountryMapId;
  atmosphere: AtmosphereMode;
  animated?: boolean;
}) {
  const { solid, glow } = useMemo(
    () => buildCountryMonument(countryMap),
    [countryMap],
  );
  const particlesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const mapTheme = getCountryMap(countryMap);

  useEffect(
    () => () => {
      solid.dispose();
      glow.dispose();
    },
    [solid, glow],
  );

  // Subtle ambient drifting petals (Japan/France), golden sparkles (VN/CN/EG), or fireflies.
  const particleColor =
    countryMap === "jp"
      ? "#ffb7cf"
      : countryMap === "fr"
        ? "#c7a8ff"
        : countryMap === "vn" ||
            countryMap === "saigon" ||
            countryMap === "cn" ||
            countryMap === "eg"
          ? "#ffd859"
          : countryMap === "kr" || countryMap === "gb"
            ? "#8cdfff"
            : "#fff4b8";

  useFrame(({ clock }) => {
    const mesh = particlesRef.current;
    if (!mesh) return;
    const t = animated ? clock.elapsedTime : 0;
    for (let i = 0; i < 16; i++) {
      const phase = (t * 0.16 + i / 16) % 1;
      const angle = i * 1.9 + t * 0.45;
      const radius = 0.2 + (i % 5) * 0.09;
      const y =
        countryMap === "jp" ? 1.05 * (1 - phase) + 0.08 : 0.15 + phase * 0.95;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.rotation.set(t + i, angle, i);
      const fade = Math.sin(phase * Math.PI);
      dummy.scale.setScalar(0.022 * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  const nightBoost =
    atmosphere === "night" ? 1.55 : atmosphere === "sunset" ? 1.15 : 0.65;

  return (
    <group
      position={[CENTERPIECE.offset, LAWN_TOP, CENTERPIECE.offset]}
      rotation={[0, Math.PI / 4, 0]}
      scale={[CENTERPIECE.width, CENTERPIECE.height, CENTERPIECE.depth]}
      name={`country-centerpiece-${mapTheme.id}`}
    >
      <mesh geometry={solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.58} metalness={0.18} />
      </mesh>
      <mesh geometry={glow}>
        <meshStandardMaterial
          vertexColors
          emissive="#ffcf6e"
          emissiveIntensity={nightBoost}
          roughness={0.25}
          metalness={0.4}
          toneMapped={false}
        />
      </mesh>
      <instancedMesh
        ref={particlesRef}
        args={[undefined, undefined, 16]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={particleColor} toneMapped={false} />
      </instancedMesh>
    </group>
  );
});
