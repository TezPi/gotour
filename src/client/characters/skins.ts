import { type Appearance, SKIN_COUNT } from "../../shared/protocol/index.js";
import {
  CLASSIC_COUNT,
  MODEL_IDS,
  type ModelId,
  STANDALONE_MODEL_IDS,
} from "./cast.js";

export {
  defaultAppearance,
  isAppearance,
  type ModelId,
} from "./cast.js";

/** What covers the body; the gender decides skirt or trousers underneath. */
export type Torso =
  | "suit"
  | "jacket"
  | "coat"
  | "robe"
  | "armor"
  | "spacesuit"
  | "apron"
  | "aodai"
  | "kimono"
  | "jersey"
  | "hoodie"
  | "labcoat"
  | "overalls"
  | "tunic";
export type Hat =
  | "none"
  | "tophat"
  | "peaked"
  | "crown"
  | "fedora"
  | "toque"
  | "headphones"
  | "helmet"
  | "knight"
  | "wizard"
  | "bandana"
  | "headband"
  | "nonla"
  | "flower"
  | "hardhat"
  | "cowboy"
  | "pirate"
  | "santa"
  | "halo"
  | "horns"
  | "beret"
  | "beanie"
  | "antenna"
  | "racing"
  | "tiara"
  | "catears"
  | "nemes"
  | "viking";
export type Prop =
  | "none"
  | "cane"
  | "compass"
  | "staff"
  | "spyglass"
  | "pan"
  | "wheel"
  | "mic"
  | "sword"
  | "wand"
  | "fan"
  | "book"
  | "lantern"
  | "ball"
  | "guitar"
  | "bag"
  | "flask"
  | "wrench"
  | "bouquet"
  | "lasso"
  | "magnifier"
  | "trophy"
  | "racket"
  | "skateboard"
  | "brush"
  | "camera"
  | "axe"
  | "flag"
  | "cup";
export type Back = "none" | "backpack" | "jetpack" | "cape" | "wings";
/** Facial hair only shows on male characters; the rest show on both. */
export type Face =
  | "none"
  | "mustache"
  | "beard"
  | "glasses"
  | "shades"
  | "eyepatch"
  | "visor";
export type MaleHair = "short" | "spiky" | "slick" | "curly" | "mohawk";
export type FemaleHair =
  | "long"
  | "twintails"
  | "bun"
  | "bob"
  | "ponytail"
  | "braids";

export type Skin = {
  id: string;
  /** French, English, Vietnamese, matching the app's `t(fr, en, vi)`. */
  name: readonly [string, string, string];
  torso: Torso;
  hat: Hat;
  prop: Prop;
  back: Back;
  face: Face;
  hair: { male: MaleHair; female: FemaleHair };
  colors: {
    main: string;
    trim: string;
    lower: string;
    /** Gold, silver and other metal parts. */
    metal: string;
    hair: string;
    skin: string;
  };
  /** Rare skins get a glowing accent and a premium frame in the picker. */
  rarity: "common" | "rare" | "legendary";
};

const TONE = ["#ffdcc2", "#f5c59c", "#e0a77e", "#b9805a", "#8a5a3c"] as const;
const GOLD = "#ffcf4a";
const SILVER = "#d7dee8";

type Row = [
  id: string,
  name: readonly [string, string, string],
  torso: Torso,
  hat: Hat,
  prop: Prop,
  back: Back,
  face: Face,
  hair: [MaleHair, FemaleHair],
  colors: [
    main: string,
    trim: string,
    lower: string,
    metal: string,
    hair: string,
    tone: number,
  ],
  rarity?: Skin["rarity"],
];

// Preserve the original outfit indices in saved appearances.
const ROWS: readonly Row[] = [
  [
    "tycoon",
    ["Magnat", "Tycoon", "Tỷ Phú"],
    "suit",
    "tophat",
    "cane",
    "none",
    "mustache",
    ["slick", "bun"],
    ["#cf3b2a", "#fffcf5", "#252d38", GOLD, "#f2ede4", 0],
  ],
  [
    "captain",
    ["Pilote", "Sky Captain", "Cơ Trưởng"],
    "jacket",
    "peaked",
    "compass",
    "none",
    "none",
    ["short", "ponytail"],
    ["#1f6cd1", "#fffaf0", "#1b355e", GOLD, "#523523", 0],
  ],
  [
    "empress",
    ["Souverain", "Royal", "Hoàng Gia"],
    "robe",
    "crown",
    "staff",
    "cape",
    "none",
    ["slick", "long"],
    ["#8448bf", "#b77bf2", "#5e2f8f", GOLD, "#e6a83c", 0],
  ],
  [
    "explorer",
    ["Explorateur", "Explorer", "Thám Hiểm"],
    "jacket",
    "fedora",
    "spyglass",
    "backpack",
    "none",
    ["curly", "braids"],
    ["#1e8453", "#f2e5c9", "#8c6b48", GOLD, "#3d281a", 1],
  ],
  [
    "chef",
    ["Grand Chef", "Master Chef", "Đầu Bếp"],
    "apron",
    "toque",
    "pan",
    "none",
    "mustache",
    ["short", "bun"],
    ["#ffffff", "#d98714", "#383e47", GOLD, "#4a3020", 0],
  ],
  [
    "admiral",
    ["Amiral", "Sea Admiral", "Thuyền Trưởng"],
    "coat",
    "peaked",
    "wheel",
    "none",
    "beard",
    ["short", "bob"],
    ["#0e8f9c", "#ffffff", "#f5f5f0", GOLD, "#e6dfd4", 2],
  ],
  [
    "idol",
    ["Étoile Pop", "Pop Idol", "Ngôi Sao"],
    "jersey",
    "headphones",
    "mic",
    "none",
    "none",
    ["spiky", "twintails"],
    ["#c93878", "#ff7ab6", "#3e2259", GOLD, "#3e2259", 0],
  ],
  [
    "astronaut",
    ["Astronaute", "Astronaut", "Phi Hành Gia"],
    "spacesuit",
    "helmet",
    "flag",
    "jetpack",
    "none",
    ["short", "bob"],
    ["#f5f8fc", "#4c53a8", "#eef3f9", "#f5be3d", "#2b2b2b", 1],
  ],
  [
    "knight",
    ["Chevalier", "Knight", "Hiệp Sĩ"],
    "armor",
    "knight",
    "sword",
    "cape",
    "none",
    ["short", "long"],
    ["#c9d3df", "#b8283a", "#8a96a6", SILVER, "#6b4a2b", 0],
  ],
  [
    "wizard",
    ["Mage", "Wizard", "Phù Thủy"],
    "robe",
    "wizard",
    "staff",
    "none",
    "beard",
    ["curly", "long"],
    ["#2c2f8f", "#ffd65c", "#1f2266", GOLD, "#e8e4f2", 0],
    "rare",
  ],
  [
    "ninja",
    ["Ninja", "Ninja", "Ninja"],
    "kimono",
    "bandana",
    "sword",
    "none",
    "none",
    ["spiky", "ponytail"],
    ["#1f232b", "#c4314b", "#14171d", SILVER, "#14171d", 1],
  ],
  [
    "samurai",
    ["Samouraï", "Samurai", "Võ Sĩ"],
    "kimono",
    "headband",
    "sword",
    "none",
    "mustache",
    ["slick", "bun"],
    ["#b3262f", "#f2d7a0", "#2a2328", GOLD, "#1d1a1a", 1],
  ],
  [
    "aodai-red",
    ["Áo dài rouge", "Red Áo Dài", "Áo Dài Đỏ"],
    "aodai",
    "nonla",
    "fan",
    "none",
    "none",
    ["slick", "long"],
    ["#d12a2f", "#ffd65c", "#ffffff", GOLD, "#1d1714", 1],
  ],
  [
    "aodai-white",
    ["Áo dài blanc", "White Áo Dài", "Áo Dài Trắng"],
    "aodai",
    "flower",
    "book",
    "none",
    "none",
    ["short", "long"],
    ["#fbfaf5", "#8fc3e8", "#ffffff", GOLD, "#231a15", 0],
  ],
  [
    "lantern",
    ["Fête des lanternes", "Lantern Festival", "Rước Đèn Trung Thu"],
    "aodai",
    "headband",
    "lantern",
    "none",
    "none",
    ["curly", "bun"],
    ["#ffc531", "#d12a2f", "#d12a2f", GOLD, "#231a15", 1],
    "rare",
  ],
  [
    "striker",
    ["Buteur", "Striker", "Tiền Đạo"],
    "jersey",
    "none",
    "ball",
    "none",
    "none",
    ["mohawk", "ponytail"],
    ["#da2027", "#ffd65c", "#ffffff", GOLD, "#1d1714", 2],
  ],
  [
    "rocker",
    ["Rockeur", "Rock Star", "Ngôi Sao Rock"],
    "jacket",
    "none",
    "guitar",
    "none",
    "shades",
    ["mohawk", "bob"],
    ["#22252c", "#e33b3b", "#2f3440", SILVER, "#9a2bd1", 0],
  ],
  [
    "doctor",
    ["Médecin", "Doctor", "Bác Sĩ"],
    "labcoat",
    "none",
    "bag",
    "none",
    "glasses",
    ["short", "bun"],
    ["#ffffff", "#36b0a3", "#3a4f6b", SILVER, "#3d2a1d", 2],
  ],
  [
    "scientist",
    ["Savant", "Scientist", "Nhà Khoa Học"],
    "labcoat",
    "none",
    "flask",
    "none",
    "glasses",
    ["curly", "bob"],
    ["#f6f7fb", "#7d5cff", "#2c3140", SILVER, "#c9ccd4", 0],
  ],
  [
    "builder",
    ["Bâtisseur", "Builder", "Thợ Xây"],
    "overalls",
    "hardhat",
    "wrench",
    "none",
    "none",
    ["short", "ponytail"],
    ["#ff8a1f", "#3f6fb5", "#3f6fb5", SILVER, "#4a3020", 3],
  ],
  [
    "farmer",
    ["Fermier", "Farmer", "Nông Dân"],
    "overalls",
    "nonla",
    "bouquet",
    "none",
    "none",
    ["curly", "braids"],
    ["#5d8f3a", "#f4ecd8", "#4d6fa3", GOLD, "#2a1d14", 3],
  ],
  [
    "cowboy",
    ["Cow-boy", "Cowboy", "Cao Bồi"],
    "jacket",
    "cowboy",
    "lasso",
    "none",
    "mustache",
    ["short", "braids"],
    ["#9a5b2e", "#f2d7a0", "#3a4f6b", GOLD, "#6b4a2b", 1],
  ],
  [
    "pirate",
    ["Pirate", "Pirate", "Cướp Biển"],
    "coat",
    "pirate",
    "sword",
    "none",
    "eyepatch",
    ["curly", "long"],
    ["#8c1d2a", "#f4ecd8", "#26232a", GOLD, "#1d1714", 2],
  ],
  [
    "santa",
    ["Père Noël", "Santa", "Ông Già Noel"],
    "coat",
    "santa",
    "bag",
    "none",
    "beard",
    ["curly", "bun"],
    ["#d6262f", "#ffffff", "#d6262f", GOLD, "#f4f4f4", 0],
    "rare",
  ],
  [
    "angel",
    ["Ange", "Angel", "Thiên Thần"],
    "robe",
    "halo",
    "wand",
    "wings",
    "none",
    ["curly", "long"],
    ["#fbfaf5", "#ffe58a", "#efe9da", GOLD, "#f0c860", 0],
    "legendary",
  ],
  [
    "devil",
    ["Diablotin", "Little Devil", "Tiểu Quỷ"],
    "suit",
    "horns",
    "staff",
    "cape",
    "none",
    ["spiky", "twintails"],
    ["#b01e2c", "#1d1015", "#2a1016", "#ff5a36", "#1d1015", 1],
    "rare",
  ],
  [
    "vampire",
    ["Vampire", "Vampire", "Ma Cà Rồng"],
    "suit",
    "none",
    "cup",
    "cape",
    "none",
    ["slick", "long"],
    ["#1a1620", "#a3102a", "#1a1620", SILVER, "#111111", 0],
  ],
  [
    "detective",
    ["Détective", "Detective", "Thám Tử"],
    "coat",
    "fedora",
    "magnifier",
    "none",
    "mustache",
    ["slick", "bob"],
    ["#b38a5a", "#f2e5c9", "#4a3a2a", GOLD, "#3d281a", 1],
  ],
  [
    "hacker",
    ["Hacker", "Cyber Hacker", "Tin Tặc"],
    "hoodie",
    "none",
    "none",
    "none",
    "visor",
    ["spiky", "bob"],
    ["#1b1f2e", "#2bf0c8", "#232838", "#2bf0c8", "#2bf0c8", 2],
    "rare",
  ],
  [
    "robot",
    ["Robot", "Robot", "Người Máy"],
    "armor",
    "antenna",
    "wrench",
    "jetpack",
    "visor",
    ["short", "bob"],
    ["#b6c2d1", "#38d9ff", "#7b8796", SILVER, "#7b8796", 0],
    "rare",
  ],
  [
    "ranger",
    ["Ranger stellaire", "Space Ranger", "Kiểm Lâm Vũ Trụ"],
    "spacesuit",
    "helmet",
    "wand",
    "jetpack",
    "none",
    ["short", "ponytail"],
    ["#ece6ff", "#7d4dff", "#ece6ff", "#b48cff", "#2b2b2b", 3],
    "legendary",
  ],
  [
    "racer",
    ["Pilote de course", "Racer", "Tay Đua"],
    "jersey",
    "racing",
    "trophy",
    "none",
    "none",
    ["short", "ponytail"],
    ["#f2f2f2", "#e01e2b", "#1c1f26", GOLD, "#2a1d14", 0],
  ],
  [
    "tennis",
    ["Tennisman", "Tennis Ace", "Tay Vợt"],
    "jersey",
    "headband",
    "racket",
    "none",
    "none",
    ["curly", "ponytail"],
    ["#ffffff", "#22a35a", "#ffffff", SILVER, "#5a3a22", 3],
  ],
  [
    "hooper",
    ["Basketteur", "Hooper", "Bóng Rổ"],
    "jersey",
    "headband",
    "ball",
    "none",
    "none",
    ["mohawk", "braids"],
    ["#5a2bb8", "#ffcf4a", "#5a2bb8", GOLD, "#1d1714", 4],
  ],
  [
    "skater",
    ["Skateur", "Skater", "Trượt Ván"],
    "hoodie",
    "beanie",
    "skateboard",
    "none",
    "none",
    ["spiky", "bob"],
    ["#3ab0e6", "#ffef6b", "#2f3440", SILVER, "#9a6b3d", 1],
  ],
  [
    "dj",
    ["DJ", "DJ", "DJ"],
    "hoodie",
    "headphones",
    "none",
    "none",
    "shades",
    ["mohawk", "twintails"],
    ["#232634", "#ff3fa4", "#232634", "#ff3fa4", "#ff3fa4", 3],
  ],
  [
    "painter",
    ["Peintre", "Painter", "Họa Sĩ"],
    "apron",
    "beret",
    "brush",
    "none",
    "mustache",
    ["curly", "bob"],
    ["#f4ecd8", "#e8463a", "#2f3a56", GOLD, "#3d281a", 0],
  ],
  [
    "photographer",
    ["Photographe", "Photographer", "Nhiếp Ảnh Gia"],
    "jacket",
    "beanie",
    "camera",
    "backpack",
    "none",
    ["short", "ponytail"],
    ["#6c7a3e", "#e8d9b8", "#3a3f48", SILVER, "#2a1d14", 2],
  ],
  [
    "postman",
    ["Facteur", "Mail Carrier", "Bưu Tá"],
    "jacket",
    "peaked",
    "bag",
    "none",
    "none",
    ["short", "bun"],
    ["#2f62b3", "#ffcf4a", "#22344f", GOLD, "#3d281a", 1],
  ],
  [
    "firefighter",
    ["Pompier", "Firefighter", "Lính Cứu Hỏa"],
    "coat",
    "hardhat",
    "axe",
    "none",
    "none",
    ["short", "ponytail"],
    ["#d42a26", "#ffd33a", "#2a2a2a", SILVER, "#2a1d14", 2],
  ],
  [
    "police",
    ["Policier", "Police Officer", "Cảnh Sát"],
    "jacket",
    "peaked",
    "flag",
    "none",
    "shades",
    ["short", "bun"],
    ["#1f3566", "#ffcf4a", "#1a2846", GOLD, "#1d1714", 3],
  ],
  [
    "moon",
    ["Princesse lunaire", "Moon Princess", "Công Chúa Cung Trăng"],
    "robe",
    "tiara",
    "wand",
    "wings",
    "none",
    ["slick", "long"],
    ["#c8d8ff", "#ffe8a3", "#e6ecff", GOLD, "#f4f0ff", 0],
    "legendary",
  ],
  [
    "fairy",
    ["Fée", "Fairy", "Tiên Nữ"],
    "tunic",
    "flower",
    "wand",
    "wings",
    "none",
    ["curly", "twintails"],
    ["#7fd98c", "#ff9ccf", "#5bb86a", GOLD, "#ffb347", 1],
    "rare",
  ],
  [
    "catcafe",
    ["Café chat", "Cat Café", "Mèo Cà Phê"],
    "hoodie",
    "catears",
    "cup",
    "none",
    "none",
    ["spiky", "bob"],
    ["#ffb3c7", "#ffffff", "#ffd1dc", SILVER, "#5a3a22", 0],
  ],
  [
    "arctic",
    ["Explorateur polaire", "Arctic Explorer", "Thám Hiểm Bắc Cực"],
    "coat",
    "beanie",
    "flag",
    "backpack",
    "glasses",
    ["curly", "braids"],
    ["#e8f3ff", "#3aa0e6", "#2d4a6b", SILVER, "#6b4a2b", 2],
  ],
  [
    "pharaoh",
    ["Pharaon", "Pharaoh", "Pharaoh"],
    "robe",
    "nemes",
    "staff",
    "none",
    "none",
    ["slick", "bob"],
    ["#f2e2b8", "#1f4fa8", "#f2e2b8", GOLD, "#111111", 3],
    "legendary",
  ],
  [
    "viking",
    ["Viking", "Viking", "Chiến Binh Viking"],
    "tunic",
    "viking",
    "axe",
    "cape",
    "beard",
    ["curly", "braids"],
    ["#7a5230", "#c9d3df", "#4a3a2a", SILVER, "#d98a3a", 0],
    "rare",
  ],
  [
    "golden",
    ["Magnat doré", "Golden Tycoon", "Tỷ Phú Hoàng Kim"],
    "suit",
    "tophat",
    "trophy",
    "cape",
    "mustache",
    ["slick", "long"],
    ["#e8b923", "#fff6d1", "#2a2116", GOLD, "#f2ede4", 1],
    "legendary",
  ],
  [
    "diamond",
    ["Légende diamant", "Diamond Legend", "Huyền Thoại Kim Cương"],
    "suit",
    "crown",
    "cane",
    "cape",
    "none",
    ["slick", "long"],
    ["#f4f8ff", "#7fe3ff", "#c8d8ff", "#bdefff", "#e6eeff", 0],
    "legendary",
  ],
  [
    "dragon",
    ["Danseur du dragon", "Dragon Dancer", "Múa Lân"],
    "kimono",
    "horns",
    "fan",
    "cape",
    "none",
    ["spiky", "bun"],
    ["#e8312f", "#ffd65c", "#e8312f", GOLD, "#1d1714", 1],
    "rare",
  ],
];

export const CLASSIC_SKINS: readonly Skin[] = ROWS.map(
  ([id, name, torso, hat, prop, back, face, [male, female], c, rarity]) => ({
    id,
    name,
    torso,
    hat,
    prop,
    back,
    face,
    hair: { male, female },
    colors: {
      main: c[0],
      trim: c[1],
      lower: c[2],
      metal: c[3],
      hair: c[4],
      skin: TONE[c[5]] ?? TONE[0],
    },
    rarity: rarity ?? "common",
  }),
);

// Same order as MODEL_IDS.
const MODELS: readonly (readonly [
  fr: string,
  en: string,
  vi: string,
  main: string,
  rarity?: Skin["rarity"],
])[] = [
  ["Chat porte-bonheur", "Lucky Cat", "Mèo May Mắn", "#ffb450"],
  ["Dragon savant", "Scholar Dragon", "Rồng Học Giả", "#78cff9"],
  ["Fille indigo", "Indigo Girl", "Cô Bé Áo Chàm", "#2863a5"],
  ["Dragon orange", "Tangerine Dragon", "Rồng Cam", "#ff8628"],
  ["Chat de jade", "Jade Cat", "Mèo Ngọc", "#62d3bb"],
  ["Gardien rubis", "Ruby Guardian", "Linh Thú Đỏ", "#ef5039"],
  ["Dragon solaire", "Sun Dragon", "Rồng Mặt Trời", "#ffca28"],
  ["Lion gardien", "Guardian Lion", "Lân Hộ Mệnh", "#f6932c"],
  ["Lion doré", "Golden Lion", "Sư Tử Vàng", "#ffdb38"],
  ["Judgeman", "Judgeman", "Thẩm Phán Judgeman", "#3f4a5e", "legendary"],
  [
    "Kyojuro Rengoku",
    "Kyojuro Rengoku",
    "Viêm Trụ Rengoku",
    "#e85427",
    "legendary",
  ],
  [
    "Inosuke Hashibira",
    "Inosuke Hashibira",
    "Inosuke Hashibira",
    "#2f6f99",
    "legendary",
  ],
  ["Kasumi Miwa", "Kasumi Miwa", "Kasumi Miwa", "#62c2e8", "legendary"],
  ["Yuji Itadori", "Yuji Itadori", "Yuji Itadori", "#e6637b", "legendary"],
];

export type CatalogEntry = Pick<Skin, "id" | "name" | "rarity"> & {
  colors: Pick<Skin["colors"], "main" | "trim">;
  model?: ModelId;
};

export const SKINS: readonly CatalogEntry[] = [
  ...CLASSIC_SKINS,
  ...MODELS.map(
    ([fr, en, vi, main, rarity], i): CatalogEntry => ({
      id: MODEL_IDS[i],
      model: MODEL_IDS[i],
      name: [fr, en, vi],
      rarity: rarity ?? "rare",
      colors: { main, trim: "#fff4d9" },
    }),
  ),
];

// Show the newest standalone 3D figures first, then the cast, then classics,
// without renumbering any saved appearance indices.
const STANDALONE_START = SKINS.length - STANDALONE_MODEL_IDS.length;
export const PICKER_ORDER = [
  ...Array.from(
    { length: SKINS.length - STANDALONE_START },
    (_, i) => STANDALONE_START + i,
  ),
  ...Array.from(
    { length: STANDALONE_START - CLASSIC_SKINS.length },
    (_, i) => CLASSIC_SKINS.length + i,
  ),
  ...Array.from({ length: CLASSIC_SKINS.length }, (_, i) => i),
];

if (SKINS.length !== SKIN_COUNT || CLASSIC_SKINS.length !== CLASSIC_COUNT)
  throw new Error(`Expected ${SKIN_COUNT} skins, found ${SKINS.length}`);

export function skinOf(appearance: Appearance): CatalogEntry {
  return SKINS[appearance.skin] ?? SKINS[0];
}
