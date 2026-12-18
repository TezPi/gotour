import * as THREE from "three";
import type { Seat } from "../../shared/engine/index.js";
import { PLAYER_COLORS } from "../ui/board-display.js";
import type { Vec3 } from "./board-layout.js";
import { bake } from "./Landmarks.js";

type Part = {
  geometry: THREE.BufferGeometry;
  color: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
};

export type CharacterMeshes = {
  body: THREE.BufferGeometry;
  metallic: THREE.BufferGeometry;
};

const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (rt: number, rb: number, h: number, s = 12) =>
  new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r: number, h: number, s = 12) => new THREE.ConeGeometry(r, h, s);
const sph = (r: number, w = 12, h = 10) => new THREE.SphereGeometry(r, w, h);
const cap = (r: number, len: number) =>
  new THREE.CapsuleGeometry(r, len, 6, 10);

/**
 * Shared stylized chibi-heroic head with expressive eyes, white catchlights,
 * rosy cheeks, ears and nose so every character feels alive from isometric view.
 */
function buildStylizedHead(
  skin: string,
  cheek: string,
  {
    withFace = true,
    headY = 0.345,
  }: { withFace?: boolean; headY?: number } = {},
): Part[] {
  const parts: Part[] = [
    // Neck
    {
      geometry: cyl(0.032, 0.036, 0.04, 10),
      color: skin,
      position: [0, headY - 0.082, 0],
    },
    // Rounded sculpted head
    {
      geometry: sph(0.095, 16, 12),
      color: skin,
      position: [0, headY, 0],
      scale: [1.02, 0.96, 0.98],
    },
    // Left & right cute ears
    ...[-0.092, 0.092].map((x) => ({
      geometry: sph(0.022, 8, 6),
      color: skin,
      position: [x, headY - 0.005, 0] as Vec3,
    })),
  ];

  if (withFace) {
    parts.push(
      // Glossy dark eyes
      ...[-0.034, 0.034].flatMap((x) => [
        {
          geometry: sph(0.017, 8, 8),
          color: "#1b2430",
          position: [x, headY + 0.006, 0.084] as Vec3,
          scale: [0.88, 1.15, 0.65] as Vec3,
        },
        // Bright white catchlight sparkle
        {
          geometry: sph(0.006, 6, 6),
          color: "#ffffff",
          position: [x + 0.005, headY + 0.014, 0.095] as Vec3,
        },
      ]),
      // Rosy cheeks
      ...[-0.056, 0.056].map((x) => ({
        geometry: sph(0.015, 7, 6),
        color: cheek,
        position: [x, headY - 0.016, 0.078] as Vec3,
        scale: [1.2, 0.72, 0.45] as Vec3,
      })),
      // Little button nose
      {
        geometry: sph(0.012, 7, 6),
        color: skin,
        position: [0, headY - 0.008, 0.094],
      },
    );
  }
  return parts;
}

/** Shared boots & legs standing cleanly on the base collar (y = 0.072). */
function buildLegs(pants: string, boots: string): Part[] {
  return [-0.04, 0.04].flatMap((x) => [
    {
      geometry: cyl(0.026, 0.024, 0.068, 10),
      color: pants,
      position: [x, 0.125, 0] as Vec3,
    },
    {
      geometry: sph(0.03, 9, 7),
      color: boots,
      position: [x, 0.088, 0.012] as Vec3,
      scale: [0.95, 0.65, 1.35] as Vec3,
    },
  ]);
}

/**
 * Builds one of 8 expressive 3D tabletop characters (seats 0..7):
 *  0: Tycoon Gentleman (Top hat, red tuxedo, mustache, gold cane)
 *  1: Sky Captain (Navy aviator jacket, peaked cap, goggles, white scarf)
 *  2: Royal Empress (Ballgown dress, wavy hair + buns, golden crown, scepter)
 *  3: World Explorer (Safari vest, wide-brim fedora, backpack, brass spyglass)
 *  4: Master Chef (Double-breasted coat, tall pleated toque, orange scarf, pan)
 *  5: Sea Admiral (Teal naval coat, captain cap, beard, brass ship wheel)
 *  6: Pop Idol (Stage jacket & skirt, twin-tails, star headphones, gold mic)
 *  7: Space Astronaut (Spacesuit, jetpack, reflective gold visor helmet)
 */
export function buildCharacterGeometry(seat: Seat): CharacterMeshes {
  const seatColor = PLAYER_COLORS[seat] ?? PLAYER_COLORS[0];
  const body: Part[] = [];
  const metallic: Part[] = [];

  switch (seat % 8) {
    case 0: {
      // 0: Tỷ Phú / Tycoon Gentleman (Coral Red)
      body.push(
        ...buildLegs("#252d38", "#1a2029"),
        // Tailored tuxedo torso + coat tails
        {
          geometry: cyl(0.068, 0.082, 0.145, 14),
          color: seatColor,
          position: [0, 0.215, 0],
        },
        {
          geometry: box(0.095, 0.085, 0.045),
          color: seatColor,
          position: [0, 0.155, -0.055],
          rotation: [0.18, 0, 0],
        },
        // Crisp white dress shirt V-front
        {
          geometry: box(0.048, 0.095, 0.022),
          color: "#fffcf5",
          position: [0, 0.23, 0.064],
        },
        // Arms & white-gloved hands
        {
          geometry: cap(0.023, 0.065),
          color: seatColor,
          position: [-0.085, 0.215, 0.01],
          rotation: [0.15, 0, 0.35],
        },
        {
          geometry: cap(0.023, 0.065),
          color: seatColor,
          position: [0.088, 0.218, 0.03],
          rotation: [-0.45, 0, -0.32],
        },
        {
          geometry: sph(0.022, 8, 8),
          color: "#fffcf5",
          position: [-0.102, 0.17, 0.025],
        },
        {
          geometry: sph(0.022, 8, 8),
          color: "#fffcf5",
          position: [0.106, 0.2, 0.072],
        },
        // Head + dapper white/silver mustache & side hair
        ...buildStylizedHead("#ffd9bd", "#f5988c"),
        ...[-0.026, 0.026].map((x) => ({
          geometry: sph(0.022, 8, 6),
          color: "#f2ede4",
          position: [x, 0.314, 0.088] as Vec3,
          rotation: [0, 0, Math.sign(x) * 0.28] as Vec3,
          scale: [1.4, 0.55, 0.65] as Vec3,
        })),
        // Glossy black silk Top Hat
        {
          geometry: cyl(0.118, 0.122, 0.018, 18),
          color: "#222933",
          position: [0, 0.422, 0],
        },
        {
          geometry: cyl(0.082, 0.072, 0.115, 16),
          color: "#28313d",
          position: [0, 0.482, 0],
        },
      );
      metallic.push(
        // Gold top-hat ribbon, bowtie, waistcoat buttons & walking cane
        {
          geometry: cyl(0.078, 0.075, 0.026, 16),
          color: "#ffcf4a",
          position: [0, 0.442, 0],
        },
        {
          geometry: box(0.044, 0.018, 0.018),
          color: "#ffcf4a",
          position: [0, 0.272, 0.075],
        },
        {
          geometry: cyl(0.009, 0.009, 0.165, 8),
          color: "#ffd052",
          position: [0.115, 0.155, 0.085],
        },
        {
          geometry: sph(0.02, 8, 8),
          color: "#ffe173",
          position: [0.115, 0.242, 0.085],
        },
      );
      break;
    }

    case 1: {
      // 1: Cơ Trưởng / Sky Captain (Ocean Blue)
      body.push(
        ...buildLegs("#1b355e", "#1c242e"),
        // Navy pilot jacket
        {
          geometry: cyl(0.07, 0.08, 0.145, 14),
          color: seatColor,
          position: [0, 0.215, 0],
        },
        // Flowing ivory aviator scarf wrapped around neck & trailing back
        {
          geometry: new THREE.TorusGeometry(0.056, 0.018, 8, 16).rotateX(
            Math.PI / 2,
          ),
          color: "#fffaf0",
          position: [0, 0.275, 0],
        },
        {
          geometry: box(0.042, 0.09, 0.016),
          color: "#fffaf0",
          position: [-0.03, 0.23, -0.075],
          rotation: [0.35, 0.2, 0.15],
        },
        // Arms
        {
          geometry: cap(0.023, 0.065),
          color: seatColor,
          position: [-0.086, 0.215, 0.01],
          rotation: [0.1, 0, 0.35],
        },
        {
          geometry: cap(0.023, 0.065),
          color: seatColor,
          position: [0.088, 0.235, 0.03],
          rotation: [-0.7, 0, -0.35],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#ffd9bd",
          position: [-0.102, 0.172, 0.02],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#ffd9bd",
          position: [0.105, 0.235, 0.078],
        },
        // Head + warm chestnut hair under captain cap
        ...buildStylizedHead("#ffd9bd", "#f4978e"),
        {
          geometry: sph(0.098, 14, 10),
          color: "#523523",
          position: [0, 0.36, -0.015],
        },
        // Crisp white Pilot Peaked Cap + glossy visor
        {
          geometry: cyl(0.106, 0.084, 0.056, 16),
          color: "#ffffff",
          position: [0, 0.445, -0.005],
          rotation: [-0.08, 0, 0],
        },
        {
          geometry: cyl(0.088, 0.088, 0.022, 16),
          color: "#1b355e",
          position: [0, 0.415, 0],
        },
        {
          geometry: cyl(0.085, 0.095, 0.014, 12),
          color: "#1a222d",
          position: [0, 0.408, 0.052],
          scale: [1.05, 1, 0.65],
        },
      );
      metallic.push(
        // Gold pilot wing badge, shoulder epaulets & golden compass held in hand
        {
          geometry: box(0.052, 0.018, 0.012),
          color: "#ffd052",
          position: [0, 0.442, 0.085],
        },
        ...[-0.072, 0.072].map((x) => ({
          geometry: box(0.034, 0.014, 0.028),
          color: "#ffcf4a",
          position: [x, 0.278, 0] as Vec3,
        })),
        {
          geometry: cyl(0.03, 0.03, 0.016, 12).rotateX(Math.PI / 2.6),
          color: "#ffd257",
          position: [0.108, 0.25, 0.096],
        },
      );
      break;
    }

    case 2: {
      // 2: Nữ Hoàng / Royal Empress (Royal Purple)
      body.push(
        // Flared royal ballgown skirt & bodice
        {
          geometry: cone(0.118, 0.175, 18),
          color: seatColor,
          position: [0, 0.16, 0],
        },
        {
          geometry: cyl(0.058, 0.072, 0.085, 14),
          color: "#9a52e0",
          position: [0, 0.245, 0],
        },
        // Puffy royal sleeves & hands
        ...[-0.072, 0.072].map((x) => ({
          geometry: sph(0.032, 9, 8),
          color: "#b77bf2",
          position: [x, 0.26, 0] as Vec3,
        })),
        {
          geometry: cap(0.019, 0.052),
          color: "#ffe1cb",
          position: [-0.088, 0.21, 0.015],
          rotation: [0.2, 0, 0.3],
        },
        {
          geometry: cap(0.019, 0.052),
          color: "#ffe1cb",
          position: [0.09, 0.225, 0.035],
          rotation: [-0.55, 0, -0.3],
        },
        // Head + flowing golden-amber wavy hair & twin side curls
        ...buildStylizedHead("#ffe1cb", "#f795a8"),
        {
          geometry: sph(0.102, 14, 10),
          color: "#e6a83c",
          position: [0, 0.358, -0.02],
        },
        {
          geometry: sph(0.068, 10, 8),
          color: "#dba034",
          position: [0, 0.305, -0.075],
          scale: [1.3, 1.05, 0.75],
        },
        ...[-0.075, 0.075].map((x) => ({
          geometry: sph(0.044, 10, 8),
          color: "#efb446",
          position: [x, 0.325, -0.018] as Vec3,
        })),
        // Ruby centerpiece gem on crown
        {
          geometry: sph(0.016, 8, 6),
          color: "#e63250",
          position: [0, 0.468, 0.048],
        },
      );
      metallic.push(
        // Golden royal gown waist sash & hem ring
        {
          geometry: new THREE.TorusGeometry(0.114, 0.01, 6, 20).rotateX(
            Math.PI / 2,
          ),
          color: "#ffd052",
          position: [0, 0.08, 0],
        },
        {
          geometry: cyl(0.062, 0.066, 0.022, 14),
          color: "#ffd052",
          position: [0, 0.215, 0],
        },
        // Gleaming Royal Golden Crown
        {
          geometry: cyl(0.068, 0.056, 0.042, 14),
          color: "#ffd454",
          position: [0, 0.455, 0],
        },
        ...[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return {
            geometry: cone(0.018, 0.044, 5),
            color: "#ffe170",
            position: [Math.cos(a) * 0.052, 0.49, Math.sin(a) * 0.052] as Vec3,
          };
        }),
        // Royal Star Scepter held in right hand
        {
          geometry: cyl(0.008, 0.008, 0.16, 8),
          color: "#ffd052",
          position: [0.106, 0.245, 0.068],
          rotation: [0.22, 0, -0.14],
        },
        {
          geometry: sph(0.026, 8, 8),
          color: "#ffe375",
          position: [0.118, 0.33, 0.088],
        },
      );
      break;
    }

    case 3: {
      // 3: Nhà Thám Hiểm / World Explorer (Emerald Green)
      body.push(
        ...buildLegs("#8c6b48", "#4d331d"),
        // Cream explorer tunic + emerald safari vest
        {
          geometry: cyl(0.068, 0.078, 0.145, 14),
          color: "#f2e5c9",
          position: [0, 0.215, 0],
        },
        {
          geometry: cyl(0.072, 0.082, 0.12, 14),
          color: seatColor,
          position: [0, 0.215, -0.006],
        },
        // Leather explorer backpack strapped on back
        {
          geometry: box(0.11, 0.115, 0.062),
          color: "#8f5426",
          position: [0, 0.225, -0.085],
        },
        {
          geometry: cyl(0.024, 0.024, 0.115, 10).rotateZ(Math.PI / 2),
          color: "#e6b84c",
          position: [0, 0.292, -0.085],
        },
        // Arms
        {
          geometry: cap(0.022, 0.062),
          color: "#f2e5c9",
          position: [-0.086, 0.218, 0.01],
          rotation: [0.1, 0, 0.35],
        },
        {
          geometry: cap(0.022, 0.062),
          color: "#f2e5c9",
          position: [0.088, 0.232, 0.032],
          rotation: [-0.75, 0, -0.25],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#f5c59c",
          position: [-0.102, 0.174, 0.02],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#f5c59c",
          position: [0.1, 0.242, 0.078],
        },
        // Head + dark tousled hair + Classic Explorer Wide-Brim Hat
        ...buildStylizedHead("#f5c59c", "#e88a78"),
        {
          geometry: sph(0.097, 12, 10),
          color: "#3d281a",
          position: [0, 0.358, -0.016],
        },
        {
          geometry: cyl(0.132, 0.136, 0.016, 18),
          color: "#c79a5b",
          position: [0, 0.422, 0],
          rotation: [-0.08, 0, 0],
        },
        {
          geometry: cyl(0.068, 0.086, 0.078, 14),
          color: "#d4a868",
          position: [0, 0.462, -0.004],
          rotation: [-0.08, 0, 0],
        },
        {
          geometry: cyl(0.086, 0.088, 0.022, 14),
          color: seatColor,
          position: [0, 0.436, -0.002],
        },
      );
      metallic.push(
        // Brass telescope / spyglass & belt buckle
        {
          geometry: cyl(0.02, 0.012, 0.105, 10).rotateX(Math.PI / 2.2),
          color: "#f0be4a",
          position: [0.102, 0.26, 0.11],
        },
        {
          geometry: box(0.032, 0.022, 0.015),
          color: "#f0be4a",
          position: [0, 0.16, 0.078],
        },
      );
      break;
    }

    case 4: {
      // 4: Đầu Bếp 5 Sao / Master Chef (Tangerine Gold)
      body.push(
        ...buildLegs("#383e47", "#21262e"),
        // Crisp white double-breasted chef coat + tangerine neckerchief
        {
          geometry: cyl(0.074, 0.086, 0.15, 14),
          color: "#ffffff",
          position: [0, 0.215, 0],
        },
        {
          geometry: new THREE.TorusGeometry(0.056, 0.016, 8, 16).rotateX(
            Math.PI / 2,
          ),
          color: seatColor,
          position: [0, 0.278, 0],
        },
        {
          geometry: cone(0.03, 0.058, 4),
          color: seatColor,
          position: [0, 0.255, 0.072],
          rotation: [Math.PI, 0, 0],
        },
        // Arms
        {
          geometry: cap(0.023, 0.062),
          color: "#ffffff",
          position: [-0.088, 0.218, 0.01],
          rotation: [0.15, 0, 0.35],
        },
        {
          geometry: cap(0.023, 0.062),
          color: "#ffffff",
          position: [0.09, 0.23, 0.03],
          rotation: [-0.65, 0, -0.3],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#ffd9bd",
          position: [-0.104, 0.174, 0.02],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#ffd9bd",
          position: [0.104, 0.232, 0.076],
        },
        // Head + cheerful brown mustache + Iconic Tall Puffy White Chef Toque!
        ...buildStylizedHead("#ffd9bd", "#f59489"),
        {
          geometry: cyl(0.085, 0.08, 0.055, 16),
          color: "#ffffff",
          position: [0, 0.435, 0],
        },
        {
          geometry: cyl(0.084, 0.084, 0.018, 16),
          color: seatColor,
          position: [0, 0.415, 0],
        },
        // 4 billowy cloud puffs forming the iconic chef toque top
        ...[-0.042, 0.042].flatMap((x) =>
          [-0.036, 0.036].map((z) => ({
            geometry: sph(0.052, 10, 8),
            color: "#ffffff",
            position: [x, 0.495, z] as Vec3,
          })),
        ),
        {
          geometry: sph(0.058, 10, 8),
          color: "#fffdf8",
          position: [0, 0.515, 0],
        },
      );
      metallic.push(
        // Double-breasted golden coat buttons + golden frying pan in hand
        ...[-0.022, 0.022].flatMap((x) =>
          [0.19, 0.225].map((y) => ({
            geometry: sph(0.009, 6, 6),
            color: "#ffcf4a",
            position: [x, y, 0.078] as Vec3,
          })),
        ),
        {
          geometry: cyl(0.048, 0.044, 0.016, 14),
          color: "#e8b948",
          position: [0.118, 0.24, 0.125],
        },
        {
          geometry: box(0.016, 0.012, 0.055),
          color: "#c99736",
          position: [0.11, 0.24, 0.082],
        },
      );
      break;
    }

    case 5: {
      // 5: Thuyền Trưởng / Sea Admiral (Teal)
      body.push(
        ...buildLegs("#f5f5f0", "#1e2730"),
        // Teal admiral coat with sailor striped inner shirt
        {
          geometry: cyl(0.072, 0.082, 0.145, 14),
          color: seatColor,
          position: [0, 0.215, 0],
        },
        {
          geometry: box(0.05, 0.085, 0.02),
          color: "#ffffff",
          position: [0, 0.23, 0.066],
        },
        // Arms
        {
          geometry: cap(0.023, 0.065),
          color: seatColor,
          position: [-0.088, 0.215, 0.01],
          rotation: [0.15, 0, 0.35],
        },
        {
          geometry: cap(0.023, 0.065),
          color: seatColor,
          position: [0.088, 0.225, 0.03],
          rotation: [-0.55, 0, -0.32],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#f2c5a0",
          position: [-0.104, 0.172, 0.02],
        },
        {
          geometry: sph(0.021, 8, 8),
          color: "#f2c5a0",
          position: [0.104, 0.22, 0.076],
        },
        // Head + jaunty trimmed sea-captain beard + White & Teal Captain Hat
        ...buildStylizedHead("#f2c5a0", "#ea8f82"),
        {
          geometry: sph(0.068, 10, 8),
          color: "#e6dfd4",
          position: [0, 0.298, 0.052],
          scale: [1.1, 0.72, 0.7],
        },
        {
          geometry: cyl(0.105, 0.082, 0.052, 16),
          color: "#ffffff",
          position: [0, 0.442, 0],
        },
        {
          geometry: cyl(0.086, 0.086, 0.022, 16),
          color: "#163b47",
          position: [0, 0.415, 0],
        },
        {
          geometry: cyl(0.082, 0.09, 0.014, 12),
          color: "#1a242e",
          position: [0, 0.408, 0.052],
          scale: [1.05, 1, 0.65],
        },
      );
      metallic.push(
        // Gold anchor emblem + brass ship helm wheel held beside right side
        {
          geometry: sph(0.016, 8, 8),
          color: "#ffd052",
          position: [0, 0.442, 0.085],
        },
        {
          geometry: new THREE.TorusGeometry(0.052, 0.011, 8, 16),
          color: "#e6b445",
          position: [0.118, 0.215, 0.095],
          rotation: [0, 0.4, 0],
        },
        {
          geometry: sph(0.018, 8, 8),
          color: "#ffd45c",
          position: [0.118, 0.215, 0.095],
        },
      );
      break;
    }

    case 6: {
      // 6: Ngôi Sao Ca Nhạc / Pop Idol (Magenta)
      body.push(
        ...buildLegs("#ffe1cb", "#c43072"),
        // Pleated stage skirt + cropped magenta star jacket
        {
          geometry: cone(0.098, 0.092, 16),
          color: "#ff7ab6",
          position: [0, 0.165, 0],
        },
        {
          geometry: cyl(0.06, 0.068, 0.092, 14),
          color: seatColor,
          position: [0, 0.242, 0],
        },
        // Arms (dynamic singing pose)
        {
          geometry: cap(0.02, 0.058),
          color: seatColor,
          position: [-0.082, 0.228, 0.012],
          rotation: [0.2, 0, 0.55],
        },
        {
          geometry: cap(0.02, 0.058),
          color: seatColor,
          position: [0.082, 0.245, 0.036],
          rotation: [-0.95, 0, -0.25],
        },
        {
          geometry: sph(0.02, 8, 8),
          color: "#ffe1cb",
          position: [-0.104, 0.195, 0.022],
        },
        {
          geometry: sph(0.02, 8, 8),
          color: "#ffe1cb",
          position: [0.092, 0.268, 0.082],
        },
        // Head + vibrant glossy violet-pink twin-tail hairstyle!
        ...buildStylizedHead("#ffe1cb", "#ff8eb0"),
        {
          geometry: sph(0.102, 14, 10),
          color: "#3e2259",
          position: [0, 0.362, -0.014],
        },
        // Twin high bouncy ponytails
        ...[-1, 1].map((side) => ({
          geometry: cap(0.038, 0.095),
          color: "#ff5ea8",
          position: [side * 0.112, 0.345, -0.028] as Vec3,
          rotation: [0.15, 0, side * 0.38] as Vec3,
        })),
        // Pop-idol headset band & pink earcups
        {
          geometry: new THREE.TorusGeometry(0.105, 0.014, 8, 18, Math.PI),
          color: seatColor,
          position: [0, 0.362, 0],
        },
        ...[-0.104, 0.104].map((x) => ({
          geometry: cyl(0.034, 0.034, 0.022, 12).rotateZ(Math.PI / 2),
          color: "#ff8cc6",
          position: [x, 0.352, 0.01] as Vec3,
        })),
      );
      metallic.push(
        // Star belt buckle & golden stage microphone held up!
        {
          geometry: sph(0.018, 7, 7),
          color: "#ffdf66",
          position: [0, 0.205, 0.068],
        },
        {
          geometry: cyl(0.01, 0.008, 0.075, 8),
          color: "#e6ecf2",
          position: [0.082, 0.29, 0.092],
          rotation: [0.35, 0, 0.2],
        },
        {
          geometry: sph(0.024, 10, 8),
          color: "#ffd654",
          position: [0.072, 0.332, 0.105],
        },
      );
      break;
    }

    default: {
      // 7: Phi Hành Gia / Space Astronaut (Indigo)
      body.push(
        ...buildLegs("#eef3f9", seatColor),
        // Chunky white & indigo pressurized spacesuit torso
        {
          geometry: cyl(0.076, 0.088, 0.148, 14),
          color: "#f5f8fc",
          position: [0, 0.215, 0],
        },
        // Indigo collar ring & chest control unit
        {
          geometry: new THREE.TorusGeometry(0.068, 0.016, 8, 16).rotateX(
            Math.PI / 2,
          ),
          color: seatColor,
          position: [0, 0.285, 0],
        },
        {
          geometry: box(0.074, 0.056, 0.028),
          color: "#d4dfeb",
          position: [0, 0.228, 0.074],
        },
        {
          geometry: box(0.022, 0.016, 0.012),
          color: "#38d9ff",
          position: [-0.016, 0.236, 0.09],
        },
        {
          geometry: box(0.022, 0.016, 0.012),
          color: "#ff6b52",
          position: [0.016, 0.236, 0.09],
        },
        // Space Jetpack with twin thrusters on back
        {
          geometry: box(0.12, 0.125, 0.066),
          color: "#e4ecf5",
          position: [0, 0.23, -0.088],
        },
        ...[-0.036, 0.036].map((x) => ({
          geometry: cyl(0.02, 0.028, 0.055, 10),
          color: seatColor,
          position: [x, 0.165, -0.095] as Vec3,
        })),
        // Spacesuit arms & indigo gloves
        {
          geometry: cap(0.026, 0.062),
          color: "#f5f8fc",
          position: [-0.092, 0.218, 0.01],
          rotation: [0.15, 0, 0.4],
        },
        {
          geometry: cap(0.026, 0.062),
          color: "#f5f8fc",
          position: [0.092, 0.235, 0.025],
          rotation: [-0.5, 0, -0.45],
        },
        {
          geometry: sph(0.024, 8, 8),
          color: seatColor,
          position: [-0.112, 0.175, 0.02],
        },
        {
          geometry: sph(0.024, 8, 8),
          color: seatColor,
          position: [0.114, 0.25, 0.062],
        },
        // Spherical White Astronaut Helmet Shell
        {
          geometry: sph(0.112, 16, 12),
          color: "#ffffff",
          position: [0, 0.365, 0],
        },
        // Side helmet ear pods
        ...[-0.108, 0.108].map((x) => ({
          geometry: cyl(0.03, 0.03, 0.024, 10).rotateZ(Math.PI / 2),
          color: seatColor,
          position: [x, 0.365, 0] as Vec3,
        })),
      );
      metallic.push(
        // Iconic curved Reflective Golden Astronaut Visor + Helmet Antenna
        {
          geometry: sph(0.092, 14, 12),
          color: "#f5be3d",
          position: [0, 0.365, 0.038],
          scale: [1.02, 0.85, 0.82],
        },
        {
          geometry: cyl(0.006, 0.008, 0.08, 8),
          color: "#d4e0eb",
          position: [0.092, 0.445, -0.02],
        },
        {
          geometry: sph(0.016, 8, 8),
          color: "#ffd859",
          position: [0.092, 0.49, -0.02],
        },
      );
      break;
    }
  }

  return {
    body: bake(body),
    metallic: bake(metallic),
  };
}
