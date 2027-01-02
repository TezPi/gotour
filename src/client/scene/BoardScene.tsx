import {
  Canvas,
  type ThreeEvent,
  useFrame,
  useThree,
} from "@react-three/fiber";
import gsap from "gsap";
import {
  type MutableRefObject,
  memo,
  type RefObject,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  type BoardRule,
  type BoardSize,
  boardSizeOf,
  type CityMapId,
  type CountryMapId,
  DECISION_TIMING,
  DEFAULT_BOARD_SIZE,
  DEFAULT_COUNTRY_MAP,
  ECONOMY,
  getBoard,
  getCountryMap,
  isCityMapId,
  MAX_BOARD_SIZE,
} from "../../shared/board/index.js";
import type {
  GameConfig,
  GameEvent,
  KeepCard,
  PublicState,
  Seat,
} from "../../shared/engine/index.js";
import {
  boardRule,
  economyRule,
  getProperty,
  legalActions,
  powerCutActive,
  propertyRefund,
  propertyRent,
} from "../../shared/engine/index.js";
import { clampBoardZoom } from "../board-view.js";
import type { AnimationContext } from "../director/director.js";
import { director, useReducedMotion } from "../director/director.js";
import { translate, useLocale } from "../i18n.js";
import { type AtmosphereMode, useAtmosphere } from "../settings/atmosphere.js";
import {
  money,
  PLAYER_COLORS,
  tileColor,
  tileName,
  tilePrice,
} from "../ui/board-display.js";
import "./BoardScene.css";
import { useAmbientMotion } from "./ambient.js";
import {
  BOARD_DRAG_THRESHOLD,
  type BoardOrientation,
  type BoardPan,
  boardScreenHit,
  boardViewRotation,
  DEFAULT_BOARD_ORIENTATION,
  frameBoard,
  initializeBoardCamera,
  isPortraitPhone,
  restingOrientation,
} from "./board-framing.js";
import {
  BOARD_BOTTOM,
  BOARD_HALF,
  BOARD_TOP,
  buildingBand,
  buildingBandZ,
  CAMERA_OFFSET,
  CITY_ROAD_TOP,
  cornerScale,
  faceRotation,
  innerHalf,
  isCorner,
  LAWN_TOP,
  LOT_GAP,
  LOT_TOP,
  LOT_WIDTH,
  lawnHalf,
  lotDepth,
  lotWidth,
  passingSpot,
  pawnSpot,
  ROAD_TOP,
  reserveAnchor,
  screenTop,
  sideFrame,
  startBankPoint,
  tileCenter,
  tilePoint,
  tileRotation,
  tileSize,
  townScale,
  type Vec3,
  visibleFaces,
} from "./board-layout.js";
import {
  boardAmount,
  cornerTexture,
  FESTIVAL_COLORS,
  gainTexture,
  heldCardTexture,
  lawnTexture,
  lotTexture,
  noteTexture,
  roadTexture,
  scoreTexture,
  shieldTexture,
  tilePrintSize,
  woodRimTexture,
} from "./board-textures.js";
import { CityBoard } from "./CityModel.js";
import { Coast } from "./Coast.js";
import { restPose, steerJet, walkRoute } from "./choreography.js";
import { cityCornerTexture, cityLotTexture } from "./city-textures.js";
import { ContactShade, SHADOW_DEPTH } from "./contact-shade.js";
import { Downtown, type DowntownHandle } from "./Downtown.js";
import {
  type CameraMode,
  clampFirstPersonLook,
  DEFAULT_FP_LOOK,
  type FirstPersonLook,
  FirstPersonRig,
  FirstPersonSkyDome,
} from "./FirstPersonRig.js";
import { FestivalParty } from "./festival-party.js";
import { HousePlates } from "./house-plates.js";
import { useHouseRows, windowLight } from "./house-rows.js";
import { IslandSurround } from "./IslandSurround.js";
import {
  bake,
  CityLabels,
  fitCorner,
  goldMatcap,
  Landmarks,
  STADIUM_ANCHOR,
  trophyGeometry,
} from "./Landmarks.js";
import { citySkyOf, useBuildings, useCity, useScenery } from "./miniatures.js";
import {
  CenterCardDecks,
  detailedLandmarkGeometry,
  MonopolyToken,
  SceneEnvironment,
  SpecialTileProps,
} from "./monopoly-models.js";
import { useRenderBudget } from "./render-budget.js";
import { SkyBackdrop } from "./SkyBackdrop.js";
import { useShadowPacing } from "./shadow-pacing.js";
import "./soft-shadow.js";
import { STANDS_STILL } from "./still-picture.js";
import { useTileAtlas } from "./tile-atlas.js";
import { cityPlastic, SHADOW_TINT } from "./toy-shading.js";
import { useBoardView } from "./use-board-view.js";
import { warmUpScene } from "./warm-up.js";

/**
 * The engine budgets animations in real time, so a slow frame counts for its
 * own length, up to half a second. GSAP's default counts it as 33 ms: below two
 * frames a second the board ran minutes late and the player's turn timed out.
 */
gsap.ticker.lagSmoothing(500, 500);
const DEFAULT_BOARD_ROTATION = new THREE.Quaternion();
type BoardHitTest = (x: number, y: number) => boolean;
type BoardProps = {
  state: PublicState | null;
  /** Frozen room rules for a lobby preview before the first game snapshot. */
  config?: GameConfig;
  selected: number | null;
  onSelect: (tile: number) => void;
  /** Legal spaces while the player answers a decision by clicking the board. */
  targets?: readonly number[] | null;
  picked?: number | null;
  pickKey?: string;
  pickSeat?: Seat;
  preview?: boolean;
  zoom?: number;
  onZoom?: (zoom: number) => void;
  viewResetKey?: number;
  interactiveZoom?: boolean;
  viewLocked?: boolean;
  rotation?: THREE.Quaternion;
  strip?: number;
  onBoardHitTest?: (test: BoardHitTest) => void;
  onWebGlAvailableChange?: (available: boolean) => void;
  pan?: BoardPan;
  lowGraphics?: boolean;
  /** Where the roll button sits on screen, in canvas pixels. */
  onRollAnchor?: (point: { x: number; y: number }) => void;
  saleSeat?: Seat;
  saleBlocked?: boolean;
  cameraMode?: CameraMode;
  firstPersonSeat?: Seat;
};
type SceneContentProps = BoardProps & {
  fpLookRef?: MutableRefObject<FirstPersonLook>;
  fpInvalidateRef?: MutableRefObject<(() => void) | null>;
};

function saleTargets(state: PublicState | null, seat?: Seat): number[] {
  if (seat === undefined || state?.pending?.kind !== "sell") return [];
  return legalActions(state, seat).flatMap((action) =>
    action.type === "Sell" ? [action.tile] : [],
  );
}

/** Null is inspection mode; even an empty array keeps a decision in choice mode. */
function choiceTargets(
  state: PublicState | null,
  targets: BoardProps["targets"],
  saleSeat: BoardProps["saleSeat"],
  preview: boolean,
): readonly number[] | null {
  if (preview) return null;
  if (targets != null) return targets;
  if (saleSeat !== undefined && state?.pending?.kind === "sell")
    return saleTargets(state, saleSeat);
  return null;
}

// THESIS: a vibrant 3D Monopoly tabletop diorama framed in beveled mahogany and brass.
// OWN-WORLD: collectible tokens, crafted houses & Art-Deco hotels, living country plazas.
// STORY: roll, travel left from Start, buy, build, collect; the server owns every rule.
// FORM: large corners (3D Bank on Start, tropical island, grand stadium, jet port), 32 spaces.

// MonopolyToken plinth rests flush at local y = 0.
const PAWN_LIFT = 0.004;
const DIE_SIZE = 0.6;
const DIE_SCALE = 1.25;
const DIE_REST_Y = LAWN_TOP + (DIE_SIZE * DIE_SCALE) / 2;
const DIE_REST: readonly [number, number, number][] = [
  [-0.56, DIE_REST_Y, 0.56],
  [0.56, DIE_REST_Y, -0.56],
];
// A modelled city keeps its great sight in the middle, so there smaller dice land
// on the front avenue, and only stay for the turn they belong to.
const CITY_DIE_SCALE = 0.8;
const CITY_DIE_Y = CITY_ROAD_TOP + (DIE_SIZE * CITY_DIE_SCALE) / 2;
const CITY_DIE_REST: readonly [number, number, number][] = [
  [1.02, CITY_DIE_Y, 1.66],
  [1.66, CITY_DIE_Y, 1.02],
];
// The roll button lies on the lawn between the resting dice and Start.
const ROLL_SPOT: readonly [number, number, number] = [1.05, LAWN_TOP, 1.05];
const DICE_DEFAULT_COLOR = "#d9473a";
// The dice take the roller's color across all 8 seats, crisp against ivory pips.
const DICE_COLORS = [
  "#e0533b",
  "#3a87e2",
  "#9564d3",
  "#2f9b5f",
  "#e67d1e",
  "#0f9ea8",
  "#db4484",
  "#689e22",
] as const;
// Bank money leaves and lands just above the 3D bank on Start.
function bankPosition(boardSize: BoardSize): [number, number, number] {
  const [x, z] = startBankPoint(boardSize);
  return [x, LOT_TOP + 0.34 * cornerScale(boardSize), z];
}

/** Buildings stand this much larger than their models on a classic lot. */
const BUILDING_GROWTH = 1.15;
/** Deepest footprint among the house, hotel and villa models. */
const BUILDING_DEPTH = 0.4;

function pawnPosition(
  seat: Seat,
  tile: number,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
  city = false,
): [number, number, number] {
  const [x, z] = pawnSpot(seat, tile, boardSize, city);
  const ground = city
    ? CITY_ROAD_TOP
    : isCorner(tile, boardSize)
      ? LOT_TOP
      : ROAD_TOP;
  return [x, ground + PAWN_LIFT, z];
}

/** Where a walking pawn touches down on a tile it passes without stopping. */
function passingPosition(
  seat: Seat,
  tile: number,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
  city = false,
): [number, number, number] {
  const [x, z] = passingSpot(seat, tile, boardSize, city);
  return [x, (city ? CITY_ROAD_TOP : ROAD_TOP) + PAWN_LIFT, z];
}

function walkingPath(
  seat: Seat,
  from: number,
  to: number,
  size: BoardSize,
  steps = 0,
  city = false,
) {
  const forward = (to - from + size) % size;
  const distance = steps || (forward > size / 2 ? forward - size : forward);
  const path: Vec3[] = [];
  let startIndex = -1;
  for (let i = 1; i <= Math.abs(distance); i++) {
    const tile = (from + i * Math.sign(distance) + size) % size;
    if (tile === 0 && startIndex === -1) startIndex = i - 1;
    path.push(
      i === Math.abs(distance)
        ? pawnPosition(seat, to, size, city)
        : passingPosition(seat, tile, size, city),
    );
  }
  return { path, startIndex };
}

/** The city file brings its own body; this adds what the printed track needs. */
function CityBase({
  onRendered,
  boardSize,
}: {
  onRendered: () => void;
  boardSize: BoardSize;
}) {
  const track = useMemo(
    () => outlineGeometry(BOARD_HALF * 2, BOARD_HALF * 2, lotDepth(boardSize)),
    [boardSize],
  );
  useEffect(() => () => track.dispose(), [track]);
  return (
    <mesh
      geometry={track}
      rotation={[-Math.PI / 2, 0, 0]}
      // Any closer to the prints, and depth rounding cuts shadows short.
      position={[0, LOT_TOP + 0.0035, 0]}
      userData={STANDS_STILL}
      receiveShadow
      onAfterRender={onRendered}
    >
      <shadowMaterial color="#2b2a33" opacity={0.42} />
    </mesh>
  );
}

const BoardBase = memo(function BoardBase({
  onRendered,
  boardRule,
  boardSize,
  countryMap,
}: {
  onRendered: () => void;
  boardRule: BoardRule;
  boardSize: BoardSize;
  countryMap: CountryMapId;
}) {
  const theme = getCountryMap(countryMap);
  const lawn = useMemo(
    () => lawnTexture(boardRule, countryMap, boardSize),
    [boardRule, countryMap, boardSize],
  );
  const road = useMemo(() => roadTexture(boardSize), [boardSize]);
  const wood = useMemo(
    () => woodRimTexture(theme.boardRimLight),
    [theme.boardRimLight],
  );
  useEffect(() => () => lawn.dispose(), [lawn]);
  useEffect(() => () => road.dispose(), [road]);
  useEffect(() => () => wood.dispose(), [wood]);
  // Deluxe Monopoly tabletop: beveled mahogany outer plinth, gold trim, ivory mat.
  const shadowTrack = useMemo(
    () => outlineGeometry(BOARD_HALF * 2, BOARD_HALF * 2, lotDepth(boardSize)),
    [boardSize],
  );
  useEffect(() => () => shadowTrack.dispose(), [shadowTrack]);
  const lower = BOARD_HALF * 2 + 0.44;
  const trim = BOARD_HALF * 2 + 0.16;
  const upper = BOARD_HALF * 2 + 0.08;
  const seam = 0.09;
  const plinth = useMemo(
    () => new RoundedBoxGeometry(lower, seam - BOARD_BOTTOM, lower, 4, 0.09),
    [lower],
  );
  useEffect(() => () => plinth.dispose(), [plinth]);
  const cornerOffset = BOARD_HALF + 0.11;
  const plates = useMemo(
    () =>
      bake(
        [-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => ({
            geometry: new THREE.BoxGeometry(0.26, 0.05, 0.26),
            color: "#e6be56",
            position: [
              sx * cornerOffset,
              seam + 0.018,
              sz * cornerOffset,
            ] as Vec3,
          })),
        ),
      ),
    [cornerOffset],
  );
  const stone = useMemo(() => {
    const inner = innerHalf(boardSize);
    const curb = (x: number, z: number, width: number, depth: number) => ({
      geometry: new THREE.BoxGeometry(width, LOT_TOP - ROAD_TOP + 0.008, depth),
      color: "#efe0c2",
      position: [x, (ROAD_TOP + LOT_TOP) / 2, z] as Vec3,
    });
    return bake([
      {
        geometry: new THREE.BoxGeometry(upper, BOARD_TOP - seam, upper),
        color: "#fbf1dd",
        position: [0, (seam + BOARD_TOP) / 2, 0],
      },
      curb(0, inner + 0.04, inner * 2 + 0.16, 0.08),
      curb(0, -(inner + 0.04), inner * 2 + 0.16, 0.08),
      curb(inner + 0.04, 0, 0.08, inner * 2),
      curb(-(inner + 0.04), 0, 0.08, inner * 2),
      {
        geometry: outlineGeometry(inner * 2 + 0.08, inner * 2 + 0.08, 0.08),
        color: "#f8ecd3",
        position: [0, LOT_TOP - 0.004, 0],
        rotation: [-Math.PI / 2, 0, 0],
      },
    ]);
  }, [boardSize, upper]);
  useEffect(() => () => plates.dispose(), [plates]);
  useEffect(() => () => stone.dispose(), [stone]);
  const innerShadow = useMemo(
    () =>
      outlineGeometry(innerHalf(boardSize) * 2, innerHalf(boardSize) * 2, 0.22),
    [boardSize],
  );
  useEffect(() => () => innerShadow.dispose(), [innerShadow]);
  const isSaigon = countryMap === "saigon";
  return (
    <group>
      {/* Crisp contact AO groove under the board plinth so it seats deeply on the plaza/island */}
      <mesh
        position={[0, BOARD_BOTTOM + 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[lower + 0.36, lower + 0.36]} />
        <meshBasicMaterial
          color={SHADOW_TINT}
          transparent
          opacity={0.36}
          depthWrite={false}
        />
      </mesh>
      {/* The printed faces stay unlit for legibility. Receive cast shadows
          on a single transparent sheet just above the track. */}
      <mesh
        geometry={shadowTrack}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, LOT_TOP + 0.002, 0]}
        receiveShadow
      >
        <shadowMaterial color={SHADOW_TINT} opacity={0.32} depthWrite={false} />
      </mesh>
      {/* The stacked slabs are mostly covered. Drawn from the top down after
          everything else, their hidden pixels are never shaded. */}
      {/* Outer base: plain terracotta in Saigon, mahogany wood elsewhere */}
      <mesh
        geometry={plinth}
        renderOrder={3}
        position={[0, (BOARD_BOTTOM + seam) / 2, 0]}
        receiveShadow
        castShadow
      >
        {isSaigon ? (
          <meshStandardMaterial
            color="#c4513f"
            roughness={0.58}
            metalness={0.04}
          />
        ) : (
          <meshStandardMaterial map={wood} roughness={0.28} metalness={0.02} />
        )}
      </mesh>
      {/* Concrete staircase with side cheek walls descending from the bottom-right GO corner onto the city pavement */}
      {isSaigon && (
        <group
          position={[BOARD_HALF + 0.36, BOARD_BOTTOM, BOARD_HALF - 0.92]}
          rotation={[0, 0, 0]}
        >
          {[0, 1, 2, 3].map((step) => (
            <mesh
              key={step}
              position={[step * 0.12 - 0.16, 0.27 - step * 0.068, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.14, 0.072, 0.72]} />
              <meshStandardMaterial color="#e5eaee" roughness={0.78} />
            </mesh>
          ))}
          {[-0.4, 0.4].map((sz) => (
            <mesh
              key={sz}
              position={[0.02, 0.16, sz]}
              rotation={[0, 0, -0.45]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.64, 0.11, 0.085]} />
              <meshStandardMaterial color="#d2dbe0" roughness={0.8} />
            </mesh>
          ))}
        </group>
      )}
      {/* Thin brushed-gold inlay molding */}
      <mesh position={[0, seam + 0.015, 0]} renderOrder={2} receiveShadow>
        <boxGeometry args={[trim, 0.03, trim]} />
        <meshStandardMaterial
          color="#d8b04c"
          roughness={0.3}
          metalness={0.76}
        />
      </mesh>
      {/* Ivory substrate framing the spaces, and the stepped stone wall around
          the recessed courtyard */}
      <mesh
        geometry={stone}
        renderOrder={1}
        receiveShadow
        castShadow
        onAfterRender={onRendered}
      >
        <meshStandardMaterial vertexColors roughness={0.46} />
      </mesh>
      {/* 4 brushed-brass corner bumper plates */}
      <mesh geometry={plates} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.26} metalness={0.82} />
      </mesh>
      {/* Recessed inner perimeter shadow lip for strong sunken-courtyard depth */}
      <mesh
        geometry={innerShadow}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, ROAD_TOP + 0.004, 0]}
      >
        <meshBasicMaterial
          color={SHADOW_TINT}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>
      <mesh
        position={[0, ROAD_TOP, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry
          args={[innerHalf(boardSize) * 2, innerHalf(boardSize) * 2]}
        />
        <meshStandardMaterial map={road} roughness={0.92} />
      </mesh>
      <mesh
        position={[0, LAWN_TOP, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry
          args={[lawnHalf(boardSize) * 2, lawnHalf(boardSize) * 2]}
        />
        <meshStandardMaterial map={lawn} roughness={0.94} />
      </mesh>
    </group>
  );
});

/** One printed space of a city map, which keeps a picture of all that stands
 * still. The boxes below take the pointer here too. */
const CityTileFace = memo(function CityTileFace({
  index,
  amount,
  owner,
  dimmed,
  unpowered,
  salary,
  boardRule,
  boardSize,
  countryMap,
  atmosphere,
}: {
  index: number;
  amount: number | null;
  owner: Seat | null;
  dimmed: boolean;
  unpowered: boolean;
  salary: number;
  boardRule: BoardRule;
  boardSize: BoardSize;
  countryMap: CityMapId;
  atmosphere: AtmosphereMode;
}) {
  const { locale } = useLocale();
  const texture = useMemo(() => {
    const place = { boardRule, boardSize, countryMap };
    const tile = getBoard(place)[index];
    return isCorner(index, boardSize)
      ? cityCornerTexture(tile, locale, salary, place)
      : cityLotTexture(tile, { amount, owner, locale }, place);
  }, [index, amount, owner, locale, salary, boardRule, boardSize, countryMap]);
  useEffect(() => () => texture.dispose(), [texture]);
  const [x, z] = tileCenter(index, boardSize);
  const [along, depth] = tileSize(index, boardSize);
  const baseTint =
    atmosphere === "night"
      ? "#d5def0"
      : atmosphere === "sunset"
        ? "#fff3e6"
        : "#f6f6f4";
  return (
    <mesh
      position={[x, LOT_TOP + 0.0015, z]}
      rotation={[-Math.PI / 2, 0, faceRotation(index, boardSize)]}
      userData={STANDS_STILL}
    >
      {/* Canvas width runs along play and its height toward the center. City
          lots share their printed lines; the other boards show a groove. */}
      <planeGeometry args={[along, depth]} />
      {/* Multiplying the print keeps one texture per tile while choices dim others. */}
      <meshBasicMaterial
        map={texture}
        color={dimmed ? "#9d98a4" : unpowered ? "#7f8bab" : baseTint}
        toneMapped={false}
      />
    </mesh>
  );
});

/** Every printed face in one mesh; the boxes below take the pointer. */
const TileFaces = memo(function TileFaces({
  faces,
  salary,
  boardRule,
  boardSize,
  countryMap,
  atmosphere,
}: {
  faces: readonly {
    amount: number | null;
    owner: Seat | null;
    forSale: boolean;
    dimmed: boolean;
    /** A Power Cut darkens the lot until its owner's power returns. */
    unpowered: boolean;
  }[];
  salary: number;
  boardRule: BoardRule;
  boardSize: BoardSize;
  countryMap: CountryMapId;
  atmosphere: AtmosphereMode;
}) {
  const { locale } = useLocale();
  const sizes = useMemo(
    () =>
      Array.from({ length: boardSize }, (_, index) =>
        tilePrintSize(index, boardSize),
      ),
    [boardSize],
  );
  const prints = useMemo(
    () =>
      faces.map(({ amount, owner, forSale }, index) => {
        const corner = isCorner(index, boardSize);
        return {
          key: [
            locale,
            boardRule,
            countryMap,
            ...(corner ? [salary] : [amount, owner, forSale]),
          ].join("|"),
          paint: () =>
            corner
              ? cornerTexture(
                  index,
                  locale,
                  salary,
                  boardRule,
                  countryMap,
                  boardSize,
                )
              : lotTexture(index, {
                  amount,
                  owner,
                  locale,
                  forSale,
                  boardRule,
                  boardSize,
                  countryMap,
                }),
        };
      }),
    [faces, locale, salary, boardRule, boardSize, countryMap],
  );
  const { texture, cells } = useTileAtlas(sizes, prints);
  const geometry = useMemo(() => {
    const { width, height } = texture.image;
    const merged = mergeGeometries(
      cells.map((cell, index) => {
        const [x, z] = tileCenter(index, boardSize);
        const [along, depth] = tileSize(index, boardSize);
        const gap = Math.min(LOT_GAP, along * 0.05);
        // Canvas width runs along play and its height toward the center.
        const plane = new THREE.PlaneGeometry(along - gap, depth - LOT_GAP);
        plane
          .rotateZ(faceRotation(index, boardSize))
          .rotateX(-Math.PI / 2)
          .translate(x, LOT_TOP + 0.0015, z);
        const uv = plane.attributes.uv;
        for (let corner = 0; corner < uv.count; corner++)
          uv.setXY(
            corner,
            (cell.x + uv.getX(corner) * cell.width) / width,
            (cell.y + uv.getY(corner) * cell.height) / height,
          );
        return plane;
      }),
    );
    merged.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(
        new Float32Array(cells.length * 4 * 3).fill(1),
        3,
      ),
    );
    return merged;
  }, [texture, cells, boardSize]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // Multiplying the print keeps one picture per tile while choices dim others.
  const tint = useMemo(() => new THREE.Color(), []);
  const { invalidate } = useThree();
  useLayoutEffect(() => {
    const baseTint =
      atmosphere === "night"
        ? "#d5def0"
        : atmosphere === "sunset"
          ? "#fff3e6"
          : "#ffffff";
    const colors = geometry.attributes.color;
    for (let index = 0; index < cells.length; index++) {
      const face = faces[index];
      tint.set(face.dimmed ? "#9d98a4" : face.unpowered ? "#7f8bab" : baseTint);
      for (let corner = 0; corner < 4; corner++)
        colors.setXYZ(index * 4 + corner, tint.r, tint.g, tint.b);
    }
    colors.needsUpdate = true;
    invalidate();
  }, [geometry, cells, faces, atmosphere, tint, invalidate]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={texture} vertexColors toneMapped={false} />
    </mesh>
  );
});

function BoardTiles({
  state,
  config,
  selected,
  onSelect,
  targets,
  preview,
  saleSeat,
  saleBlocked,
  atmosphere,
}: BoardProps & { atmosphere: AtmosphereMode }) {
  const boardConfig = state?.config ?? config;
  const rule = boardConfig ? boardRule(boardConfig) : "country";
  const size = boardSizeOf(boardConfig);
  const countryMap = boardConfig?.countryMap ?? DEFAULT_COUNTRY_MAP;
  const board = getBoard({ boardRule: rule, boardSize: size });
  const mesh = useRef<THREE.InstancedMesh>(null);
  const transforms = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const neutral = useMemo(() => new THREE.Color("#f8ecd4"), []);
  useEffect(() => {
    if (targets == null || saleBlocked) document.body.style.cursor = "";
  }, [targets, saleBlocked]);
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );
  useEffect(() => {
    if (!mesh.current) return;
    mesh.current.count = board.length;
    for (const tile of board) {
      const [x, z] = tileCenter(tile.index, size);
      const [along, depth] = tileSize(tile.index, size);
      const gap = Math.min(LOT_GAP, along * 0.05);
      transforms.position.set(x, (BOARD_TOP + LOT_TOP) / 2, z);
      transforms.rotation.set(0, tileRotation(tile.index, size), 0);
      transforms.scale.set(along - gap, LOT_TOP - BOARD_TOP, depth - LOT_GAP);
      transforms.updateMatrix();
      mesh.current.setMatrixAt(tile.index, transforms.matrix);
      const owner = state ? getProperty(state, tile.index)?.owner : null;
      if (targets != null)
        color.set(targets.includes(tile.index) ? "#ffffff" : "#747983");
      else if (tile.index === selected) color.set("#ffd45e");
      else if (owner != null)
        color.set(PLAYER_COLORS[owner]).lerp(neutral, 0.35);
      else color.copy(neutral);
      mesh.current.setColorAt(tile.index, color);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
  }, [state, selected, targets, transforms, color, neutral, board, size]);
  const salary = boardConfig?.startSalary ?? ECONOMY.startSalary;
  const faces = useMemo(
    () =>
      board.map(({ index }) => {
        const property = state ? getProperty(state, index) : null;
        const owner = property?.owner ?? null;
        const targeted = Boolean(targets?.includes(index));
        return {
          owner,
          amount:
            owner != null && state
              ? propertyRent(state, index)
              : tilePrice(index, state ?? (config ? { config } : null)),
          forSale: saleSeat !== undefined && targeted,
          dimmed: targets != null && !targeted,
          unpowered: Boolean(
            state && property && powerCutActive(state, property),
          ),
        };
      }),
    [board, state, config, targets, saleSeat],
  );
  // Lasting handlers: a new one redraws the board.
  const pickable = useCallback(
    (tile: number | undefined): tile is number =>
      !preview &&
      tile !== undefined &&
      (targets == null || (!saleBlocked && targets.includes(tile))),
    [preview, targets, saleBlocked],
  );
  const select = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (!pickable(event.instanceId)) return;
      event.stopPropagation();
      onSelect(event.instanceId);
    },
    [pickable, onSelect],
  );
  const hover = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!pickable(event.instanceId)) return;
      event.stopPropagation();
      document.body.style.cursor = "pointer";
    },
    [pickable],
  );
  const leave = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (pickable(event.instanceId)) document.body.style.cursor = "";
    },
    [pickable],
  );
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: R3F meshes are inspected with the accessible board controls. */}
      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, MAX_BOARD_SIZE]}
        userData={STANDS_STILL}
        receiveShadow
        castShadow
        onClick={select}
        onPointerOver={hover}
        onPointerOut={leave}
      >
        <boxGeometry />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      {isCityMapId(countryMap) ? (
        faces.map((face, index) => (
          <CityTileFace
            // biome-ignore lint/suspicious/noArrayIndexKey: a space is its place on the track.
            key={`${size}:${index}`}
            index={index}
            amount={face.amount}
            owner={face.owner}
            dimmed={face.dimmed}
            unpowered={face.unpowered}
            salary={salary}
            boardRule={rule}
            boardSize={size}
            countryMap={countryMap}
            atmosphere={atmosphere}
          />
        ))
      ) : (
        <TileFaces
          key={size}
          faces={faces}
          salary={salary}
          boardRule={rule}
          boardSize={size}
          countryMap={countryMap}
          atmosphere={atmosphere}
        />
      )}
    </>
  );
}

function outlineGeometry(width: number, depth: number, border: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -depth / 2);
  shape.lineTo(width / 2, -depth / 2);
  shape.lineTo(width / 2, depth / 2);
  shape.lineTo(-width / 2, depth / 2);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-width / 2 + border, -depth / 2 + border);
  hole.lineTo(-width / 2 + border, depth / 2 - border);
  hole.lineTo(width / 2 - border, depth / 2 - border);
  hole.lineTo(width / 2 - border, -depth / 2 + border);
  hole.closePath();
  shape.holes.push(hole);
  return new THREE.ShapeGeometry(shape);
}

function TileFocus({ state, config, selected, preview, targets }: BoardProps) {
  const boardSize = boardSizeOf(state?.config ?? config);
  const outlines = useMemo(
    () => ({
      lot: outlineGeometry(lotWidth(boardSize), lotDepth(boardSize), 0.055),
      corner: outlineGeometry(lotDepth(boardSize), lotDepth(boardSize), 0.07),
    }),
    [boardSize],
  );
  useEffect(
    () => () => {
      outlines.lot.dispose();
      outlines.corner.dispose();
    },
    [outlines],
  );
  if (preview) return null;
  const pending = state?.pending;
  const decisionTile = pending && "tile" in pending ? pending.tile : null;
  const focused = targets != null ? [] : [decisionTile, selected];
  return (
    <>
      {focused.map((tile, index) => {
        if (tile == null || (index === 1 && tile === decisionTile)) return null;
        const [x, z] = tileCenter(tile, boardSize);
        return (
          <mesh
            key={tile}
            geometry={
              isCorner(tile, boardSize) ? outlines.corner : outlines.lot
            }
            position={[x, LOT_TOP + 0.004, z]}
            rotation={[-Math.PI / 2, 0, tileRotation(tile, boardSize)]}
            renderOrder={2}
          >
            <meshBasicMaterial
              color={
                index === 0 && pending ? PLAYER_COLORS[pending.seat] : "#e8a321"
              }
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </>
  );
}

/**
 * A construction animating on one tile: its buildings rise with progress.
 * An earthquake also shakes them sideways along the lot.
 */
type Growth = { tile: number; progress: number; shake?: number };
type TownsHandle = {
  draw: (state: PublicState | null, growth: Growth | null) => void;
};
// Each building starts slightly after the previous one, like a crew at work.
const GROWTH_STAGGER = 0.16;
const GROWTH_SPAN = 0.6;
const growthEase = gsap.parseEase("back.out(2.2)");
/** Every small house on the lots, at most three on each of up to 48 spaces. */
const HOTEL_CAPACITY = 48;
const RESORT_CAPACITY = 8;

function Towns({
  state,
  config,
  preview,
  atmosphere,
  handle,
}: Pick<BoardProps, "state" | "preview" | "config"> & {
  atmosphere: AtmosphereMode;
  handle: { current: TownsHandle | null };
}) {
  const boardConfig = state?.config ?? config;
  const rule = boardConfig ? boardRule(boardConfig) : "country";
  const size = boardSizeOf(boardConfig);
  const countryMap = boardConfig?.countryMap ?? DEFAULT_COUNTRY_MAP;
  const board = getBoard({ boardRule: rule, boardSize: size });
  const lotScale = lotWidth(size) / LOT_WIDTH;
  const city = isCityMapId(countryMap);
  const maxLevel =
    boardConfig && economyRule(boardConfig) === "prototype" ? 5 : 4;

  const details = useRef<THREE.InstancedMesh>(null);
  const hotelBodies = useRef<THREE.InstancedMesh>(null);
  const hotelTrims = useRef<THREE.InstancedMesh>(null);
  const hotelGlass = useRef<THREE.InstancedMesh>(null);
  const landmarkBodies = useRef<THREE.InstancedMesh>(null);
  const landmarkTrims = useRef<THREE.InstancedMesh>(null);
  const landmarkGlass = useRef<THREE.InstancedMesh>(null);
  const resortBodies = useRef<THREE.InstancedMesh>(null);
  const resortTrims = useRef<THREE.InstancedMesh>(null);
  const resortGlass = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const { hotel, resortVilla } = useBuildings(countryMap);
  const houses = useHouseRows(atmosphere, board, countryMap);
  const landmark = useMemo(detailedLandmarkGeometry, []);

  const draw = useCallback(
    (view: PublicState | null, growth: Growth | null) => {
      if (
        !details.current ||
        !hotelBodies.current ||
        !hotelTrims.current ||
        !hotelGlass.current ||
        !landmarkBodies.current ||
        !landmarkTrims.current ||
        !landmarkGlass.current ||
        !resortBodies.current ||
        !resortTrims.current ||
        !resortGlass.current
      )
        return;

      let detailCount = 0;
      houses.reset();
      let hotelCount = 0;
      let landmarkCount = 0;
      let resortCount = 0;

      for (const tile of board) {
        const resort = tile.kind === "resort";
        if (tile.kind !== "city" && !resort) continue;
        const growing = growth?.tile === tile.index ? growth : null;
        let order = 0;
        const property = view ? getProperty(view, tile.index) : null;
        const owner = property?.owner;
        // A beach never upgrades: it stands empty or carries the owner's luxury villa.
        // The cities model that beach whole, so an owner only plants a flag on it.
        const level = resort
          ? !city && (owner != null || preview)
            ? 1
            : 0
          : owner != null
            ? (property?.level ?? 0)
            : preview
              ? 1 + (tile.index % maxLevel)
              : 0;

        if (level === 0) {
          if (owner == null || (resort && !city)) continue;
          // Bare land carries a crisp ownership flag stake before any house rises.
          const rise = growing
            ? growthEase(
                THREE.MathUtils.clamp(growing.progress / GROWTH_SPAN, 0, 1),
              )
            : 1;
          if (rise <= 0) continue;
          const bandZ = buildingBandZ(tile.index, size);
          const part = (
            localX: number,
            bottom: number,
            dims: [number, number, number],
            hex: string,
          ) => {
            const [x, z] = tilePoint(
              tile.index,
              localX * lotScale,
              bandZ,
              size,
            );
            dummy.rotation.set(0, tileRotation(tile.index, size), 0);
            dummy.position.set(x, LOT_TOP + bottom + dims[1] / 2, z);
            dummy.scale.set(dims[0] * lotScale, dims[1], dims[2] * lotScale);
            dummy.updateMatrix();
            details.current?.setMatrixAt(detailCount, dummy.matrix);
            details.current?.setColorAt(detailCount++, color.set(hex));
          };
          const grown = Math.max(0.02, rise);
          const pole = 0.34 * grown;
          part(0, 0, [0.24, 0.05, 0.24], "#fffaf4");
          part(0, 0.05, [0.024, pole, 0.024], "#d4a63a");
          part(
            0.09,
            0.04 + pole - 0.1 * grown,
            [0.16, 0.11 * grown, 0.016],
            PLAYER_COLORS[owner],
          );
          continue;
        }

        const roofColor =
          owner != null
            ? PLAYER_COLORS[owner]
            : tileColor(tile.index, {
                boardRule: rule,
                boardSize: size,
                countryMap,
              });
        const angle = tileRotation(tile.index, size);
        const bandZ = buildingBandZ(tile.index, size);
        const plot = buildingBand(size);
        const [, faceZ] = visibleFaces(tile.index, size);
        const facingAngle = faceZ > 0 ? angle : angle + Math.PI;

        const stage = (): [number, number] | null => {
          if (!growing) return [1, 1];
          const progress = THREE.MathUtils.clamp(
            (growing.progress - order++ * GROWTH_STAGGER) / GROWTH_SPAN,
            0,
            1,
          );
          if (progress === 0) return null;
          return [
            0.7 + 0.3 * Math.min(1, progress * 1.6),
            Math.max(0.02, growthEase(progress)),
          ];
        };

        const positionPiece = (plotX: number, scaleMult: number) => {
          const scale = stage();
          if (!scale) return false;
          const [x, z] = tilePoint(
            tile.index,
            plotX * lotScale + (growing?.shake ?? 0) * lotScale,
            bandZ,
            size,
          );
          // Buildings grow with the lot, but their footprint never
          // spills far past the plot onto the printed name.
          const grow = scaleMult * lotScale * BUILDING_GROWTH;
          const fit = Math.min(grow, (plot * 1.1) / BUILDING_DEPTH);
          dummy.rotation.set(0, facingAngle, 0);
          dummy.position.set(x, LOT_TOP, z);
          dummy.scale.set(scale[0] * fit, scale[1] * grow, scale[0] * fit);
          dummy.updateMatrix();
          return true;
        };
        const placePiece = (
          plotX: number,
          bodies: THREE.InstancedMesh,
          trims: THREE.InstancedMesh,
          glasses: THREE.InstancedMesh,
          slot: number,
          scaleMult = 1,
        ) => {
          if (!positionPiece(plotX, scaleMult)) return false;
          bodies.setMatrixAt(slot, dummy.matrix);
          trims.setMatrixAt(slot, dummy.matrix);
          trims.setColorAt(slot, color.set(roofColor));
          glasses.setMatrixAt(slot, dummy.matrix);
          return true;
        };

        if (resort) {
          if (
            placePiece(
              0.19,
              resortBodies.current,
              resortTrims.current,
              resortGlass.current,
              resortCount,
              0.96,
            )
          )
            resortCount += 1;
        } else if (level >= 1 && level <= 3) {
          const offsets =
            level === 1
              ? [0]
              : level === 2
                ? [-0.21, 0.21]
                : city
                  ? [-0.318, 0, 0.318]
                  : [-0.31, 0, 0.31];
          for (const x of offsets) {
            if (positionPiece(x, level === 1 ? 1.32 : level === 2 ? 1.16 : 1))
              houses.add(tile.index, dummy.matrix, color.set(roofColor));
          }
        } else if (level === 4) {
          if (
            placePiece(
              0,
              hotelBodies.current,
              hotelTrims.current,
              hotelGlass.current,
              hotelCount,
              1,
            )
          )
            hotelCount += 1;
        } else if (level >= 5) {
          if (
            placePiece(
              0,
              landmarkBodies.current,
              landmarkTrims.current,
              landmarkGlass.current,
              landmarkCount,
              0.96,
            )
          )
            landmarkCount += 1;
        }
      }

      details.current.count = detailCount;
      houses.finish();
      hotelBodies.current.count =
        hotelTrims.current.count =
        hotelGlass.current.count =
          hotelCount;
      landmarkBodies.current.count =
        landmarkTrims.current.count =
        landmarkGlass.current.count =
          landmarkCount;
      resortBodies.current.count =
        resortTrims.current.count =
        resortGlass.current.count =
          resortCount;

      for (const object of [
        details.current,
        hotelBodies.current,
        hotelTrims.current,
        hotelGlass.current,
        landmarkBodies.current,
        landmarkTrims.current,
        landmarkGlass.current,
        resortBodies.current,
        resortTrims.current,
        resortGlass.current,
      ]) {
        object.instanceMatrix.needsUpdate = true;
        if (object.instanceColor) object.instanceColor.needsUpdate = true;
        object.computeBoundingSphere();
      }
    },
    [
      preview,
      dummy,
      color,
      board,
      rule,
      size,
      lotScale,
      countryMap,
      maxLevel,
      houses,
      city,
    ],
  );

  useEffect(() => {
    handle.current = { draw };
    return () => {
      handle.current = null;
    };
  }, [handle, draw]);
  // Coloured parts carry their colour buffer from the start, so the shader
  // compiled before the match is the one the first building uses.
  useEffect(() => {
    for (const part of [details, hotelTrims, landmarkTrims, resortTrims])
      part.current?.setColorAt(0, new THREE.Color("#ffffff"));
  }, []);
  useEffect(() => draw(state, null), [state, draw]);

  useEffect(
    () => () => {
      landmark.body.dispose();
      landmark.trim.dispose();
      landmark.glass.dispose();
    },
    [landmark],
  );

  const modelled = useCity(countryMap);
  const plastic = useMemo(
    () => modelled && cityPlastic(citySkyOf(modelled)),
    [modelled],
  );
  const glass = windowLight(atmosphere, plastic);
  const renderGroup = (
    key: string,
    geoms: {
      body: THREE.BufferGeometry;
      trim: THREE.BufferGeometry;
      glass: THREE.BufferGeometry;
    },
    capacity: number,
    bodyRef: RefObject<THREE.InstancedMesh | null>,
    trimRef: RefObject<THREE.InstancedMesh | null>,
    glassRef: RefObject<THREE.InstancedMesh | null>,
  ) => (
    <group key={key}>
      <instancedMesh
        ref={bodyRef}
        args={[geoms.body, undefined, capacity]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          vertexColors
          roughness={0.78}
          metalness={0.05}
          {...plastic}
        />
      </instancedMesh>
      <instancedMesh
        ref={trimRef}
        args={[geoms.trim, undefined, capacity]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          vertexColors
          roughness={0.55}
          metalness={0.14}
          {...plastic}
        />
      </instancedMesh>
      <instancedMesh ref={glassRef} args={[geoms.glass, undefined, capacity]}>
        <meshStandardMaterial {...glass} />
      </instancedMesh>
    </group>
  );

  return (
    <>
      <primitive object={houses.group} dispose={null} />
      {renderGroup(
        "hotels",
        hotel,
        HOTEL_CAPACITY,
        hotelBodies,
        hotelTrims,
        hotelGlass,
      )}
      {renderGroup(
        "landmarks",
        landmark,
        HOTEL_CAPACITY,
        landmarkBodies,
        landmarkTrims,
        landmarkGlass,
      )}
      {renderGroup(
        "resorts",
        resortVilla,
        RESORT_CAPACITY,
        resortBodies,
        resortTrims,
        resortGlass,
      )}
      <instancedMesh
        ref={details}
        args={[undefined, undefined, 144]}
        castShadow
      >
        <boxGeometry />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
    </>
  );
}

function unitFrameGeometry(inset: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.lineTo(-0.5, 0.5);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-inset, -inset);
  hole.lineTo(-inset, inset);
  hole.lineTo(inset, inset);
  hole.lineTo(inset, -inset);
  hole.closePath();
  shape.holes.push(hole);
  return new THREE.ShapeGeometry(shape);
}

const SPARKS = 18;

/** An unclaimed or own lot is an offer; a rival's lot is a target. */
const TARGET_RED = "#e30613";

function reticleGeometry() {
  const marks = [0, 1, 2, 3].map((quarter) =>
    new THREE.PlaneGeometry(0.07, 0.2)
      .translate(0, 0.36, 0)
      .rotateZ((quarter * Math.PI) / 2),
  );
  const parts = [
    new THREE.RingGeometry(0.29, 0.36, 40),
    new THREE.CircleGeometry(0.055, 20),
    ...marks,
  ];
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged.rotateX(-Math.PI / 2);
}

function TargetReticles({
  targets,
  boardSize,
  still,
}: {
  targets: readonly number[];
  boardSize: BoardSize;
  still: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const geometry = useMemo(reticleGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    const marks = mesh.current;
    if (!marks) return;
    const pulse = still ? 1 : 1 + 0.1 * Math.sin(clock.elapsedTime * 5);
    for (let index = 0; index < targets.length; index++) {
      // Over the buildings, so the printed name stays readable.
      const tile = targets[index];
      const [x, z] = tilePoint(
        tile,
        0,
        buildingBandZ(tile, boardSize),
        boardSize,
      );
      transform.position.set(x, LOT_TOP + 0.12, z);
      transform.scale.setScalar(pulse);
      transform.updateMatrix();
      marks.setMatrixAt(index, transform.matrix);
    }
    marks.count = targets.length;
    marks.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, MAX_BOARD_SIZE]}
      frustumCulled={false}
      renderOrder={5}
    >
      <meshBasicMaterial
        color={TARGET_RED}
        transparent
        depthTest={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

/** Legal spaces glow in the chooser's colour; the clicked one carries a pin. */
function PickHighlights({
  targets,
  picked,
  color,
  hostile = false,
  boardSize = DEFAULT_BOARD_SIZE,
  animated,
}: {
  targets: readonly number[];
  picked: number | null;
  color: string;
  hostile?: boolean;
  boardSize?: BoardSize;
  /** Ambient life plays; see `useAmbientMotion`, which keeps frames coming. */
  animated: boolean;
}) {
  const { invalidate } = useThree();
  const frames = useRef<THREE.InstancedMesh>(null);
  const fills = useRef<THREE.InstancedMesh>(null);
  const pin = useRef<THREE.Group>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const frame = useMemo(() => unitFrameGeometry(0.47), []);
  const fillMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(
    () => () => {
      frame.dispose();
      fillMaterial.dispose();
    },
    [frame, fillMaterial],
  );
  useEffect(() => {
    fillMaterial.color.set(color);
    const outlines = frames.current;
    const glow = fills.current;
    if (!outlines || !glow) return;
    targets.forEach((tile, index) => {
      const [x, z] = tileCenter(tile, boardSize);
      const [along, depth] = tileSize(tile, boardSize);
      const gap = Math.min(LOT_GAP, along * 0.05);
      transform.position.set(x, LOT_TOP + 0.0045, z);
      transform.rotation.set(-Math.PI / 2, 0, tileRotation(tile, boardSize));
      transform.scale.set(along - gap, depth - LOT_GAP, 1);
      transform.updateMatrix();
      outlines.setMatrixAt(index, transform.matrix);
      transform.position.y = LOT_TOP + 0.004;
      transform.updateMatrix();
      glow.setMatrixAt(index, transform.matrix);
    });
    outlines.count = glow.count = targets.length;
    outlines.instanceMatrix.needsUpdate = true;
    glow.instanceMatrix.needsUpdate = true;
    outlines.computeBoundingSphere();
    glow.computeBoundingSphere();
    invalidate();
  }, [targets, color, boardSize, transform, fillMaterial, invalidate]);
  useFrame((frameState) => {
    const time = frameState.clock.elapsedTime;
    fillMaterial.opacity = animated
      ? 0.06 + 0.13 * (0.5 + 0.5 * Math.sin(time * 4))
      : 0.14;
    if (pin.current) {
      pin.current.position.y = animated ? Math.sin(time * 3) * 0.06 : 0;
      pin.current.rotation.y = animated ? time * 1.4 : 0;
    }
  });
  const [pinX, pinZ] = picked === null ? [0, 0] : tileCenter(picked, boardSize);
  return (
    <>
      <instancedMesh
        ref={fills}
        args={[undefined, fillMaterial, MAX_BOARD_SIZE]}
        frustumCulled={false}
        renderOrder={1}
      >
        <planeGeometry />
      </instancedMesh>
      <instancedMesh
        ref={frames}
        args={[frame, undefined, MAX_BOARD_SIZE]}
        frustumCulled={false}
        renderOrder={2}
      >
        <meshBasicMaterial color={color} toneMapped={false} />
      </instancedMesh>
      {hostile && (
        <TargetReticles
          targets={targets}
          boardSize={boardSize}
          still={!animated}
        />
      )}
      {picked !== null && (
        <group position={[pinX, LOT_TOP, pinZ]}>
          <group ref={pin}>
            <group position={[0, 0.82, 0]}>
              <mesh
                position={[0, -0.17, 0]}
                rotation={[Math.PI, 0, 0]}
                castShadow
              >
                <coneGeometry args={[0.105, 0.32, 16]} />
                <meshStandardMaterial color={color} roughness={0.55} />
              </mesh>
              <mesh castShadow>
                <sphereGeometry args={[0.15, 18, 14]} />
                <meshStandardMaterial color={color} roughness={0.55} />
              </mesh>
              <mesh>
                <torusGeometry args={[0.152, 0.026, 8, 24]} />
                <meshStandardMaterial color="#fffaf0" roughness={0.6} />
              </mesh>
            </group>
          </group>
        </group>
      )}
    </>
  );
}

function pennantGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, -1);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

const BUNTING_FLAGS = 7;
const BUNTING_HEIGHT = 0.62;
const BUNTING_SAG = 0.08;
const BUNTING_HALF = 0.46;

/** Tile-local z of a festival garland: the screen-top edge of the plot. */
function buntingZ(index: number, boardSize: BoardSize = DEFAULT_BOARD_SIZE) {
  return screenTop(index, boardSize) * (lotDepth(boardSize) / 2 - 0.05);
}

/**
 * Festival cities keep their country colour; a garland of vivid pennants between
 * two masts marks the fête, and the championship host adds its searchlights.
 * The rent multiplier lives in the inspector.
 */
/** A small shield floats over each shielded property until an attack breaks it. */
function ShieldMarkers({ state }: { state: PublicState | null }) {
  const boardSize = boardSizeOf(state?.config);
  const texture = useMemo(shieldTexture, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <>
      {state?.properties
        .filter((property) => property.shielded)
        .map((property) => {
          const [x, z] = tilePoint(
            property.tile,
            0,
            buildingBandZ(property.tile, boardSize),
            boardSize,
          );
          return (
            <group key={property.tile} position={[x, LOT_TOP, z]}>
              <mesh scale={[1, 1.1, 1]} renderOrder={3}>
                <sphereGeometry
                  args={[0.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
                />
                <meshStandardMaterial
                  color="#29b6f6"
                  transparent
                  opacity={0.3}
                  roughness={0.15}
                  depthWrite={false}
                />
              </mesh>
              <sprite
                position={[0, 0.8, 0]}
                scale={[0.46, 0.52, 1]}
                renderOrder={4}
              >
                <spriteMaterial
                  map={texture}
                  transparent
                  depthTest={false}
                  toneMapped={false}
                />
              </sprite>
            </group>
          );
        })}
    </>
  );
}

function FestivalMarkers({
  state,
  animated,
}: {
  state: PublicState | null;
  animated: boolean;
}) {
  const boardSize = boardSizeOf(state?.config);
  const buntingHalf = BUNTING_HALF * (lotWidth(boardSize) / LOT_WIDTH);
  const masts = useRef<THREE.InstancedMesh>(null);
  const cords = useRef<THREE.InstancedMesh>(null);
  const flags = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const pennant = useMemo(pennantGeometry, []);
  const festivalKey = state
    ? [
        ...new Set([
          ...state.festivalTiles,
          ...(state.championshipHost ? [state.championshipHost.tile] : []),
        ]),
      ].join(",")
    : "";
  const festivals = useMemo(
    () => (festivalKey ? festivalKey.split(",").map(Number) : []),
    [festivalKey],
  );
  const hostTile = state?.championshipHost?.tile ?? null;
  const hostSpot =
    hostTile === null
      ? null
      : tilePoint(hostTile, 0, buntingZ(hostTile, boardSize), boardSize);
  useEffect(() => () => pennant.dispose(), [pennant]);
  useEffect(() => {
    const mastMesh = masts.current;
    const cordMesh = cords.current;
    const flagMesh = flags.current;
    if (!mastMesh || !cordMesh || !flagMesh) return;
    let mastCount = 0;
    let cordCount = 0;
    let flagCount = 0;
    for (const tile of festivals) {
      const angle = tileRotation(tile, boardSize);
      const z = buntingZ(tile, boardSize);
      for (const side of [-1, 1]) {
        const [x, worldZ] = tilePoint(tile, side * buntingHalf, z, boardSize);
        transform.position.set(x, LOT_TOP + BUNTING_HEIGHT / 2, worldZ);
        transform.rotation.set(0, 0, 0);
        transform.scale.set(1, BUNTING_HEIGHT, 1);
        transform.updateMatrix();
        mastMesh.setMatrixAt(mastCount++, transform.matrix);
      }
      // Two straight cord halves meet at the sagging middle of the garland.
      for (const side of [-1, 1]) {
        const [x, worldZ] = tilePoint(
          tile,
          (side * buntingHalf) / 2,
          z,
          boardSize,
        );
        transform.position.set(
          x,
          LOT_TOP + BUNTING_HEIGHT - BUNTING_SAG / 2,
          worldZ,
        );
        transform.rotation.set(
          0,
          angle,
          side * Math.atan2(BUNTING_SAG, buntingHalf),
        );
        transform.scale.set(Math.hypot(buntingHalf, BUNTING_SAG), 1, 1);
        transform.updateMatrix();
        cordMesh.setMatrixAt(cordCount++, transform.matrix);
      }
      for (let flag = 0; flag < BUNTING_FLAGS; flag++) {
        const along =
          -buntingHalf * 0.86 +
          (flag * buntingHalf * 1.72) / (BUNTING_FLAGS - 1);
        const [x, worldZ] = tilePoint(tile, along, z, boardSize);
        const drop = BUNTING_SAG * (1 - Math.abs(along) / buntingHalf);
        transform.position.set(x, LOT_TOP + BUNTING_HEIGHT - drop, worldZ);
        transform.rotation.set(0, angle, 0);
        transform.scale.set(0.085 * (buntingHalf / BUNTING_HALF), 0.11, 1);
        transform.updateMatrix();
        flagMesh.setMatrixAt(flagCount, transform.matrix);
        flagMesh.setColorAt(
          flagCount++,
          color.set(FESTIVAL_COLORS[(flag + tile) % FESTIVAL_COLORS.length]),
        );
      }
    }
    mastMesh.count = mastCount;
    cordMesh.count = cordCount;
    flagMesh.count = flagCount;
    for (const mesh of [mastMesh, cordMesh, flagMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [festivals, boardSize, buntingHalf, transform, color]);
  return (
    <>
      <instancedMesh ref={masts} args={[undefined, undefined, 48]} castShadow>
        <cylinderGeometry args={[0.012, 0.014, 1, 6]} />
        <meshStandardMaterial color="#b98a3e" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={cords} args={[undefined, undefined, 48]}>
        <boxGeometry args={[1, 0.006, 0.006]} />
        <meshBasicMaterial color="#6d5a3c" />
      </instancedMesh>
      <instancedMesh
        ref={flags}
        args={[pennant, undefined, 24 * BUNTING_FLAGS]}
        castShadow
      >
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      {hostSpot && (
        <group position={[hostSpot[0], LOT_TOP, hostSpot[1]]}>
          <FestivalBeams
            animated={animated}
            multiplier={state?.championshipHost?.multiplier ?? 1}
          />
        </group>
      )}
    </>
  );
}

/** Two crossed searchlights mark the city that a player chose to host. */
function FestivalBeams({
  animated,
  multiplier,
}: {
  animated: boolean;
  multiplier: number;
}) {
  const rig = useRef<THREE.Group>(null);
  const badge = useMemo(() => gainTexture(`×${multiplier}`), [multiplier]);
  useEffect(() => () => badge.dispose(), [badge]);
  useFrame(({ clock }) => {
    if (rig.current)
      rig.current.rotation.y = animated
        ? Math.sin(clock.elapsedTime * 1.45) * 0.84
        : 0;
  });
  return (
    <group ref={rig}>
      <sprite position={[0, 0.91, 0]} scale={[1.06, 0.36, 1]}>
        <spriteMaterial
          map={badge}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.16, 0.95, 0]}
          rotation={[0, Math.PI / 4, side * -0.32]}
        >
          <cylinderGeometry args={[0.2, 0.025, 1.9, 14, 1, true]} />
          <meshBasicMaterial
            color="#fff1b0"
            transparent
            opacity={0.2}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

const PIP_COORDINATES: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};
const DIE_FACES: {
  value: number;
  position: [number, number, number];
  rotation: [number, number, number];
}[] = [
  { value: 1, position: [0, 0.302, 0], rotation: [-Math.PI / 2, 0, 0] },
  { value: 6, position: [0, -0.302, 0], rotation: [Math.PI / 2, 0, 0] },
  { value: 2, position: [0, 0, 0.302], rotation: [0, 0, 0] },
  { value: 5, position: [0, 0, -0.302], rotation: [0, Math.PI, 0] },
  { value: 3, position: [0.302, 0, 0], rotation: [0, Math.PI / 2, 0] },
  { value: 4, position: [-0.302, 0, 0], rotation: [0, -Math.PI / 2, 0] },
];
function diceRotation(value: number) {
  if (value === 2) return [-Math.PI / 2, 0, 0];
  if (value === 3) return [0, 0, Math.PI / 2];
  if (value === 4) return [0, 0, -Math.PI / 2];
  if (value === 5) return [Math.PI / 2, 0, 0];
  if (value === 6) return [Math.PI, 0, 0];
  return [0, 0, 0];
}
const Die = memo(function Die({
  groupRef,
  materialRef,
  geometry,
  position,
  scale,
}: {
  groupRef: (group: THREE.Group | null) => void;
  materialRef: (material: THREE.MeshStandardMaterial | null) => void;
  geometry: THREE.BufferGeometry;
  position: readonly [number, number, number];
  scale: number;
}) {
  const pips = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = pips.current;
    if (!mesh) return;
    // All 21 sculpted 3D spherical dimple pips of a die share one draw call.
    const face = new THREE.Object3D();
    const pip = new THREE.Object3D();
    face.add(pip);
    let count = 0;
    for (const { value, position, rotation } of DIE_FACES) {
      face.position.set(...position);
      face.rotation.set(...rotation);
      for (const [x, y] of PIP_COORDINATES[value]) {
        pip.position.set(x * 0.15, y * 0.15, -0.008);
        pip.scale.set(1, 1, 0.42);
        face.updateMatrixWorld(true);
        mesh.setMatrixAt(count++, pip.matrixWorld);
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);
  return (
    <group ref={groupRef} position={[...position]} scale={scale}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial
          ref={materialRef}
          color={DICE_DEFAULT_COLOR}
          roughness={0.14}
          metalness={0.14}
        />
      </mesh>
      <instancedMesh ref={pips} args={[undefined, undefined, 21]}>
        <sphereGeometry args={[0.049, 12, 8]} />
        <meshStandardMaterial
          color="#fffaf0"
          roughness={0.22}
          metalness={0.08}
          emissive="#fff6dc"
          emissiveIntensity={0.2}
        />
      </instancedMesh>
    </group>
  );
});

const CASH_BUNDLES_PER_SEAT = 6;
const MAX_SEATS = 8;
const KEEP_CARDS: readonly KeepCard[] = [
  "Guardian Angel",
  "Coupon",
  "Escape",
  "ChanceFreeEscape",
  "FortuneFreeEscape",
];
const CASH_TRANSFER_BUNDLES = 3;
/** Top of the paving around a modelled city's board. */
const CITY_PAVEMENT = LOT_TOP - 0.42 + 0.006;

function reserveSpot(
  seat: Seat,
  localX: number,
  localZ: number,
  y: number,
  city: boolean,
): [number, number, number] {
  const { position, rotation, scale } = reserveAnchor(seat, city);
  const x = localX * scale;
  const z = localZ * scale;
  return [
    position[0] + x * Math.cos(rotation) + z * Math.sin(rotation),
    // Piles shrink onto the pavement, which lies a little higher in a city.
    city ? CITY_PAVEMENT + (y - BOARD_BOTTOM) * scale : y,
    position[1] - x * Math.sin(rotation) + z * Math.cos(rotation),
  ];
}

function onCityMap(state: PublicState | null) {
  return isCityMapId(state?.config.countryMap ?? DEFAULT_COUNTRY_MAP);
}

function cashBundleCount(cash: number) {
  // Visual denomination only; the authoritative amount is shown by the HUD.
  return Math.min(
    CASH_BUNDLES_PER_SEAT,
    Math.ceil(Math.max(0, cash) / 400_000),
  );
}

function CashReserves({ state }: { state: PublicState }) {
  const notes = useRef<THREE.InstancedMesh>(null);
  const faces = useRef<THREE.InstancedMesh>(null);
  const bands = useRef<THREE.InstancedMesh>(null);
  const pageEdges = useRef<THREE.InstancedMesh>(null);
  const coins = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const texture = useMemo(noteTexture, []);
  const { invalidate } = useThree();
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    const body = notes.current;
    const face = faces.current;
    const band = bands.current;
    const edges = pageEdges.current;
    const gold = coins.current;
    if (!body || !face || !band || !edges || !gold) return;
    const city = onCityMap(state);
    let count = 0;
    let coinCount = 0;
    let edgeCount = 0;
    for (const player of state.players) {
      if (player.bankrupt || player.cash <= 0) continue;
      const { rotation, scale } = reserveAnchor(player.seat, city);
      // This is a capped physical illustration, never an alternate cash counter.
      const bundles = cashBundleCount(player.cash);
      color.set(PLAYER_COLORS[player.seat]);
      for (let index = 0; index < bundles; index++) {
        const column = index % 2;
        const layer = Math.floor(index / 2);
        const y = BOARD_BOTTOM + 0.065 + layer * 0.15;
        transform.position.set(
          ...reserveSpot(player.seat, 0, (column - 0.5) * 0.56, y, city),
        );
        transform.rotation.set(0, rotation + (layer % 2 ? 0.05 : -0.02), 0);
        transform.scale.setScalar(scale);
        const rise = transform.position.y;
        transform.updateMatrix();
        body.setMatrixAt(count, transform.matrix);
        band.setMatrixAt(count, transform.matrix);
        band.setColorAt(count, color);
        transform.position.y = rise + 0.061 * scale;
        transform.updateMatrix();
        face.setMatrixAt(count, transform.matrix);
        for (const offset of [-0.029, 0.006]) {
          transform.position.y = rise + offset * scale;
          transform.updateMatrix();
          edges.setMatrixAt(edgeCount++, transform.matrix);
        }
        count += 1;
      }
      const goldCount = Math.min(6, Math.ceil(player.cash / 600_000));
      for (let index = 0; index < goldCount; index++) {
        transform.position.set(
          ...reserveSpot(
            player.seat,
            0.62,
            -0.15 + Math.floor(index / 3) * 0.25,
            BOARD_BOTTOM + 0.035 + (index % 3) * 0.048,
            city,
          ),
        );
        transform.rotation.set(0, 0, 0);
        transform.updateMatrix();
        gold.setMatrixAt(coinCount++, transform.matrix);
      }
    }
    body.count = face.count = band.count = count;
    edges.count = edgeCount;
    gold.count = coinCount;
    for (const mesh of [body, face, band, edges, gold]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    invalidate();
  }, [state, transform, color, invalidate]);
  return (
    <group>
      <instancedMesh
        ref={notes}
        args={[undefined, undefined, CASH_BUNDLES_PER_SEAT * MAX_SEATS]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.94, 0.12, 0.48]} />
        <meshStandardMaterial color="#dae4bd" roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={faces}
        args={[undefined, undefined, CASH_BUNDLES_PER_SEAT * MAX_SEATS]}
      >
        <boxGeometry args={[0.95, 0.012, 0.49]} />
        <meshStandardMaterial map={texture} roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={pageEdges}
        args={[undefined, undefined, CASH_BUNDLES_PER_SEAT * MAX_SEATS * 2]}
      >
        <boxGeometry args={[0.948, 0.008, 0.488]} />
        <meshStandardMaterial color="#8da57d" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={bands}
        args={[undefined, undefined, CASH_BUNDLES_PER_SEAT * MAX_SEATS]}
        castShadow
      >
        <boxGeometry args={[0.16, 0.145, 0.51]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      <instancedMesh
        ref={coins}
        args={[undefined, undefined, 6 * MAX_SEATS]}
        castShadow
      >
        <cylinderGeometry args={[0.115, 0.115, 0.04, 14]} />
        <meshStandardMaterial
          color="#ffcf59"
          metalness={0.78}
          roughness={0.26}
        />
      </instancedMesh>
    </group>
  );
}

/** Kept Chance cards lie face up beside their holder's cash, one per card. */
function HeldCards({ state, card }: { state: PublicState; card: KeepCard }) {
  const cards = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const texture = useMemo(() => heldCardTexture(card), [card]);
  const { invalidate } = useThree();
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    const mesh = cards.current;
    if (!mesh) return;
    const city = onCityMap(state);
    let count = 0;
    for (const player of state.players) {
      const slot = player.heldCards.indexOf(card);
      if (player.bankrupt || slot < 0) continue;
      const { rotation, scale } = reserveAnchor(player.seat, city);
      transform.position.set(
        ...reserveSpot(
          player.seat,
          -0.86 - slot * 0.14,
          (slot - 0.3) * 0.44,
          BOARD_BOTTOM + 0.008 + slot * 0.006,
          city,
        ),
      );
      transform.scale.setScalar(scale);
      transform.rotation.set(0, rotation + (slot ? -0.16 : 0.07), 0);
      transform.updateMatrix();
      mesh.setMatrixAt(count++, transform.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [state, card, transform, invalidate]);
  return (
    <instancedMesh
      ref={cards}
      args={[undefined, undefined, MAX_SEATS]}
      castShadow
    >
      <boxGeometry args={[0.36, 0.012, 0.5]} />
      <meshStandardMaterial map={texture} roughness={0.55} />
    </instancedMesh>
  );
}

/**
 * Who pays whom. `null` is the bank, unless `tile` is set: property money
 * moves between a player and that lot, not through the bank.
 */
type CashTransfer = {
  from: Seat | null;
  to: Seat | null;
  amount: number;
  tile?: number;
};

function cashTransfer(event: GameEvent): CashTransfer | null {
  switch (event.type) {
    case "SalaryPaid":
      return { from: null, to: event.seat, amount: event.amount };
    case "PropertySold":
      return {
        from: null,
        to: event.seat,
        amount: event.amount,
        tile: event.tile,
      };
    case "RentPaid":
      return {
        from: event.seat,
        to: event.owner,
        tile: event.tile,
        amount: event.amount,
      };
    case "MoneyTransferred":
      return { from: event.from, to: event.to, amount: event.amount };
    case "BoughtOut":
      return {
        from: event.seat,
        to: event.previousOwner,
        tile: event.tile,
        amount: event.amount,
      };
    case "PropertyBought":
    case "PropertyUpgraded":
      return {
        from: event.seat,
        to: null,
        amount: event.amount,
        tile: event.tile,
      };
    default:
      return null;
  }
}

/** The DOM interface zoom set by CSS media steps on large screens. */
/** Jets in flight read larger than the parked one at the airport. */
const JET_SCALE = 1.6;

function interfaceZoom() {
  const value = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--ui-zoom"),
  );
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** Picking another map keeps the old one on screen until its city is loaded. */
function HeldScene(props: SceneContentProps) {
  const map = props.config?.countryMap;
  const shown = useDeferredValue(map);
  return (
    <SceneContent
      {...props}
      config={
        props.config && shown !== map
          ? { ...props.config, countryMap: shown }
          : props.config
      }
    />
  );
}

const SceneContent = memo(function SceneContent(props: SceneContentProps) {
  const { state, preview, zoom = 1, pan, onRollAnchor, onBoardHitTest } = props;
  const isFirstPerson = !preview && props.cameraMode === "first-person";
  const fpSeat: Seat =
    props.firstPersonSeat ?? state?.pending?.seat ?? state?.activeSeat ?? 0;
  const isFirstPersonRef = useRef(isFirstPerson);
  isFirstPersonRef.current = isFirstPerson;
  const fpSeatRef = useRef(fpSeat);
  fpSeatRef.current = fpSeat;
  const fallbackLookRef = useRef<FirstPersonLook>({ ...DEFAULT_FP_LOOK });
  const fallbackInvalidateRef = useRef<(() => void) | null>(null);
  const fpLookRef = props.fpLookRef ?? fallbackLookRef;
  const fpInvalidateRef = props.fpInvalidateRef ?? fallbackInvalidateRef;
  const reducedMotion = useReducedMotion();
  const rotation = isFirstPerson
    ? DEFAULT_BOARD_ROTATION
    : (props.rotation ?? DEFAULT_BOARD_ROTATION);
  const boardConfig = state?.config ?? props.config;
  const rule = boardConfig ? boardRule(boardConfig) : "country";
  const boardSize = boardSizeOf(boardConfig);
  const countryMap = boardConfig?.countryMap ?? DEFAULT_COUNTRY_MAP;
  // Fetch a city before the island is built, so the scene suspends once.
  useCity(countryMap);
  const city = isCityMapId(countryMap);
  const board = getBoard({ boardRule: rule, boardSize });
  const dieRest = city ? CITY_DIE_REST : DIE_REST;
  const { atmosphere } = useAtmosphere();
  const chosen =
    props.saleSeat !== undefined ? props.selected : (props.picked ?? null);
  const chooser = props.pickSeat ?? state?.pending?.seat;
  const hostile = Boolean(
    state?.pending?.kind === "card-target" &&
      props.targets?.length &&
      props.targets.every((tile) => {
        const owner = getProperty(state, tile)?.owner;
        return owner != null && owner !== chooser;
      }),
  );
  const { camera, scene, size, gl, viewport } = useThree();
  const budget = useRenderBudget();
  const ambient = useAmbientMotion({
    state,
    preview,
    lowGraphics: props.lowGraphics,
  });
  // The still picture of a city paces its own shadows.
  const still = city && !props.lowGraphics;
  const shadowMap = still ? 2048 : budget.shadowMap;
  const invalidate = useShadowPacing(ambient, !still);
  const pawns = useRef<(THREE.Group | null)[]>([]);
  const dice = useRef<(THREE.Group | null)[]>([]);
  const diceMaterials = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  // One stable callback per seat and die, so memoized pieces skip renders.
  const pawnRefs = useMemo(
    () =>
      Array.from({ length: MAX_SEATS }, (_, seat) => {
        return (group: THREE.Group | null) => {
          pawns.current[seat] = group;
        };
      }),
    [],
  );
  const dieRefs = useMemo(
    () =>
      DIE_REST.map((_, index) => ({
        group: (group: THREE.Group | null) => {
          dice.current[index] = group;
        },
        material: (material: THREE.MeshStandardMaterial | null) => {
          diceMaterials.current[index] = material;
        },
      })),
    [],
  );
  const pawnStarts = useMemo(
    () =>
      Array.from({ length: MAX_SEATS }, (_, seat) =>
        pawnPosition(seat as Seat, 0, boardSize, city),
      ),
    [boardSize, city],
  );
  const score = useRef<THREE.Sprite>(null);
  const scoreTextures = useRef(new Map<string, THREE.Texture>());
  const timelines = useRef(new Map<gsap.core.Timeline, () => void>());
  const towns = useRef<TownsHandle | null>(null);
  const downtown = useRef<DowntownHandle | null>(null);
  const growth = useMemo(() => ({ tile: 0, progress: 0 }), []);
  const pulse = useRef<THREE.Mesh>(null);
  const destination = useRef<THREE.Mesh>(null);
  const destinationOutlines = useMemo(
    () => ({
      lot: outlineGeometry(lotWidth(boardSize), lotDepth(boardSize), 0.06),
      corner: outlineGeometry(lotDepth(boardSize), lotDepth(boardSize), 0.07),
    }),
    [boardSize],
  );
  useEffect(
    () => () => {
      destinationOutlines.lot.dispose();
      destinationOutlines.corner.dispose();
    },
    [destinationOutlines],
  );
  const sparks = useRef<THREE.InstancedMesh>(null);
  const sparkTransform = useMemo(() => new THREE.Object3D(), []);
  const sparkProgress = useMemo(() => ({ value: 0 }), []);
  const { locale } = useLocale();
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const gain = useRef<THREE.Sprite>(null);
  const cashFlight = useRef<THREE.Group>(null);
  // The charter carries a World Tour traveller; the greeter salutes arrivals.
  const award = useRef<THREE.Mesh>(null);
  const cup = useMemo(trophyGeometry, []);
  const gold = useMemo(goldMatcap, []);
  useEffect(
    () => () => {
      cup.dispose();
      gold.dispose();
    },
    [cup, gold],
  );
  const charter = useRef<THREE.Group>(null);
  const charterBody = useRef<THREE.Group>(null);
  const greeter = useRef<THREE.Group>(null);
  const greeterBody = useRef<THREE.Group>(null);
  const { jet } = useScenery();
  const poses = useMemo(() => Array.from({ length: MAX_SEATS }, restPose), []);
  /** The seat that just chose a World Tour destination, until it moves. */
  const boarding = useRef<Seat | null>(null);
  const cashNotes = useRef<THREE.InstancedMesh>(null);
  const cashFaces = useRef<THREE.InstancedMesh>(null);
  const cashBands = useRef<THREE.InstancedMesh>(null);
  const cashTransform = useMemo(() => new THREE.Object3D(), []);
  const cashProgress = useMemo(() => ({ value: 0 }), []);
  const cashColor = useMemo(() => new THREE.Color(), []);
  const cashTexture = useMemo(noteTexture, []);
  const dieGeometry = useMemo(
    () => new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, 0.085),
    [],
  );
  // Sprites need some picture from the start: adding the first one later would
  // compile another shader in the middle of a roll.
  const blankTexture = useMemo(() => {
    const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    texture.needsUpdate = true;
    return texture;
  }, []);
  // Stable: a new function here redraws the whole board on every React render,
  // such as the connection measurement every five seconds.
  const rendered = useRef(false);
  const warming = useRef(false);
  const markReady = useCallback(() => {
    if (rendered.current || warming.current) return;
    rendered.current = true;
    gl.domElement.dataset.sceneReady = "true";
    gl.domElement
      .closest(".canvas-layer")
      ?.setAttribute("data-scene-ready", "true");
  }, [gl]);
  useEffect(
    () => () => {
      cashTexture.dispose();
      dieGeometry.dispose();
      for (const texture of scoreTextures.current.values()) texture.dispose();
      scoreTextures.current.clear();
    },
    [cashTexture, dieGeometry],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new graphics mode or time of day brings its own shaders.
  useEffect(() => {
    if (preview) return;
    cashBands.current?.setColorAt(0, cashColor);
    warming.current = true;
    warmUpScene(gl, scene, camera, !still);
    warming.current = false;
    invalidate();
  }, [
    gl,
    scene,
    camera,
    preview,
    cashColor,
    invalidate,
    still,
    props.lowGraphics,
    atmosphere,
  ]);

  const restoreOverviewCamera = useCallback(
    (ortho: THREE.OrthographicCamera) => {
      frameBoard(
        ortho,
        size.width,
        size.height,
        Boolean(preview),
        zoom,
        pan,
        interfaceZoom(),
        rotation,
        props.strip,
        city,
      );
    },
    [size.width, size.height, preview, zoom, pan, rotation, props.strip, city],
  );

  useEffect(() => {
    if (camera instanceof THREE.OrthographicCamera)
      initializeBoardCamera(camera, city);
  }, [camera, city]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: R3F resets the orthographic frustum on DPR changes; restore the board framing.
  useEffect(() => {
    if (isFirstPerson) {
      if (onRollAnchor) {
        onRollAnchor({
          x: size.width / 2,
          y: size.height * 0.78,
        });
      }
      invalidate();
      return;
    }
    if (camera instanceof THREE.OrthographicCamera)
      frameBoard(
        camera,
        size.width,
        size.height,
        Boolean(preview),
        zoom,
        pan,
        interfaceZoom(),
        rotation,
        props.strip,
        city,
      );
    if (onRollAnchor) {
      const spot = new THREE.Vector3(...ROLL_SPOT)
        .applyQuaternion(rotation)
        .project(camera);
      onRollAnchor({
        x: ((spot.x + 1) / 2) * size.width,
        y: ((1 - spot.y) / 2) * size.height,
      });
    }
    invalidate();
  }, [
    isFirstPerson,
    camera,
    size.width,
    size.height,
    viewport.dpr,
    zoom,
    pan,
    rotation,
    props.strip,
    preview,
    invalidate,
    onRollAnchor,
    city,
  ]);

  useEffect(() => {
    if (!onBoardHitTest) return;
    onBoardHitTest((x, y) => {
      const bounds = gl.domElement.getBoundingClientRect();
      return boardScreenHit(
        camera,
        bounds.width,
        bounds.height,
        x - bounds.left,
        y - bounds.top,
        rotation,
      );
    });
    return () => onBoardHitTest(() => false);
  }, [camera, gl, onBoardHitTest, rotation]);
  useEffect(() => {
    if (preview) return;
    let moveGeneration = 0;
    let propertyEffectGeneration = 0;
    let cashEffectGeneration = 0;
    function showScore(roll: PublicState["lastRoll"]) {
      const sprite = score.current;
      if (!sprite) return;
      if (!roll) {
        sprite.visible = false;
        return;
      }
      const total = roll.dice[0] + roll.dice[1];
      const double = roll.dice[0] === roll.dice[1];
      const key = `${total}:${double}`;
      let texture = scoreTextures.current.get(key);
      if (!texture) {
        texture = scoreTexture(total, double);
        scoreTextures.current.set(key, texture);
      }
      sprite.material.map = texture;
      sprite.scale.set(0.7, 0.7, 1);
      sprite.visible = true;
    }
    function paintDice(seat: Seat | null) {
      const color = seat == null ? DICE_DEFAULT_COLOR : DICE_COLORS[seat];
      for (const material of diceMaterials.current) material?.color.set(color);
    }
    /** Outlines the space a thrown pawn is about to reach, in the roller's colour. */
    function markDestination(tile: number | null, seat: Seat) {
      const mark = destination.current;
      if (!mark) return;
      mark.visible = tile !== null;
      if (tile !== null) {
        const [x, z] = tileCenter(tile, boardSize);
        mark.geometry = isCorner(tile, boardSize)
          ? destinationOutlines.corner
          : destinationOutlines.lot;
        mark.position.set(x, LOT_TOP + 0.004, z);
        mark.rotation.set(-Math.PI / 2, 0, tileRotation(tile, boardSize));
        if (mark.material instanceof THREE.MeshBasicMaterial)
          mark.material.color.set(PLAYER_COLORS[seat]);
      }
      invalidate();
    }
    function snap(next: PublicState | null) {
      if (destination.current) destination.current.visible = false;
      if (award.current) award.current.visible = false;
      if (charter.current) charter.current.visible = false;
      if (greeter.current) greeter.current.visible = false;
      if (cashFlight.current) cashFlight.current.visible = false;
      for (const pose of poses) Object.assign(pose, restPose());
      const snapSize = next ? boardSizeOf(next.config) : boardSize;
      const rolled =
        !city || (next !== null && next.lastRoll?.seat === next.activeSeat);
      for (const player of next?.players ?? []) {
        const pawn = pawns.current[player.seat];
        if (!pawn) continue;
        pawn.position.set(
          ...pawnPosition(player.seat, player.position, snapSize, city),
        );
        pawn.scale.set(1, 1, 1);
        pawn.visible =
          !player.bankrupt &&
          (!isFirstPersonRef.current || player.seat !== fpSeatRef.current);
      }
      for (let index = 0; index < 2; index++) {
        const die = dice.current[index];
        if (!die) continue;
        const rotation = diceRotation(next?.lastRoll?.dice[index] ?? index + 1);
        die.rotation.set(rotation[0], rotation[1], rotation[2]);
        die.position.set(...dieRest[index]);
        die.visible = rolled;
      }
      paintDice(next?.lastRoll?.seat ?? null);
      showScore(rolled ? (next?.lastRoll ?? null) : null);
      towns.current?.draw(next, null);
      downtown.current?.draw(next, null);
      invalidate();
    }
    function cancel() {
      for (const pose of poses) Object.assign(pose, restPose());
      moveGeneration += 1;
      propertyEffectGeneration += 1;
      cashEffectGeneration += 1;
      for (const [timeline, done] of timelines.current) {
        timeline.kill();
        done();
      }
      timelines.current.clear();
      if (pulse.current) pulse.current.visible = false;
      if (destination.current) destination.current.visible = false;
      if (sparks.current) sparks.current.visible = false;
      if (cashFlight.current) cashFlight.current.visible = false;
      if (award.current) award.current.visible = false;
      if (charter.current) charter.current.visible = false;
      if (greeter.current) greeter.current.visible = false;
      invalidate();
    }
    function play(
      build: (timeline: gsap.core.Timeline) => void,
      context: AnimationContext,
    ) {
      return new Promise<void>((resolve) => {
        const timeline = gsap.timeline({
          paused: true,
          onUpdate: invalidate,
          onComplete: () => {
            timelines.current.delete(timeline);
            resolve();
          },
        });
        timelines.current.set(timeline, resolve);
        build(timeline);
        timeline.timeScale(context.playbackRate);
        timeline.play();
      });
    }
    /**
     * World Tour by air: the traveller boards a jet at the airport, which
     * climbs, banks across the board and drops them at the chosen space.
     * ponytail: the engine budgets a walk of `steps` tiles; a short hop gets a
     * 1.6 s minimum flight, so the view may trail the server by about a second
     * and the Director catches up. Give the engine a flight budget if it shows.
     */
    function flyCharter(
      pawn: THREE.Group,
      event: Extract<GameEvent, { type: "PlayerMoved" }>,
      steps: number,
      landed: () => void,
      context: AnimationContext,
    ) {
      const plane = charter.current;
      const body = charterBody.current;
      if (!plane || !body) return Promise.resolve(false);
      const fromX = pawn.position.x;
      const fromY = pawn.position.y;
      const fromZ = pawn.position.z;
      const [toX, toY, toZ] = pawnPosition(
        event.seat,
        event.position,
        boardSize,
        city,
      );
      const budget =
        Math.min(
          Math.abs(steps) * DECISION_TIMING.stepAnimation,
          DECISION_TIMING.walkAnimation,
        ) / 1000;
      const total = THREE.MathUtils.clamp(
        budget,
        1.6,
        DECISION_TIMING.walkAnimation / 1000,
      );
      const board = total * 0.18;
      const cruise = total * 0.64;
      const land = total - board - cruise;
      const distance = Math.hypot(toX - fromX, toZ - fromZ);
      const cruiseY = LOT_TOP + 1.1 + Math.min(1.1, distance * 0.12);
      const dx = toX - fromX;
      const dz = toZ - fromZ;
      const curve =
        (fromX * dz - fromZ * dx > 0 ? 1 : -1) *
        Math.min(0.21, 1.2 / Math.max(distance, 1));
      const progress = { t: 0 };
      const steer = () =>
        steerJet(
          plane,
          body,
          progress.t,
          fromX,
          fromY + 0.19,
          fromZ,
          dx,
          toY - fromY,
          dz,
          cruiseY - fromY - 0.19,
          curve,
        );
      const yaw = Math.atan2(-dz + 4 * dx * curve, dx + 4 * dz * curve);
      const tiny = { x: 0.01, y: 0.01, z: 0.01 };
      const full = { x: JET_SCALE, y: JET_SCALE, z: JET_SCALE };
      return play((timeline) => {
        timeline.set(plane, { visible: true }, 0);
        timeline.call(steer, [], 0);
        timeline.to(
          poses[event.seat],
          { cheer: 1, duration: board * 0.66, ease: "sine.out" },
          0,
        );
        timeline.set(poses[event.seat], { cheer: 0 }, board);
        timeline.fromTo(
          plane.scale,
          tiny,
          { ...full, duration: board, ease: "back.out(2)" },
          0,
        );
        // The passenger shrinks into the cabin.
        timeline.to(
          pawn.scale,
          { ...tiny, duration: board * 0.8, ease: "power2.in" },
          board * 0.2,
        );
        timeline.to(
          progress,
          { t: 1, duration: cruise, ease: "sine.inOut", onUpdate: steer },
          board,
        );
        const arrive = board + cruise;
        timeline.set(pawn.position, { x: toX, y: toY, z: toZ }, arrive);
        timeline.call(landed, [], arrive);
        timeline.to(
          pawn.scale,
          { x: 1, y: 1, z: 1, duration: land * 0.8, ease: "back.out(2.4)" },
          arrive,
        );
        timeline.to(
          body.rotation,
          { z: 0.43, duration: land, ease: "sine.out" },
          arrive,
        );
        // The jet climbs away and fades into the distance.
        timeline.to(
          plane.position,
          {
            x: toX + Math.cos(yaw) * 1.2,
            y: cruiseY,
            z: toZ - Math.sin(yaw) * 1.2,
            duration: land,
            ease: "power2.in",
          },
          arrive,
        );
        timeline.to(
          plane.scale,
          { ...tiny, duration: land, ease: "power2.in" },
          arrive,
        );
        timeline.set(plane, { visible: false }, total);
      }, context).then(() => true);
    }
    /** A jet swoops low over the airport and rocks its wings for a new arrival. */
    function greetArrival(tile: number, context: AnimationContext) {
      const plane = greeter.current;
      const body = greeterBody.current;
      if (!plane || !body) return;
      const [cx, cz] = tileCenter(tile, boardSize);
      const length = Math.hypot(cx, cz) || 1;
      const outX = cx / length;
      const outZ = cz / length;
      // Fly across the corner, from one side of the board to the other.
      const acrossX = -outZ;
      const acrossZ = outX;
      const duration = 2.4;
      void play((timeline) => {
        timeline.set(plane, { visible: true }, 0);
        const progress = { t: 0 };
        const update = () => {
          const t = progress.t;
          steerJet(
            plane,
            body,
            t,
            cx + acrossX * 3 + outX,
            LOT_TOP + 1.95,
            cz + acrossZ * 3 + outZ,
            -6 * acrossX,
            0,
            -6 * acrossZ,
            -0.98,
            -0.14,
          );
          body.rotation.x +=
            0.31 * Math.sin(5 * Math.PI * t) * Math.sin(Math.PI * t);
          plane.scale.setScalar(JET_SCALE * Math.min(1, t * 6, (1 - t) * 6));
        };
        timeline.call(update, [], 0);
        timeline.to(
          progress,
          { t: 1, duration, ease: "none", onUpdate: update },
          0,
        );
        timeline.set(plane, { visible: false }, duration);
      }, context);
    }
    /** A "+400K" that floats up from a tile and fades when money is gained there. */
    async function showGain(
      tile: number,
      amount: number,
      context: AnimationContext,
    ) {
      const sprite = gain.current;
      if (!sprite) return;
      const text = `+${boardAmount(amount, localeRef.current)}`;
      const key = `gain:${text}`;
      let texture = scoreTextures.current.get(key);
      if (!texture) {
        texture = gainTexture(text);
        scoreTextures.current.set(key, texture);
      }
      const [x, z] = tileCenter(tile, boardSize);
      sprite.material.map = texture;
      sprite.material.opacity = 0;
      sprite.position.set(x, LOT_TOP + 0.9, z);
      sprite.scale.set(1.4, 0.47, 1);
      sprite.visible = true;
      await play((timeline) => {
        timeline.to(sprite.material, { opacity: 1, duration: 0.12 }, 0);
        timeline.to(
          sprite.position,
          { y: LOT_TOP + 2.3, duration: 1.4, ease: "power1.out" },
          0,
        );
        timeline.to(
          sprite.material,
          { opacity: 0, duration: 0.7, ease: "power1.in" },
          0.7,
        );
      }, context);
      sprite.visible = false;
      invalidate();
    }
    /** Confetti flies out of a lot as `sparkProgress` runs from 0 to 1. */
    function drawSparks(x: number, z: number, spread = 0.45, lift = 0.6) {
      const burst = sparks.current;
      if (!burst) return;
      const progress = sparkProgress.value;
      for (let index = 0; index < SPARKS; index++) {
        // Three staggered crowns, each flying a little farther and lower.
        const crown = index % 3;
        const angle = (index * Math.PI * 2) / SPARKS;
        const radius = 0.16 + progress * spread * (0.7 + crown * 0.3);
        sparkTransform.position.set(
          x + Math.cos(angle) * radius,
          LOT_TOP +
            0.1 +
            Math.sin(progress * Math.PI) * lift * (1.3 - crown * 0.3),
          z + Math.sin(angle) * radius,
        );
        sparkTransform.rotation.set(progress * Math.PI, angle, Math.PI / 4);
        sparkTransform.scale.setScalar(0.08 * (1 - progress));
        sparkTransform.updateMatrix();
        burst.setMatrixAt(index, sparkTransform.matrix);
      }
      burst.instanceMatrix.needsUpdate = true;
    }
    function paintEffect(ringColor: string, sparkColor: string) {
      const ring = pulse.current;
      const burst = sparks.current;
      if (ring?.material instanceof THREE.MeshBasicMaterial)
        ring.material.color.set(ringColor);
      if (burst?.material instanceof THREE.MeshBasicMaterial)
        burst.material.color.set(sparkColor);
    }
    /** A ring and a spark burst on one lot, where a card's effect lands. */
    async function flash(
      tile: number,
      ringColor: string,
      sparkColor: string,
      hold: number,
      context: AnimationContext,
    ) {
      const ring = pulse.current;
      const burst = sparks.current;
      if (!ring || !burst) return;
      const effectGeneration = ++propertyEffectGeneration;
      const [x, z] = tileCenter(tile, boardSize);
      ring.position.set(x, LOT_TOP + 0.03, z);
      paintEffect(ringColor, sparkColor);
      ring.visible = burst.visible = true;
      await play((timeline) => {
        timeline.fromTo(
          ring.scale,
          { x: 0.1, y: 0.1, z: 0.1 },
          { x: 1.3, y: 1.3, z: 1.3, duration: 0.5, ease: "power2.out" },
        );
        timeline.fromTo(
          sparkProgress,
          { value: 0 },
          {
            value: 1,
            duration: 0.5,
            ease: "power2.out",
            onUpdate: () => drawSparks(x, z),
          },
          0,
        );
        timeline.set({}, {}, hold);
      }, context);
      if (effectGeneration === propertyEffectGeneration) {
        ring.visible = burst.visible = false;
        invalidate();
      }
    }
    async function animateCash(
      transfer: CashTransfer | null,
      context: AnimationContext,
    ) {
      const flight = cashFlight.current;
      const notes = cashNotes.current;
      const faces = cashFaces.current;
      const bands = cashBands.current;
      if (
        !transfer ||
        transfer.amount <= 0 ||
        !flight ||
        !notes ||
        !faces ||
        !bands
      )
        return true;
      const generation = ++cashEffectGeneration;
      const lot = transfer.tile;
      const reserve = (
        seat: Seat | null,
      ): readonly [number, number, number] => {
        if (seat !== null)
          return reserveSpot(seat, 0, 0, BOARD_BOTTOM + 0.2, city);
        if (lot === undefined) return bankPosition(boardSize);
        const [x, z] = tileCenter(lot, boardSize);
        return [x, LOT_TOP + 0.12, z];
      };
      const from = reserve(transfer.from);
      const to = reserve(transfer.to);
      const count = Math.min(
        CASH_TRANSFER_BUNDLES,
        1 + Math.floor(Math.log10(1 + transfer.amount / 10_000)),
      );
      const identity = transfer.to ?? transfer.from;
      cashColor.set(identity === null ? "#ffcf59" : PLAYER_COLORS[identity]);
      notes.count = faces.count = bands.count = count;
      for (let index = 0; index < count; index++)
        bands.setColorAt(index, cashColor);
      if (bands.instanceColor) bands.instanceColor.needsUpdate = true;
      const updateCash = () => {
        for (let index = 0; index < count; index++) {
          const progress = THREE.MathUtils.clamp(
            (cashProgress.value - index * 0.1) / (1 - (count - 1) * 0.1),
            0,
            1,
          );
          const arc = Math.sin(progress * Math.PI);
          cashTransform.position.set(
            from[0] + (to[0] - from[0]) * progress,
            from[1] + 0.42 + (to[1] - from[1]) * progress + arc * 1.35,
            from[2] + (to[2] - from[2]) * progress,
          );
          cashTransform.rotation.set(
            arc * 0.22,
            progress * Math.PI + index * 0.3,
            0,
          );
          cashTransform.scale.setScalar(0.72 + arc * 0.28);
          cashTransform.updateMatrix();
          notes.setMatrixAt(index, cashTransform.matrix);
          bands.setMatrixAt(index, cashTransform.matrix);
          cashTransform.position.y += 0.066 * cashTransform.scale.y;
          cashTransform.updateMatrix();
          faces.setMatrixAt(index, cashTransform.matrix);
        }
        notes.instanceMatrix.needsUpdate = true;
        faces.instanceMatrix.needsUpdate = true;
        bands.instanceMatrix.needsUpdate = true;
      };
      cashProgress.value = 0;
      updateCash();
      flight.visible = true;
      await play((timeline) => {
        timeline.to(cashProgress, {
          value: 1,
          duration: DECISION_TIMING.moneyAnimation / 1000,
          ease: "power1.inOut",
          onUpdate: updateCash,
        });
      }, context);
      // State recovery can resolve an older timeline after a newer one began.
      if (generation !== cashEffectGeneration) return false;
      flight.visible = false;
      invalidate();
      return true;
    }
    return director.register({
      snap,
      cancel,
      animate: async (event, context) => {
        // Choosing a destination closes the World Tour offer without a roll;
        // a roll instead sends the dice first.
        if (event.type === "TravelOptionChanged")
          boarding.current = event.available ? null : event.seat;
        if (event.type === "DiceRolled") boarding.current = null;
        if (context.reducedMotion) {
          snap(context.next);
          return;
        }
        if (!(await animateCash(cashTransfer(event), context))) return;
        // The outline of the space ahead stays through the walk and the
        // decision that opens there; any later event clears it.
        if (
          event.type !== "DiceRolled" &&
          event.type !== "PlayerMoved" &&
          event.type !== "SalaryPaid" &&
          event.type !== "TurnPhaseChanged" &&
          event.type !== "DecisionOpened"
        )
          markDestination(null, 0);
        // In a city the dice leave with the turn, so the park stands clear.
        if (city && event.type === "TurnAdvanced") {
          for (const die of dice.current) if (die) die.visible = false;
          showScore(null);
        }
        if (event.type === "DiceRolled") {
          markDestination(null, event.seat);
          const arrival = context.upcoming.find(
            (upcoming) =>
              upcoming.type === "PlayerMoved" && upcoming.seat === event.seat,
          );
          // The roller shakes the dice on their side of the board, throws
          // them high across the lawn, lets them settle, then shows the total.
          const { inward } = sideFrame(event.seat % 4);
          const budget = DECISION_TIMING.diceAnimation / 1000;
          const shake = 0.22;
          const throwTime = budget * 0.62;
          const reveal = shake + throwTime + 0.06;
          paintDice(event.seat);
          const sprite = score.current;
          if (sprite) sprite.visible = false;
          await play((timeline) => {
            for (let index = 0; index < 2; index++) {
              const die = dice.current[index];
              if (!die) continue;
              const rest = dieRest[index];
              die.visible = true;
              const target = diceRotation(event.dice[index]);
              const start = shake + index * 0.07;
              const fromX = rest[0] - inward[0] * (city ? 1.4 : 2.6);
              const fromZ = rest[2] - inward[1] * (city ? 1.4 : 2.6);
              timeline.set(
                die.position,
                { x: fromX, y: rest[1] + 0.55, z: fromZ },
                0,
              );
              timeline.set(die.rotation, { x: 0.3, y: index, z: -0.2 }, 0);
              timeline.to(
                die.rotation,
                {
                  keyframes: [
                    { z: 0.25, duration: shake / 3 },
                    { z: -0.25, duration: shake / 3 },
                    { z: 0, duration: shake / 3 },
                  ],
                  ease: "sine.inOut",
                },
                0,
              );
              timeline.to(
                die.position,
                {
                  x: rest[0],
                  z: rest[2],
                  duration: throwTime,
                  ease: "power3.out",
                },
                start,
              );
              timeline.to(
                die.position,
                {
                  keyframes: [
                    {
                      y: rest[1] + 2.1,
                      duration: throwTime * 0.3,
                      ease: "power2.out",
                    },
                    {
                      y: rest[1],
                      duration: throwTime * 0.7,
                      ease: "bounce.out",
                    },
                  ],
                },
                start,
              );
              timeline.to(
                die.rotation,
                {
                  x: target[0] + Math.PI * 6,
                  y: target[1] + Math.PI * 4,
                  z: target[2] + Math.PI * 4,
                  duration: throwTime,
                  ease: "power3.out",
                },
                start,
              );
            }
            if (arrival?.type === "PlayerMoved")
              timeline.call(
                () => markDestination(arrival.position, event.seat),
                [],
                reveal,
              );
            if (sprite) {
              timeline.call(
                () => showScore({ seat: event.seat, dice: event.dice }),
                [],
                reveal,
              );
              timeline.fromTo(
                sprite.scale,
                { x: 0.2, y: 0.2 },
                {
                  x: 0.7,
                  y: 0.7,
                  duration: 0.3,
                  ease: "back.out(2.6)",
                  immediateRender: false,
                },
                reveal,
              );
            }
            // Hold the total long enough to read before the pawn sets off.
            timeline.set({}, {}, budget);
          }, context);
        } else if (event.type === "ChampionshipChanged") {
          const prize = award.current;
          if (!prize) return;
          prize.visible = false;
          if (!event.host) return;
          const { tile } = event.host;
          const [x, z] = tilePoint(
            tile,
            0,
            buildingBandZ(tile, boardSize),
            boardSize,
          );
          const owner = getProperty(context.next, tile)?.owner;
          const pose = owner == null ? null : poses[owner];
          // This event has no decision budget. Play alongside the next turn,
          // under the same Director clock and cancellation as the greeting jet.
          void play((timeline) => {
            timeline.set(prize, { visible: true }, 0);
            const [cupX, cupY, cupZ] = fitCorner(16, boardSize, [
              STADIUM_ANCHOR[0],
              LOT_TOP + 0.19,
              STADIUM_ANCHOR[2],
            ]);
            timeline.fromTo(
              prize.position,
              { x: cupX, y: cupY, z: cupZ },
              { x, z, duration: 0.87, ease: "sine.inOut" },
              0,
            );
            timeline.to(
              prize.position,
              { y: LOT_TOP + 1.6, duration: 0.46, ease: "power1.out" },
              0,
            );
            timeline.to(
              prize.position,
              { y: LOT_TOP + 0.74, duration: 0.41, ease: "power1.in" },
              0.46,
            );
            timeline.fromTo(
              prize.rotation,
              { y: Math.PI / 4 },
              { y: Math.PI * 2.25, duration: 0.88, ease: "power1.inOut" },
              0,
            );
            timeline.fromTo(
              prize.scale,
              { x: 0.1, y: 0.1, z: 0.1 },
              {
                x: 1.55,
                y: 1.55,
                z: 1.55,
                duration: 0.38,
                ease: "back.out(1.4)",
              },
              0,
            );
            timeline.to(
              prize.scale,
              { x: 0, y: 0, z: 0, duration: 0.2, ease: "power2.in" },
              0.83,
            );
            if (pose)
              timeline.to(
                pose,
                {
                  cheer: 1,
                  duration: 0.29,
                  repeat: 1,
                  yoyo: true,
                  ease: "sine.inOut",
                },
                0.28,
              );
            timeline.set(prize, { visible: false }, 1.03);
          }, context);
        } else if (event.type === "PlayerMoved") {
          const generation = moveGeneration;
          const pawn = pawns.current[event.seat];
          if (!pawn) return;
          const before = context.previous?.players.find(
            (player) => player.seat === event.seat,
          );
          const from = event.from ?? before?.position ?? 0;
          const steps =
            event.steps ?? (event.position - from + boardSize) % boardSize;
          // The salary is paid the moment the pawn reaches Start, not when
          // the walk ends.
          const pending: Promise<unknown>[] = [];
          let paid = false;
          const paySalary = () => {
            const salary = context.salary;
            if (!salary || paid) return;
            paid = true;
            salary.settle();
            pending.push(
              animateCash(cashTransfer(salary.event), context),
              showGain(0, salary.event.amount, context),
            );
          };
          const tourTile = getBoard(context.next.config).findIndex(
            (tile) => tile.kind === "world-tour",
          );
          const flying =
            boarding.current === event.seat &&
            from === tourTile &&
            event.position !== tourTile;
          boarding.current = null;
          if (
            flying &&
            (await flyCharter(pawn, event, steps, paySalary, context))
          ) {
            await Promise.all(pending);
            return;
          }
          await play((timeline) => {
            const { path, startIndex } = walkingPath(
              event.seat,
              from,
              event.position,
              boardSize,
              steps,
              city,
            );
            const duration =
              steps === 0
                ? DECISION_TIMING.jumpAnimation
                : Math.min(
                    DECISION_TIMING.stepAnimation * path.length,
                    DECISION_TIMING.walkAnimation,
                  );
            walkRoute(
              timeline,
              pawn.position,
              poses[event.seat],
              path,
              duration / 1000,
              startIndex,
              paySalary,
            );
          }, context);
          if (generation !== moveGeneration) return;
          paySalary();
          if (event.position === tourTile) greetArrival(tourTile, context);
          await Promise.all(pending);
        } else if (
          event.type === "SentToIsland" ||
          event.type === "PlayerBankrupt"
        ) {
          const pawn = pawns.current[event.seat];
          if (!pawn) return;
          if (event.type === "PlayerBankrupt")
            await play((timeline) => {
              timeline.to(pawn.scale, {
                y: 0,
                x: 0.1,
                z: 0.1,
                duration: 0.45,
                ease: "power2.in",
              });
            }, context);
          else {
            const before = context.previous?.players.find(
              (p) => p.seat === event.seat,
            );
            const after = context.next.players.find(
              (p) => p.seat === event.seat,
            );
            if (!before || !after) return snap(context.next);
            const { path } = walkingPath(
              event.seat,
              before.position,
              after.position,
              boardSize,
              0,
              city,
            );
            await play((timeline) => {
              walkRoute(
                timeline,
                pawn.position,
                poses[event.seat],
                path,
                DECISION_TIMING.islandAnimation / 1000,
              );
            }, context);
          }
        } else if (
          event.type === "PropertyBought" ||
          event.type === "PropertyUpgraded" ||
          event.type === "BoughtOut"
        ) {
          const ring = pulse.current;
          if (!ring) return;
          const effectGeneration = ++propertyEffectGeneration;
          const [x, z] = tileCenter(event.tile, boardSize);
          ring.position.set(x, LOT_TOP + 0.03, z);
          const owner = getProperty(context.next, event.tile)?.owner;
          paintEffect(
            owner == null ? "#ffda72" : PLAYER_COLORS[owner],
            "#ffcf59",
          );
          ring.visible = true;
          const burst = sparks.current;
          if (burst) burst.visible = true;
          const updateSparks = () => drawSparks(x, z);
          const before = context.previous
            ? getProperty(context.previous, event.tile)
            : null;
          const after = getProperty(context.next, event.tile);
          // New houses rise one after another on their plot, a beach raises
          // its bungalow the moment it is taken, and bare land its flag; the
          // view shows the next state on this tile while it is being built.
          const builds =
            getBoard(context.next.config)[event.tile].kind === "resort"
              ? after?.owner != null
              : event.type !== "BoughtOut" &&
                getBoard(context.next.config)[event.tile].kind === "city" &&
                ((after?.level ?? 0) > (before?.level ?? 0) ||
                  (before?.owner == null && after?.owner != null));
          // The town plot answers every change of owner or level.
          const rebuilds =
            before?.owner !== after?.owner || before?.level !== after?.level;
          const drawGrowth = () => {
            if (builds) towns.current?.draw(context.next, growth);
            if (rebuilds) downtown.current?.draw(context.next, growth);
          };
          growth.tile = event.tile;
          growth.progress = 0;
          drawGrowth();
          const budget = DECISION_TIMING.propertyAnimation / 1000;
          await play((timeline) => {
            timeline.fromTo(
              ring.scale,
              { x: 0.1, y: 0.1, z: 0.1 },
              { x: 1.3, y: 1.3, z: 1.3, duration: 0.55, ease: "power2.out" },
            );
            if (builds || rebuilds)
              timeline.to(
                growth,
                {
                  progress: 1,
                  duration: budget * 0.85,
                  ease: "none",
                  onUpdate: drawGrowth,
                },
                0.1,
              );
            timeline.fromTo(
              sparkProgress,
              { value: 0 },
              {
                value: 1,
                duration: 0.6,
                ease: "power2.out",
                onUpdate: updateSparks,
              },
              builds ? 0.35 : 0,
            );
            timeline.set({}, {}, budget);
          }, context);
          // A cancelled handler may resume after the next effect has started.
          if (effectGeneration === propertyEffectGeneration) {
            ring.visible = false;
            if (burst) burst.visible = false;
            invalidate();
          }
        } else if (event.type === "PropertyDowngraded") {
          // Earthquake: the city shakes on its lot, sinks into a cloud of
          // dust, then whatever still stands rises again. The roofs keep the
          // owner's colour, so everyone sees whose city was hit.
          const ring = pulse.current;
          const burst = sparks.current;
          if (!ring || !burst) return;
          const effectGeneration = ++propertyEffectGeneration;
          const [x, z] = tileCenter(event.tile, boardSize);
          const wreck = { tile: event.tile, progress: 1, shake: 0, time: 0 };
          const drawWreck = () =>
            towns.current?.draw(context.previous ?? context.next, wreck);
          const drawRemains = () => towns.current?.draw(context.next, growth);
          ring.position.set(x, LOT_TOP + 0.03, z);
          paintEffect("#e5533d", "#b9a58b");
          ring.visible = true;
          drawWreck();
          await play((timeline) => {
            timeline.fromTo(
              ring.scale,
              { x: 0.1, y: 0.1, z: 0.1 },
              { x: 1.4, y: 1.4, z: 1.4, duration: 0.7, ease: "power2.out" },
            );
            timeline.to(
              wreck,
              {
                time: 1,
                duration: 0.8,
                ease: "none",
                onUpdate: () => {
                  wreck.shake =
                    Math.sin(wreck.time * Math.PI * 12) *
                    0.06 *
                    (1 - wreck.time);
                  drawWreck();
                },
              },
              0,
            );
            timeline.call(
              () => {
                burst.visible = true;
              },
              [],
              0.8,
            );
            timeline.to(
              wreck,
              {
                progress: 0,
                duration: 0.6,
                ease: "power2.in",
                onUpdate: drawWreck,
              },
              0.8,
            );
            timeline.fromTo(
              sparkProgress,
              { value: 0 },
              {
                value: 1,
                duration: 0.9,
                ease: "power2.out",
                onUpdate: () => drawSparks(x, z, 0.6, 0.3),
              },
              0.8,
            );
            timeline.call(
              () => {
                growth.tile = event.tile;
                growth.progress = 0;
                drawRemains();
              },
              [],
              1.45,
            );
            timeline.to(
              growth,
              {
                progress: 1,
                duration: 0.5,
                ease: "none",
                onUpdate: drawRemains,
              },
              1.45,
            );
            timeline.set({}, {}, DECISION_TIMING.wreckAnimation / 1000);
          }, context);
          if (effectGeneration === propertyEffectGeneration) {
            ring.visible = burst.visible = false;
            invalidate();
          }
        } else if (
          event.type === "ShieldRaised" ||
          event.type === "ShieldBroken"
        ) {
          await flash(
            event.tile,
            "#5cb4e6",
            event.type === "ShieldRaised" ? "#ffffff" : "#bfe3f7",
            DECISION_TIMING.propertyAnimation / 1000,
            context,
          );
        } else if (event.type === "PropertyGiven") {
          towns.current?.draw(context.next, null);
          await flash(
            event.tile,
            PLAYER_COLORS[event.to],
            "#ffcf59",
            DECISION_TIMING.propertyAnimation / 1000,
            context,
          );
        } else if (event.type === "PowerCut") {
          await flash(
            event.tile,
            "#24435a",
            "#ffd35c",
            DECISION_TIMING.propertyAnimation / 1000,
            context,
          );
        } else if (event.type === "PropertiesSwapped") {
          // Both cities change roofs at once; a ring in each new owner's
          // colour marks one lot after the other.
          towns.current?.draw(context.next, null);
          const half = DECISION_TIMING.propertyAnimation / 2000;
          await flash(
            event.tile,
            PLAYER_COLORS[event.otherSeat],
            "#ffcf59",
            half,
            context,
          );
          await flash(
            event.otherTile,
            PLAYER_COLORS[event.seat],
            "#ffcf59",
            half,
            context,
          );
        }
      },
    });
  }, [
    preview,
    invalidate,
    growth,
    sparkProgress,
    sparkTransform,
    cashProgress,
    cashTransform,
    cashColor,
    destinationOutlines,
    poses,
    boardSize,
    city,
    dieRest,
  ]);

  const previewCount = Math.min(8, Math.max(2, boardConfig?.maxPlayers ?? 4));
  const seatsToRender: readonly Seat[] =
    state && !preview
      ? state.players.map((player) => player.seat)
      : (Array.from({ length: previewCount }, (_, index) => index) as Seat[]);

  useEffect(() => {
    void countryMap;
    void atmosphere;
    void previewCount;
    void boardSize;
    if (state || preview) invalidate();
  }, [
    state,
    preview,
    countryMap,
    atmosphere,
    previewCount,
    boardSize,
    invalidate,
  ]);
  useEffect(() => {
    gl.setClearColor("#000000", 0);
  }, [gl]);

  const lighting =
    atmosphere === "night"
      ? {
          ambient: 0.28,
          hemi: ["#5482c4", "#1b2840", 0.58] as [string, string, number],
          keyPos: [-7, 9.5, 5] as [number, number, number],
          keyColor: "#a8d2ff",
          keyIntensity: 1.3,
          rimPos: [8, 6, -8] as [number, number, number],
          rimColor: "#6da9ff",
          rimIntensity: 0.65,
        }
      : atmosphere === "sunset"
        ? {
            ambient: 0.42,
            hemi: ["#ffc79e", "#6b4858", 0.68] as [string, string, number],
            keyPos: [-10, 7.5, 6] as [number, number, number],
            keyColor: "#ffad5c",
            keyIntensity: 2.25,
            rimPos: [8, 5.5, -7] as [number, number, number],
            rimColor: "#c896f5",
            rimIntensity: 0.62,
          }
        : city
          ? {
              // The sun of the city designs. Their open sky is the environment
              // map; low graphics has none, so a hemisphere stands in for it.
              ambient: 0,
              hemi: ["#ced9e8", "#a39b8f", props.lowGraphics ? 2.9 : 0] as [
                string,
                string,
                number,
              ],
              keyPos: [-5.04, 12.6, 7.44] as [number, number, number],
              keyColor: "#fff0d8",
              keyIntensity: 2.75,
              rimPos: [9, 6, -8.5] as [number, number, number],
              rimColor: "#a6deff",
              rimIntensity: 0,
            }
          : {
              ambient: 0.42,
              // Warm sky over a cool bounce: shaded sides turn periwinkle.
              hemi: ["#fff1dc", "#8ba0e6", 0.86] as [string, string, number],
              keyPos: [-9.5, 11.2, 5.5] as [number, number, number],
              keyColor: "#ffeccb",
              keyIntensity: 2.2,
              rimPos: [9, 6, -8.5] as [number, number, number],
              rimColor: "#a6deff",
              rimIntensity: 0.6,
            };

  return (
    <>
      <SceneEnvironment
        atmosphere={atmosphere}
        lowGraphics={props.lowGraphics}
        city={city}
      />
      {still && <ContactShade />}
      <ambientLight intensity={lighting.ambient} />
      <hemisphereLight args={lighting.hemi} />
      <directionalLight
        key={shadowMap}
        position={lighting.keyPos}
        intensity={lighting.keyIntensity}
        color={lighting.keyColor}
        castShadow={!props.lowGraphics}
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-camera-left={-13.5}
        shadow-camera-right={13.5}
        shadow-camera-top={13.5}
        shadow-camera-bottom={-13.5}
        shadow-normalBias={0.018}
        shadow-camera-far={city ? 0.5 + SHADOW_DEPTH : 500}
        shadow-bias={city ? -0.002 : -0.00022}
        shadow-radius={city ? 6 : 3}
      />
      <directionalLight
        position={lighting.rimPos}
        intensity={lighting.rimIntensity}
        color={lighting.rimColor}
      />
      {atmosphere === "night" && (
        <pointLight
          position={[0, 5.5, 0]}
          intensity={18}
          distance={18}
          decay={2}
          color="#ffd78c"
        />
      )}
      {isFirstPerson ? (
        <FirstPersonSkyDome atmosphere={atmosphere} countryMap={countryMap} />
      ) : countryMap === "saigon" || city ? null : (
        <SkyBackdrop
          countryMap={countryMap}
          atmosphere={atmosphere}
          animated={ambient}
          lowGraphics={props.lowGraphics}
        />
      )}
      <FirstPersonRig
        active={isFirstPerson}
        seat={fpSeat}
        state={state}
        boardSize={boardSize}
        city={city}
        pawns={pawns}
        lookRef={fpLookRef}
        reducedMotion={reducedMotion}
        onRestoreOverview={restoreOverviewCamera}
        onInvalidateRef={fpInvalidateRef}
      />
      <group name="board-user-view" quaternion={rotation}>
        <IslandSurround
          countryMap={countryMap}
          atmosphere={atmosphere}
          players={preview ? 0 : state?.players.length}
          animated={ambient}
          lowGraphics={props.lowGraphics}
        />
        {city ? (
          <CityBase boardSize={boardSize} onRendered={markReady} />
        ) : (
          <BoardBase
            boardRule={rule}
            boardSize={boardSize}
            countryMap={countryMap}
            onRendered={markReady}
          />
        )}
        {!preview && state && <CashReserves state={state} />}
        {!preview &&
          state &&
          KEEP_CARDS.map((card) => (
            <HeldCards key={card} state={state} card={card} />
          ))}
        <BoardTiles {...props} atmosphere={atmosphere} />
        <TileFocus {...props} />
        {!preview && props.targets && (
          <PickHighlights
            key={props.pickKey}
            targets={props.targets}
            picked={
              chosen != null && props.targets.includes(chosen) ? chosen : null
            }
            color={
              hostile
                ? TARGET_RED
                : PLAYER_COLORS[props.pickSeat ?? state?.pending?.seat ?? 0]
            }
            hostile={hostile}
            boardSize={boardSize}
            animated={ambient}
          />
        )}
        <Towns
          state={state}
          config={boardConfig}
          preview={preview}
          atmosphere={atmosphere}
          handle={towns}
        />
        {isCityMapId(countryMap) ? (
          <>
            <CityBoard
              map={countryMap}
              board={board}
              boardSize={boardSize}
              atmosphere={atmosphere}
              pawns={pawns}
            />
            <CityLabels
              board={board}
              boardRule={rule}
              boardSize={boardSize}
              countryMap={countryMap}
            />
          </>
        ) : (
          <>
            {/* The town is laid out on a fixed lawn and grows to fill this one. */}
            <group scale={townScale(boardSize)}>
              <Downtown
                state={state}
                config={boardConfig}
                preview={preview}
                animated={ambient}
                atmosphere={atmosphere}
                handle={downtown}
              />
            </group>
            <SpecialTileProps
              boardRule={rule}
              boardSize={boardSize}
              animated={ambient}
            />
            <CenterCardDecks animated={ambient} />
            <Coast
              boardRule={rule}
              boardSize={boardSize}
              animated={ambient}
              showWater={ambient && props.targets == null}
            />
            <Landmarks
              boardRule={rule}
              boardSize={boardSize}
              countryMap={countryMap}
              atmosphere={atmosphere}
              state={state}
              animated={ambient}
              lowGraphics={props.lowGraphics}
            />
          </>
        )}
        <FestivalMarkers state={state} animated={ambient} />
        <FestivalParty state={state} animated={ambient} />
        {!preview && <HousePlates state={state} />}
        {!preview && <ShieldMarkers state={state} />}
        {seatsToRender.map((seat) => (
          <MonopolyToken
            key={seat}
            seat={seat}
            pose={poses[seat]}
            initialPosition={pawnStarts[seat]}
            animated={ambient}
            active={
              !preview &&
              state?.status === "active" &&
              (state.pending?.seat ?? state.activeSeat) === seat
            }
            groupRef={pawnRefs[seat]}
          />
        ))}
        {dieRest.map((position, index) => (
          <Die
            key={position.join(",")}
            position={position}
            scale={city ? CITY_DIE_SCALE : DIE_SCALE}
            geometry={dieGeometry}
            groupRef={dieRefs[index].group}
            materialRef={dieRefs[index].material}
          />
        ))}
        <sprite
          ref={score}
          visible={false}
          position={
            city ? [1.52, CITY_DIE_Y + 0.8, 1.52] : [0, DIE_REST_Y + 1.15, 0]
          }
          scale={[0.7, 0.7, 1]}
          renderOrder={5}
        >
          <spriteMaterial
            map={blankTexture}
            depthTest={false}
            transparent
            toneMapped={false}
          />
        </sprite>
        <mesh
          ref={destination}
          visible={false}
          geometry={destinationOutlines.lot}
          renderOrder={2}
        >
          <meshBasicMaterial color="#e8a321" toneMapped={false} />
        </mesh>
        <sprite ref={gain} visible={false} renderOrder={6}>
          <spriteMaterial
            map={blankTexture}
            depthTest={false}
            transparent
            toneMapped={false}
          />
        </sprite>
        <mesh ref={pulse} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.5, 28]} />
          <meshBasicMaterial
            color="#ffda72"
            transparent
            opacity={0.85}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <instancedMesh
          ref={sparks}
          visible={false}
          args={[undefined, undefined, SPARKS]}
          frustumCulled={false}
        >
          <boxGeometry />
          <meshBasicMaterial color="#ffcf59" toneMapped={false} />
        </instancedMesh>
        <group ref={cashFlight} visible={false}>
          <instancedMesh
            ref={cashNotes}
            args={[undefined, undefined, CASH_TRANSFER_BUNDLES]}
            frustumCulled={false}
            castShadow
          >
            <boxGeometry args={[0.94, 0.12, 0.48]} />
            <meshStandardMaterial color="#dae4bd" roughness={0.85} />
          </instancedMesh>
          <instancedMesh
            ref={cashFaces}
            args={[undefined, undefined, CASH_TRANSFER_BUNDLES]}
            frustumCulled={false}
          >
            <boxGeometry args={[0.95, 0.012, 0.49]} />
            <meshStandardMaterial map={cashTexture} roughness={0.9} />
          </instancedMesh>
          <instancedMesh
            ref={cashBands}
            args={[undefined, undefined, CASH_TRANSFER_BUNDLES]}
            frustumCulled={false}
          >
            <boxGeometry args={[0.16, 0.145, 0.51]} />
            <meshStandardMaterial roughness={0.7} />
          </instancedMesh>
        </group>
        {(
          [
            ["charter", charter, charterBody],
            ["greeter", greeter, greeterBody],
          ] as const
        ).map(([name, outer, inner]) => (
          <group key={name} ref={outer} visible={false}>
            <group ref={inner}>
              <mesh geometry={jet} castShadow>
                <meshStandardMaterial
                  vertexColors
                  roughness={0.3}
                  metalness={0.2}
                />
              </mesh>
            </group>
          </group>
        ))}
        <mesh ref={award} geometry={cup} visible={false}>
          <meshMatcapMaterial matcap={gold} side={THREE.DoubleSide} />
        </mesh>
        <FrameMonitor />
      </group>
    </>
  );
});

function FrameMonitor() {
  const counters = useRef({ frames: 0, started: 0 });
  useFrame(({ clock, gl }) => {
    counters.current.frames += 1;
    const elapsed = clock.elapsedTime - counters.current.started;
    if (elapsed < 0.5) return;
    const target = document.getElementById("frame-monitor");
    if (target)
      target.textContent = `${Math.round(counters.current.frames / elapsed)} FPS · ${gl.info.render.calls} ${translate("appels", "draws", "lượt vẽ")}`;
    counters.current.frames = 0;
    counters.current.started = clock.elapsedTime;
  });
  return null;
}

// Quotes live on the actual lots, so mouse and keyboard choose the same city.
// The projection uses the scene's fixed camera and framing, including user zoom.
function SaleLabels({
  state,
  selected,
  onSelect,
  saleSeat,
  saleBlocked,
  zoom = 1,
  pan,
  rotation = DEFAULT_BOARD_ROTATION,
  strip,
  width,
  height,
}: BoardProps & { width: number; height: number }) {
  const { t } = useLocale();
  const targets = saleTargets(state, saleSeat);
  const boardSize = boardSizeOf(state?.config);
  const camera = useMemo(() => {
    const value = initializeBoardCamera(
      new THREE.OrthographicCamera(),
      onCityMap(state),
    );
    frameBoard(
      value,
      width,
      height,
      false,
      zoom,
      pan,
      interfaceZoom(),
      rotation,
      strip,
      onCityMap(state),
    );
    return value;
  }, [width, height, zoom, pan, rotation, strip, state]);
  if (!state || !targets.length || !width || !height) return null;
  return (
    <fieldset
      className="sale-labels"
      aria-label={t(
        "Villes à vendre sur le plateau",
        "Cities for sale on the board",
        "Thành phố có thể bán trên bàn cờ",
      )}
    >
      {targets.map((tile) => {
        const [x, z] = tilePoint(tile, 0, 0.3, boardSize);
        const point = new THREE.Vector3(x, LOT_TOP + 0.08, z)
          .applyQuaternion(rotation)
          .project(camera);
        const amount = money(propertyRefund(state, tile));
        const chosen = tile === selected;
        return (
          <button
            key={tile}
            type="button"
            className="sale-tile-quote"
            data-tile={tile}
            aria-label={t(
              `Choisir ${tileName(tile, state.config)} à vendre · ${amount}`,
              `Choose ${tileName(tile, state.config)} to sell · ${amount}`,
              `Chọn bán ${tileName(tile, state.config)} · ${amount}`,
            )}
            aria-pressed={chosen}
            disabled={saleBlocked}
            style={{
              left: ((point.x + 1) * width) / 2,
              top: ((1 - point.y) * height) / 2,
            }}
            onClick={() => onSelect(tile)}
          >
            <span className="sale-tile-check" aria-hidden="true">
              {chosen ? "✓" : ""}
            </span>
            <span>+{amount}</span>
          </button>
        );
      })}
    </fieldset>
  );
}

function BoardScene(props: BoardProps) {
  const { t } = useLocale();
  const reducedMotion = useReducedMotion();
  const { maxDpr } = useRenderBudget();
  const { atmosphere } = useAtmosphere();
  const config = props.state?.config ?? props.config;
  const boardSize = boardSizeOf(config);
  const countryMap = config?.countryMap ?? DEFAULT_COUNTRY_MAP;
  const city = isCityMapId(countryMap);
  const isFirstPerson = !props.preview && props.cameraMode === "first-person";
  const layer = useRef<HTMLElement>(null);
  const fpLookRef = useRef<FirstPersonLook>({ ...DEFAULT_FP_LOOK });
  const fpInvalidateRef = useRef<(() => void) | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [orientation, setOrientation] = useState<BoardOrientation>(
    DEFAULT_BOARD_ORIENTATION,
  );
  const portrait = !props.preview && isPortraitPhone(size.width, size.height);
  const rotation = useMemo(
    () => boardViewRotation(restingOrientation(orientation, portrait)),
    [orientation, portrait],
  );
  const hitTest = useRef<BoardHitTest>(() => false);
  const setHitTest = useCallback((test: BoardHitTest) => {
    hitTest.current = test;
  }, []);
  const canStartGesture = useCallback(
    (x: number, y: number) => hitTest.current(x, y),
    [],
  );
  const requestedZoom = clampBoardZoom(props.zoom ?? 1);
  const [zoom, setZoom] = useState(requestedZoom);
  const saleActive =
    !props.preview && saleTargets(props.state, props.saleSeat).length > 0;
  // Above four players the clock stands under the strip on phones.
  const strip =
    saleActive || props.targets
      ? (props.state?.players.length ?? 0) > 4
        ? 116
        : 94
      : 0;
  const framing = useMemo(
    () =>
      frameBoard(
        initializeBoardCamera(new THREE.OrthographicCamera(), city),
        size.width,
        size.height,
        Boolean(props.preview),
        zoom,
        undefined,
        interfaceZoom(),
        rotation,
        strip,
        city,
      ),
    [size.width, size.height, props.preview, zoom, rotation, strip, city],
  );
  const pan = useBoardView({
    layer,
    enabled: Boolean(
      props.interactiveZoom &&
        !props.preview &&
        !isFirstPerson &&
        size.width &&
        size.height,
    ),
    locked: Boolean(props.viewLocked),
    zoom,
    requestedZoom,
    onViewZoom: setZoom,
    reducedMotion,
    onZoom: props.onZoom,
    resetKey: props.viewResetKey,
    limits: framing.limits,
    unitsPerPixel: framing.unitsPerPixel,
    orientation,
    onOrientation: setOrientation,
    canStartGesture,
  });
  const { state, saleSeat, preview = false } = props;
  const targets = useMemo(
    () => choiceTargets(state, props.targets, saleSeat, preview),
    [state, props.targets, saleSeat, preview],
  );

  // Reset first-person head gaze when toggling POV, changing watched seat, or pressing Reset View.
  useEffect(() => {
    void props.viewResetKey;
    void props.firstPersonSeat;
    if (!isFirstPerson) return;
    fpLookRef.current = { ...DEFAULT_FP_LOOK };
    fpInvalidateRef.current?.();
  }, [isFirstPerson, props.viewResetKey, props.firstPersonSeat]);

  // Drag on the canvas to look 360 degrees around the board; scroll wheel adjusts FOV.
  useEffect(() => {
    if (!isFirstPerson || props.viewLocked) return;
    const element = layer.current;
    if (!element) return;
    let pointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let dragged = false;
    const hasOpenDialog = () =>
      Array.from(
        document.querySelectorAll(
          "dialog[open], [role='dialog'], [role='alertdialog']",
        ),
      ).some((dialog) => dialog.getClientRects().length > 0);
    const down = (event: PointerEvent) => {
      if (
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        !(event.target instanceof HTMLCanvasElement) ||
        hasOpenDialog()
      )
        return;
      pointerId = event.pointerId;
      startX = lastX = event.clientX;
      startY = lastY = event.clientY;
      dragged = false;
      element.dataset.boardDragging = "false";
    };
    const move = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) return;
      if (hasOpenDialog()) {
        pointerId = null;
        element.dataset.boardDragging = "false";
        return;
      }
      if (
        !dragged &&
        Math.hypot(event.clientX - startX, event.clientY - startY) >=
          BOARD_DRAG_THRESHOLD
      ) {
        dragged = true;
        element.dataset.boardDragging = "true";
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          // Pointer already ended.
        }
      }
      if (dragged) {
        const dx = event.clientX - lastX;
        const dy = event.clientY - lastY;
        const cur = fpLookRef.current;
        fpLookRef.current = clampFirstPersonLook({
          yaw: cur.yaw + dx * 0.0055,
          pitch: cur.pitch + dy * 0.0045,
          fov: cur.fov,
        });
        fpInvalidateRef.current?.();
        event.preventDefault();
      }
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const up = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) return;
      pointerId = null;
      if (element.hasPointerCapture(event.pointerId))
        element.releasePointerCapture(event.pointerId);
      element.dataset.boardDragging = "false";
    };
    const click = (event: MouseEvent) => {
      if (!dragged || event.detail === 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dragged = false;
    };
    const wheel = (event: WheelEvent) => {
      if (
        !(event.target instanceof HTMLCanvasElement) ||
        event.deltaY === 0 ||
        hasOpenDialog()
      )
        return;
      event.preventDefault();
      const cur = fpLookRef.current;
      fpLookRef.current = clampFirstPersonLook({
        ...cur,
        fov: cur.fov + Math.sign(event.deltaY) * 2.5,
      });
      fpInvalidateRef.current?.();
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    element.addEventListener("click", click, true);
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      element.dataset.boardDragging = "false";
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
      element.removeEventListener("click", click, true);
      element.removeEventListener("wheel", wheel);
    };
  }, [isFirstPerson, props.viewLocked]);

  // The match renders more often than its board changes. One lasting handler
  // keeps the lots, and so the picture, as they are.
  const latestSelect = useRef(props.onSelect);
  latestSelect.current = props.onSelect;
  const onSelect = useCallback(
    (tile: number) => latestSelect.current(tile),
    [],
  );
  const resolvedProps: SceneContentProps = {
    ...props,
    onSelect,
    zoom,
    pan,
    rotation,
    strip,
    fpLookRef,
    fpInvalidateRef,
    onBoardHitTest: setHitTest,
    targets,
  };
  useEffect(() => {
    const element = layer.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={layer}
      className="canvas-layer"
      aria-label={t("Plateau de jeu", "Game board", "Bàn cờ 3D")}
      tabIndex={props.interactiveZoom ? 0 : undefined}
      data-camera-mode={isFirstPerson ? "first-person" : "overview"}
      data-board-zoom={zoom}
      data-board-yaw={orientation.yaw}
      data-board-pitch={orientation.pitch}
      data-board-view-locked={Boolean(props.viewLocked)}
      data-board-pan-x={pan.x}
      data-board-pan-y={pan.y}
      data-interactive-zoom={Boolean(
        props.interactiveZoom && !props.preview && !props.viewLocked,
      )}
      data-board-rule={config ? boardRule(config) : "country"}
      data-board-size={boardSize}
      data-country-map={countryMap}
      data-atmosphere={atmosphere}
      data-scene-ready="false"
      data-low-graphics={Boolean(props.lowGraphics)}
      data-sale-active={saleActive}
    >
      <Canvas
        orthographic
        shadows={props.lowGraphics ? false : { type: THREE.PCFShadowMap }}
        frameloop="demand"
        dpr={props.lowGraphics ? 1 : [Math.min(1, maxDpr), maxDpr]}
        camera={{ position: [...CAMERA_OFFSET], near: 0.1, far: 100, zoom: 1 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.NeutralToneMapping,
        }}
        onCreated={({ camera, gl }) => {
          initializeBoardCamera(camera, city);
          // Reading every link status back blocks on the driver.
          gl.debug.checkShaderErrors = import.meta.env.DEV;
          props.onWebGlAvailableChange?.(true);
        }}
      >
        <HeldScene {...resolvedProps} />
      </Canvas>
      {!props.preview && !isFirstPerson && (
        <SaleLabels {...resolvedProps} {...size} />
      )}
    </section>
  );
}

export default memo(BoardScene);
