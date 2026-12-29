import {
  BOARD_SIZES,
  type BoardSize,
  boardLandmarkCount,
  COUNTRY_MAP_IDS,
  COUNTRY_MAPS,
  type CountryMapId,
  DEFAULT_BOARD_SIZE,
  DEFAULT_COUNTRY_MAP,
  recommendedBoardSize,
} from "../../shared/board/index.js";
import { useLocale } from "../i18n.js";
import "./CountryPicker.css";

function CountryFlag({ id }: { id: CountryMapId }) {
  switch (id) {
    case "saigon":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <defs>
            <linearGradient id="sg-ev" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#c92e28" />
              <stop offset="58%" stopColor="#e86f2c" />
              <stop offset="100%" stopColor="#f5c63d" />
            </linearGradient>
          </defs>
          <rect width="36" height="24" rx="3" fill="url(#sg-ev)" />
          {/* Stylized Bitexco + Ben Thanh Event emblem */}
          <path d="M8 20V13l4-4 4 4v7h-8Z" fill="#fff4d2" opacity="0.92" />
          <circle cx="12" cy="14" r="1.4" fill="#c92e28" />
          <path d="M21 20l2-14 4.5 2.5L26 20h-5Z" fill="#fffdf5" />
          <rect
            x="26.2"
            y="10.2"
            width="4.4"
            height="1.5"
            rx="0.7"
            fill="#ffe169"
          />
          <polygon
            points="30,3.2 30.8,5.2 32.8,5.2 31.2,6.4 31.8,8.3 30,7.1 28.2,8.3 28.8,6.4 27.2,5.2 29.2,5.2"
            fill="#fff6b8"
          />
        </svg>
      );
    case "vn":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#da251d" />
          <polygon
            points="18,4.8 19.7,10 25.2,10 20.8,13.2 22.4,18.4 18,15.2 13.6,18.4 15.2,13.2 10.8,10 16.3,10"
            fill="#ffcd00"
          />
        </svg>
      );
    case "us":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect
              key={i}
              y={(i * 24) / 13}
              width="36"
              height={24 / 13}
              fill="#c82333"
            />
          ))}
          <rect width="15.5" height="12.9" rx="1.5" fill="#1e3a6e" />
          {[3, 7.5, 12].flatMap((x) =>
            [3.2, 6.5, 9.8].map((y) => (
              <circle key={`${x}:${y}`} cx={x} cy={y} r="0.9" fill="#fff" />
            )),
          )}
        </svg>
      );
    case "jp":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect
            width="36"
            height="24"
            rx="3"
            fill="#fffaf5"
            stroke="#e4ddd2"
            strokeWidth="1"
          />
          <circle cx="18" cy="12" r="6.2" fill="#bc002d" />
        </svg>
      );
    case "kr":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect
            width="36"
            height="24"
            rx="3"
            fill="#fffaf5"
            stroke="#e4ddd2"
            strokeWidth="1"
          />
          <circle cx="18" cy="12" r="5.5" fill="#0047a0" />
          <path
            d="M12.5 12a5.5 5.5 0 0 1 11 0a2.75 2.75 0 0 1-5.5 0a2.75 2.75 0 0 0-5.5 0Z"
            fill="#cd2e3a"
          />
          <g stroke="#1b2730" strokeWidth="1.2" strokeLinecap="round">
            <line x1="6.5" y1="6.5" x2="9.5" y2="4.2" />
            <line x1="7.5" y1="8" x2="10.5" y2="5.7" />
            <line x1="26.5" y1="4.2" x2="29.5" y2="6.5" />
            <line x1="25.5" y1="5.7" x2="28.5" y2="8" />
            <line x1="6.5" y1="17.5" x2="9.5" y2="19.8" />
            <line x1="7.5" y1="16" x2="10.5" y2="18.3" />
            <line x1="26.5" y1="19.8" x2="29.5" y2="17.5" />
            <line x1="25.5" y1="18.3" x2="28.5" y2="16" />
          </g>
        </svg>
      );
    case "cn":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#de2910" />
          <polygon
            points="7.5,4.2 8.4,7 11.4,7 9,8.7 9.9,11.5 7.5,9.8 5.1,11.5 6,8.7 3.6,7 6.6,7"
            fill="#ffde00"
          />
          {[
            [13.5, 4.2],
            [15.4, 6.4],
            [15.4, 9.2],
            [13.5, 11.4],
          ].map(([cx, cy]) => (
            <circle
              key={`${cx}:${cy}`}
              cx={cx}
              cy={cy}
              r="1.15"
              fill="#ffde00"
            />
          ))}
        </svg>
      );
    case "fr":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          <rect width="12" height="24" rx="2" fill="#0055a4" />
          <rect x="24" width="12" height="24" rx="2" fill="#ef4135" />
        </svg>
      );
    case "it":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          <rect width="12" height="24" rx="2" fill="#009246" />
          <rect x="24" width="12" height="24" rx="2" fill="#ce2b37" />
        </svg>
      );
    case "gb":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#012169" />
          <path d="M0 0 L36 24 M36 0 L0 24" stroke="#fff" strokeWidth="4.6" />
          <path
            d="M0 0 L36 24 M36 0 L0 24"
            stroke="#c8102e"
            strokeWidth="2.1"
          />
          <path d="M18 0 V24 M0 12 H36" stroke="#fff" strokeWidth="6.4" />
          <path d="M18 0 V24 M0 12 H36" stroke="#c8102e" strokeWidth="3.6" />
        </svg>
      );
    case "eg":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          <rect width="36" height="8" rx="1.5" fill="#ce1126" />
          <rect y="16" width="36" height="8" rx="1.5" fill="#141414" />
          <polygon points="18,9.2 20.3,12 18,14.8 15.7,12" fill="#c99a2e" />
        </svg>
      );
    case "th":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#a51931" />
          <rect y="4" width="36" height="16" fill="#f4f5f8" />
          <rect y="8" width="36" height="8" fill="#2d2a4a" />
        </svg>
      );
    case "sg":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect
            width="36"
            height="24"
            rx="3"
            fill="#fff"
            stroke="#e4ddd2"
            strokeWidth="1"
          />
          <path d="M3 0h30a3 3 0 0 1 3 3v9H0V3a3 3 0 0 1 3-3Z" fill="#ef3340" />
          <path
            d="M10 2.4a3.8 3.8 0 1 0 0 7.2a4.6 4.6 0 0 1 0-7.2Z"
            fill="#fff"
          />
          {[
            [13, 3.2],
            [15.4, 5],
            [14.5, 7.9],
            [11.5, 7.9],
            [10.6, 5],
          ].map(([cx, cy]) => (
            <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r="0.8" fill="#fff" />
          ))}
        </svg>
      );
    case "in":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          <rect width="36" height="8" rx="2" fill="#ff9933" />
          <rect y="16" width="36" height="8" rx="2" fill="#138808" />
          <circle
            cx="18"
            cy="12"
            r="3"
            fill="none"
            stroke="#000080"
            strokeWidth="0.9"
          />
          <path
            d="M18 9v6M15 12h6M15.9 9.9l4.2 4.2M20.1 9.9l-4.2 4.2"
            stroke="#000080"
            strokeWidth="0.5"
          />
        </svg>
      );
    case "au":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#00247d" />
          <path d="M1 1l16 10M17 1L1 11" stroke="#fff" strokeWidth="2.4" />
          <path d="M9 0v12M0 6h18" stroke="#fff" strokeWidth="4" />
          <path d="M9 0v12M0 6h18" stroke="#cf142b" strokeWidth="2.2" />
          <polygon
            points="9.0,14.8 9.6,16.7 11.5,16.0 10.4,17.7 12.1,18.7 10.1,18.9 10.4,20.9 9.0,19.4 7.6,20.9 7.9,18.9 5.9,18.7 7.6,17.7 6.5,16.0 8.4,16.7"
            fill="#fff"
          />
          {[
            [27, 4.2],
            [23, 10],
            [31, 8.8],
            [27, 19],
          ].map(([cx, cy]) => (
            <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r="1.5" fill="#fff" />
          ))}
        </svg>
      );
    case "ae":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          <rect width="36" height="8" rx="2" fill="#00732f" />
          <rect y="16" width="36" height="8" rx="2" fill="#141414" />
          <rect width="10" height="24" rx="2" fill="#e4002b" />
        </svg>
      );
    case "gr":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          {[0, 2, 4, 6, 8].map((i) => (
            <rect
              key={i}
              y={(i * 24) / 9}
              width="36"
              height={24 / 9}
              rx="1"
              fill="#0d5eaf"
            />
          ))}
          <rect width="13.4" height="13.4" rx="1.5" fill="#0d5eaf" />
          <path d="M6.7 0v13.4M0 6.7h13.4" stroke="#fff" strokeWidth="2.7" />
        </svg>
      );
    case "br":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#009c3b" />
          <polygon points="18,2.8 32.5,12 18,21.2 3.5,12" fill="#ffdf00" />
          <circle cx="18" cy="12" r="5" fill="#002776" />
          <path
            d="M13.3 10.8Q18.6 9.8 22.6 13.8"
            fill="none"
            stroke="#fff"
            strokeWidth="1.1"
          />
        </svg>
      );
    case "no":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#ba0c2f" />
          <path d="M12.5 0v24M0 12h36" stroke="#fff" strokeWidth="6" />
          <path d="M12.5 0v24M0 12h36" stroke="#00205b" strokeWidth="3" />
        </svg>
      );
    case "mx":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#fff" />
          <rect width="12" height="24" rx="2" fill="#006847" />
          <rect x="24" width="12" height="24" rx="2" fill="#ce1126" />
          <circle cx="18" cy="11.6" r="2.5" fill="#8a5a2e" />
          <path
            d="M14.6 13.2a3.6 3.6 0 0 0 6.8 0"
            fill="none"
            stroke="#3f8f4f"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "tr":
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#e30a17" />
          <path
            d="M17.6 7.2a6 6 0 1 0 0 9.6a4.8 4.8 0 1 1 0-9.6Z"
            fill="#fff"
          />
          <polygon
            points="18.7,12.0 20.7,11.3 20.7,9.2 22.0,10.9 23.9,10.3 22.8,12.0 23.9,13.7 22.0,13.1 20.7,14.8 20.7,12.7"
            fill="#fff"
          />
        </svg>
      );
    default:
      return (
        <svg className="country-flag" viewBox="0 0 36 24" aria-hidden="true">
          <rect width="36" height="24" rx="3" fill="#1d6fa3" />
          <circle
            cx="18"
            cy="12"
            r="7.5"
            fill="#32a8d4"
            stroke="#fffaf0"
            strokeWidth="1.2"
          />
          <ellipse
            cx="18"
            cy="12"
            rx="3.8"
            ry="7.5"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="1"
          />
          <line
            x1="10.5"
            y1="12"
            x2="25.5"
            y2="12"
            stroke="#fffaf0"
            strokeWidth="1"
          />
          <path
            d="M12.5 8.2 Q18 10 23.5 8.2 M12.5 15.8 Q18 14 23.5 15.8"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="0.9"
          />
        </svg>
      );
  }
}

/** Where the full name is too long for a card. */
const SHORT_COUNTRY_LABELS: Partial<
  Record<CountryMapId, Readonly<{ vi: string; en: string; fr: string }>>
> = {
  world: { vi: "Thế Giới", en: "World", fr: "Monde" },
  us: { vi: "Mỹ", en: "USA", fr: "États-Unis" },
  kr: { vi: "Hàn Quốc", en: "Korea", fr: "Corée" },
  gb: { vi: "Anh Quốc", en: "UK", fr: "Royaume-Uni" },
  ae: { vi: "UAE", en: "UAE", fr: "Émirats" },
};

export function CountryPicker({
  value = DEFAULT_COUNTRY_MAP,
  onChange,
  disabled = false,
}: {
  value?: CountryMapId;
  onChange: (countryMap: CountryMapId) => void;
  disabled?: boolean;
}) {
  const { locale, t } = useLocale();
  return (
    <fieldset className="country-picker" disabled={disabled}>
      <legend>
        {t("Choisir un pays", "Choose a country map", "Chọn bản đồ quốc gia")}
      </legend>
      <div className="country-picker-grid">
        {COUNTRY_MAP_IDS.map((id) => {
          const map = COUNTRY_MAPS[id];
          const selected = value === id;
          const isEvent = Boolean(map.eventBadge);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              className={`country-card${selected ? " selected" : ""}${isEvent ? " country-card--event" : ""}`}
              data-country={id}
              data-event={isEvent ? "true" : undefined}
              title={`${map.label[locale]} - ${map.landmarkTitle[locale]} (${map.subtitle[locale]})`}
              onClick={() => onChange(id)}
            >
              <CountryFlag id={id} />
              <span className="country-card-copy">
                <span className="country-card-head">
                  <strong>
                    {(SHORT_COUNTRY_LABELS[id] ?? map.label)[locale]}
                  </strong>
                  {map.eventBadge && (
                    <span className="country-event-pill">
                      {map.eventBadge[locale]}
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const PLAYER_COUNTS = [2, 3, 4, 5, 6, 7, 8] as const;

export function PlayerCountPicker({
  value = 4,
  min = 2,
  onChange,
  disabled = false,
  compact = false,
}: {
  value?: number;
  min?: number;
  onChange: (maxPlayers: number) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const { t } = useLocale();
  return (
    <fieldset
      className={`player-count-picker${compact ? " player-count-picker--compact" : ""}`}
      disabled={disabled}
    >
      <legend>
        <span>
          {t("Nombre de joueurs", "Player count", "Số lượng người chơi")}
        </span>
        <strong>
          {value} {t("places", "seats", "người")}
        </strong>
      </legend>
      <div className="player-count-pills">
        {PLAYER_COUNTS.map((count) => {
          const selected = value === count;
          const blocked = disabled || count < min;
          return (
            <button
              key={count}
              type="button"
              aria-pressed={selected}
              disabled={blocked}
              className={`player-count-pill${selected ? " selected" : ""}`}
              data-count={count}
              onClick={() => onChange(count)}
            >
              {count}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const BOARD_SIZE_HINTS: Readonly<
  Record<BoardSize, Readonly<{ vi: string; en: string; fr: string }>>
> = {
  32: { vi: "Chuẩn · 2-4p", en: "Classic · 2-4p", fr: "Standard · 2-4j" },
  40: { vi: "Mở rộng · 5-6p", en: "Expanded · 5-6p", fr: "Étendu · 5-6j" },
  48: { vi: "Đại đô thị · 7-8p", en: "Grand · 7-8p", fr: "Géant · 7-8j" },
};

export function BoardSizePicker({
  value = DEFAULT_BOARD_SIZE,
  maxPlayers = 4,
  onChange,
  disabled = false,
  compact = false,
}: {
  value?: BoardSize;
  maxPlayers?: number;
  onChange: (boardSize: BoardSize) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const { locale, t } = useLocale();
  const recommended = recommendedBoardSize(maxPlayers);
  const landmarks = boardLandmarkCount(value);
  return (
    <fieldset
      className={`board-size-picker${compact ? " board-size-picker--compact" : ""}`}
      disabled={disabled}
    >
      <legend>
        <span>
          {t("Nombre de lieux", "Board landmarks", "Số lượng địa danh")}
        </span>
        <strong className="board-size-summary">
          {landmarks} {t("lieux", "places", "địa danh")} · {value}{" "}
          {t("cases", "spaces", "ô")}
        </strong>
      </legend>
      <div className="board-size-pills">
        {BOARD_SIZES.map((size) => {
          const selected = value === size;
          const isSuggested = size === recommended && !selected;
          const count = boardLandmarkCount(size);
          return (
            <button
              key={size}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              className={`board-size-pill${selected ? " selected" : ""}${isSuggested ? " suggested" : ""}`}
              data-board-size={size}
              title={BOARD_SIZE_HINTS[size][locale]}
              onClick={() => onChange(size)}
            >
              <span className="board-size-main">
                {count} {t("lieux", "places", "địa danh")}
              </span>
              <small>{BOARD_SIZE_HINTS[size][locale]}</small>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
