import {
  type BoardRule,
  type BoardSize,
  type CityMapId,
  chanceVariant,
  ECONOMY,
  getCountryMap,
  type Tile,
} from "../../shared/board/index.js";
import type { Locale } from "../i18n.js";
import { PLAYER_COLORS, tileColor, tileName } from "../ui/board-display.js";
import { lotDepth, lotWidth } from "./board-layout.js";
import {
  boardAmount,
  canvasTexture,
  DISPLAY_FONT,
  fitText,
  type LotPrint,
} from "./board-textures.js";

// The printed faces of the ten modelled cities, drawn from the "Board / 32"
// component of the design file. Every length below is in its pixels: a lot is
// 106.9 x 145.4 and a corner 145.4 square, at 102.88 pixels per world unit.

const PIXELS_PER_UNIT = 102.88;
const DEPTH = 145.4;
/** Canvas pixels per design pixel on a 32-tile board. */
const DENSITY = 3;
const NAME_FONT = "'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif";
const INK = "#173b45";
const PAPER = "#fdfaf3";
const LINE = "#d8cdb6";
const RESORT = "#0b7285";
const TAX = "#a93246";
/** Sand under the island; the arena stands on the city's own plaza colour. */
const BEACH: Record<CityMapId, string> = {
  th: "#f4dfab",
  sg: "#f1e3c2",
  in: "#f3dca6",
  au: "#f7e7c0",
  ae: "#f9e6c4",
  gr: "#f6ecd0",
  br: "#fae3ad",
  no: "#cfdbe3",
  mx: "#f8e0b0",
  tr: "#f3e4c2",
};

type Place = {
  boardRule: BoardRule;
  boardSize: BoardSize;
  countryMap: CityMapId;
};

function face(
  width: number,
  paint: (context: CanvasRenderingContext2D) => void,
  fill = PAPER,
) {
  return canvasTexture(
    Math.round(width * DENSITY),
    Math.round(DEPTH * DENSITY),
    (context) => {
      context.scale(DENSITY, DENSITY);
      context.fillStyle = fill;
      context.fillRect(0, 0, width, DEPTH);
      paint(context);
      context.strokeStyle = LINE;
      context.lineWidth = 1;
      context.strokeRect(0.5, 0.5, width - 1, DEPTH - 1);
    },
  );
}

export function cityLotTexture(
  tile: Tile,
  { amount, owner, locale }: LotPrint,
  place: Place,
) {
  // Denser boards have narrower lots of the same shape, so one drawing fits all;
  // only the name grows a little there to stay readable.
  const width = (lotWidth(place.boardSize) / lotDepth(place.boardSize)) * DEPTH;
  const middle = width / 2;
  const name = tileName(tile.index, place).toLocaleUpperCase(locale);
  return face(width, (context) => {
    context.fillStyle = "#efe6d3";
    context.fillRect(1, 1, width - 2, 62.4);
    if (tile.kind === "chance") {
      context.fillStyle =
        chanceVariant(tile) === "fortune" ? "#1f62b5" : "#c4500b";
      context.fillRect(1, 63.4, width - 2, 81);
      context.fillStyle = "#ffffff";
      fitText(context, name, middle, 105, width - 6, 22, 400, DISPLAY_FONT);
      return;
    }
    context.fillStyle =
      tile.kind === "city"
        ? tileColor(tile.index, place)
        : tile.kind === "resort"
          ? RESORT
          : TAX;
    context.fillRect(1, 131.4, width - 2, 13);
    context.fillStyle = INK;
    context.fillRect(1, 131.4, width - 2, 1.5);
    context.letterSpacing = "-0.24px";
    fitText(
      context,
      name,
      middle,
      82,
      width - 6,
      place.boardSize > 32 ? 14.5 : 12,
      800,
      NAME_FONT,
      9,
    );
    context.letterSpacing = "0px";
    // The price in ink, or the rent in the owner's colour.
    context.fillStyle = owner == null ? INK : PLAYER_COLORS[owner];
    fitText(
      context,
      tile.kind === "tax"
        ? `${ECONOMY.taxPercent} %`
        : amount === null
          ? ""
          : boardAmount(amount, locale),
      middle,
      106,
      width - 6,
      30,
      400,
      DISPLAY_FONT,
    );
  });
}

const START_ARROW = "M6 91l28-23v11h88a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3h-88v11z";

export function cityCornerTexture(
  tile: Tile,
  locale: Locale,
  salary: number,
  place: Place,
) {
  const fill =
    tile.kind === "island"
      ? BEACH[place.countryMap]
      : tile.kind === "championship"
        ? getCountryMap(place.countryMap).plazaFill
        : PAPER;
  return face(
    DEPTH,
    (context) => {
      if (tile.kind !== "start") return;
      const square = DEPTH / 14;
      for (let i = 0; i < 14; i++)
        for (let band = 0; band < 2; band++) {
          context.fillStyle = (i + band) % 2 ? "#fffdf8" : INK;
          context.fillRect(i * square, (12 + band) * square, square, square);
          context.fillStyle = (i + band) % 2 ? "#fffdf8" : INK;
          context.fillRect((12 + band) * square, i * square, square, square);
        }
      context.fillStyle = "#c8322b";
      context.fill(new Path2D(START_ARROW));
      context.fillStyle = "#ffffff";
      const name = tileName(0, place).toLocaleUpperCase(locale);
      fitText(context, name, 71, 92, 82, 14, 400, DISPLAY_FONT);
      context.fillStyle = "#1f7a3d";
      const pay = `+${boardAmount(salary, locale)}`;
      fitText(context, pay, 68, 49, 100, 24, 400, DISPLAY_FONT);
    },
    fill,
  );
}

/** A corner's name: white letters in a dark outline, facing the camera. */
export const CITY_LABEL = { width: 210, height: 40 } as const;
export const cityLabelScale: readonly [number, number, number] = [
  CITY_LABEL.width / PIXELS_PER_UNIT,
  CITY_LABEL.height / PIXELS_PER_UNIT,
  1,
];
export function cityLabelTexture(text: string) {
  const { width, height } = CITY_LABEL;
  return canvasTexture(width * 4, height * 4, (context) => {
    context.scale(4, 4);
    context.lineJoin = "round";
    context.font = `400 20px ${DISPLAY_FONT}`;
    context.strokeStyle = INK;
    context.lineWidth = 10;
    context.strokeText(text, width / 2, height / 2 + 1, width - 12);
    context.fillStyle = "#ffffff";
    context.fillText(text, width / 2, height / 2 + 1, width - 12);
  });
}

/** Where the design sets those names: right and up of the tile's middle, on screen. */
export const CITY_LABEL_SHIFT: Partial<
  Record<Tile["kind"], readonly [number, number]>
> = {
  island: [-0.136, -0.156],
  championship: [0, -0.2],
  "world-tour": [0.097, -0.194],
};
