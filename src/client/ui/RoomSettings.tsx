import type { CSSProperties } from "react";
import {
  lazy,
  Suspense,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { recommendedBoardSize } from "../../shared/board/index.js";
import {
  type BotDifficulty,
  CAREERS,
  type Career,
  compatiblePlaygroundCards,
  EXTRA_RULES,
  type ExtraRule,
  PLAYGROUND_CARDS,
  type PlaygroundCardId,
} from "../../shared/engine/index.js";
import type { RoomConfig } from "../../shared/protocol/index.js";
import { useLocale } from "../i18n.js";
import { money } from "./board-display.js";
import { botDifficultyName } from "./bot-display.js";
import {
  BoardSizePicker,
  CountryPicker,
  PlayerCountPicker,
} from "./CountryPicker.js";
import Icon from "./Icon.js";
import type { RuleKey } from "./playground-art.js";
import "./RoomSettings.css";

const RuleBook = lazy(async () => ({
  default: (await import("./Playground.js")).RuleBook,
}));
const CareerChecklist = lazy(() => import("./CareerChecklist.js"));
const PlaygroundRulesDialog = lazy(() => import("./PlaygroundRulesDialog.js"));

function RulePreview({ rule, label }: { rule: RuleKey; label: string }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const preview = t("Voir la carte", "View card", "Xem thẻ");
  return (
    <>
      <button
        type="button"
        className="room-rule-preview"
        title={preview}
        aria-label={`${preview} - ${label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="book" size={17} />
      </button>
      {open && (
        <Suspense fallback={null}>
          <RuleBook start={rule} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

export type RoomSettingsProps = {
  config: RoomConfig;
  onChange: (config: RoomConfig) => void;
  disabled?: boolean;
  save?: { dirty: boolean; onSave: () => void };
};

const TOGGLES = [
  ["lineMonopoly", "Victoire par ligne complète", "Win with a full side"],
  [
    "tripleMonopoly",
    "Victoire par trois collections",
    "Win with three complete sets",
  ],
  [
    "resortMonopoly",
    "Victoire par les quatre plages",
    "Win with all four beaches",
  ],
  ["hotelsDirectly", "Hôtels directement achetables", "Buy hotels directly"],
  ["extraRollOnDouble", "Rejouer après un double", "Roll again on doubles"],
  [
    "tripleDoubleToIsland",
    "Troisième double : direction l'île",
    "Third double goes to the island",
  ],
  ["botCanBuild", "Les bots peuvent construire", "Bots can build"],
  [
    "giftCanBankrupt",
    "Les cadeaux peuvent causer une faillite",
    "Gifts can cause bankruptcy",
  ],
  [
    "constructionLoans",
    "Prêts de construction et crédit",
    "Construction loans and credit",
  ],
] as const;

function NumberSetting({
  label,
  value,
  max,
  step,
  disabled,
  onChange,
  monetary = false,
  wide = false,
  compact = false,
}: {
  label: string;
  value: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange: (value: number) => void;
  monetary?: boolean;
  wide?: boolean;
  compact?: boolean;
}) {
  const { t, locale } = useLocale();
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  const editing = useRef(false);
  useLayoutEffect(() => {
    if (disabled) editing.current = false;
    // Sync before the next input event; focused text belongs to the player.
    if (!editing.current) setDraft(String(value));
  }, [value, disabled]);
  const commit = (text: string) => {
    editing.current = false;
    if (disabled) return;
    const entered = Number(text);
    const next =
      text.trim() !== "" && Number.isFinite(entered)
        ? Math.max(0, Math.min(max, Math.round(entered)))
        : value;
    setDraft(String(next));
    if (next !== value) onChange(next);
  };
  return (
    <div className={`room-setting${wide ? " room-setting--wide" : ""}`}>
      <div className="room-setting-heading">
        <span className="room-setting-label">
          <label htmlFor={`${id}-range`}>{label}</label>
        </span>
        <output htmlFor={`${id}-range`}>
          {monetary ? money(value) : value}
        </output>
      </div>
      <input
        className="room-setting-range"
        id={`${id}-range`}
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-describedby={compact ? undefined : `${id}-bounds`}
        aria-valuetext={new Intl.NumberFormat(
          locale === "fr" ? "fr-CH" : "en-GB",
        ).format(value)}
        style={
          { "--setting-progress": `${(value / max) * 100}%` } as CSSProperties
        }
        onChange={(event) => {
          if (!disabled) onChange(Number(event.currentTarget.value));
        }}
      />
      {!compact && (
        <div className="room-setting-bounds" id={`${id}-bounds`}>
          <span>0</span>
          <span>{monetary ? money(max) : max}</span>
        </div>
      )}
      {!compact && (
        <label className="room-setting-precise" htmlFor={`${id}-number`}>
          {t("Valeur exacte", "Exact value")}
          <input
            id={`${id}-number`}
            type="number"
            min={0}
            max={max}
            step={1}
            inputMode="numeric"
            value={draft}
            disabled={disabled}
            aria-label={t(
              `${label} : valeur exacte`,
              `${label}: exact value`,
              `${label}: giá trị chính xác`,
            )}
            onFocus={() => {
              editing.current = true;
            }}
            onBlur={(event) => commit(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            onChange={(event) => {
              if (disabled) return;
              const nextDraft = event.currentTarget.value;
              setDraft(nextDraft);
              const next = Number(nextDraft);
              if (
                nextDraft !== "" &&
                Number.isInteger(next) &&
                next >= 0 &&
                next <= max
              )
                onChange(next);
            }}
          />
        </label>
      )}
    </div>
  );
}

function botDifficultyHelp(
  config: RoomConfig,
  difficulty: BotDifficulty,
  t: (fr: string, en: string, vi?: string) => string,
) {
  const description =
    difficulty === "easy"
      ? t(
          config.botCanBuild
            ? "Construit et rachète, mais profite moins bien de certaines occasions."
            : "Achète des terrains et rachète, mais manque certaines occasions.",
          config.botCanBuild
            ? "Builds and buys out cities, but occasionally misses opportunities."
            : "Buys land and takes buyouts, but occasionally misses opportunities.",
          config.botCanBuild
            ? "Xây nhà và mua lại thành phố, nhưng đôi khi bỏ lỡ cơ hội."
            : "Mua đất và mua lại, nhưng đôi khi bỏ lỡ cơ hội.",
        )
      : difficulty === "hard"
        ? t(
            "Vise les collections, bloque vos victoires et garde une réserve pour les loyers.",
            "Targets collections, blocks your wins and keeps cash for rent.",
          )
        : t(
            config.botCanBuild
              ? "Construit et rachète en gardant une petite réserve d’argent."
              : "Achète des terrains nus et rachète les villes abordables.",
            config.botCanBuild
              ? "Builds and buys out while keeping a small cash reserve."
              : "Buys bare land and affordable cities.",
            config.botCanBuild
              ? "Xây nhà và mua lại, đồng thời giữ một ít tiền dự phòng."
              : "Mua đất trống và thành phố vừa túi tiền.",
          );
  return [
    t(
      "Niveau utilisé pour les nouveaux bots. Cliquez sur le niveau d’un bot dans sa carte pour le changer individuellement.",
      "The level used for new bots. Click a bot’s level on its card to change it individually.",
    ),
    description,
    !config.botCanBuild
      ? t(
          "Construction désactivée pour tous les niveaux.",
          "Building is disabled at every level.",
        )
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function BotDifficultySetting({
  config,
  onChange,
  disabled = false,
  compact = false,
}: RoomSettingsProps & { compact?: boolean }) {
  const { t } = useLocale();
  const id = useId();
  const difficulty = config.botDifficulty ?? "medium";
  return (
    <fieldset
      className={`room-setting-choice room-setting-bots${compact ? " room-setting-bots--compact" : ""}`}
      aria-labelledby={`${id}-label`}
    >
      <legend>
        <span className="room-setting-label">
          <span id={`${id}-label`}>
            {t("Niveau par défaut", "Default bot difficulty")}
          </span>
        </span>
      </legend>
      <div className="room-setting-pills">
        {(["easy", "medium", "hard"] as const).map((option: BotDifficulty) => (
          <div className="room-setting-bot-option" key={option}>
            <label
              className="room-setting-pill"
              data-help-title={botDifficultyName(option)}
              data-help-message={botDifficultyHelp(config, option, t)}
              data-help-pin="false"
              tabIndex={disabled ? 0 : undefined}
            >
              <input
                type="radio"
                name={id}
                value={option}
                checked={option === difficulty}
                disabled={disabled}
                onChange={() => {
                  if (!disabled) onChange({ ...config, botDifficulty: option });
                }}
              />
              <span>{botDifficultyName(option)}</span>
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

const EXTRA_RULE_LABELS: Readonly<
  Record<ExtraRule, readonly [fr: string, en: string, vi: string]>
> = {
  cycles: ["6. Cycles économiques", "6. Economic cycles", "6. Chu kỳ kinh tế"],
  bubbles: [
    "7. Bulle immobilière",
    "7. Property bubble",
    "7. Bong bóng bất động sản",
  ],
  infrastructure: [
    "8. Effet infrastructure",
    "8. Infrastructure synergy",
    "8. Sốt đất theo hạ tầng",
  ],
  inflation: ["9. Inflation", "9. Inflation", "9. Lạm phát"],
  eminentDomain: [
    "14. Expropriation",
    "14. Eminent domain",
    "14. Giải phóng mặt bằng",
  ],
  maintenance: [
    "16. Entretien",
    "16. Maintenance cost",
    "16. Bảo trì công trình",
  ],
  takeover: [
    "17. OPA hostile",
    "17. Hostile takeover",
    "17. Thâu tóm thù địch",
  ],
  tolls: ["22. Péages", "22. Transit tolls", "22. Trạm thu phí"],
  progressiveTax: [
    "23. Impôt progressif",
    "23. Progressive tax",
    "23. Thuế lũy tiến",
  ],
  vacantTax: [
    "24. Taxe sur terrain vide",
    "24. Vacant land tax",
    "24. Thuế đất bỏ trống",
  ],
  communityFund: [
    "26. Fonds solidaire",
    "26. Community relief fund",
    "26. Quỹ phúc lợi cộng đồng",
  ],
  bonds: ["10. Obligations", "10. Bank bonds", "10. Trái phiếu ngân hàng"],
  mall: [
    "11. Centre commercial",
    "11. Commercial conversion",
    "11. Trung tâm thương mại",
  ],
  zoning: ["13. Reclassement", "13. Zoning", "13. Quy hoạch đổi màu đất"],
  insurance: [
    "18. Assurances",
    "18. Insurance policies",
    "18. Bảo hiểm rủi ro",
  ],
  communityService: [
    "21. Travaux d’intérêt général",
    "21. Community service",
    "21. Lao động công ích",
  ],
  inheritance: [
    "25. Héritage",
    "25. Inheritance card",
    "25. Thẻ Di sản thừa kế",
  ],
  deposits: [
    "27. Dépôt à terme",
    "27. Fixed deposit",
    "27. Tiết kiệm có kỳ hạn",
  ],
  venture: [
    "28. Capital-risque",
    "28. Venture capital",
    "28. Quỹ đầu tư mạo hiểm",
  ],
  chapter11: [
    "29. Protection de faillite",
    "29. Bankruptcy protection",
    "29. Bảo hộ phá sản",
  ],
  careers: [
    "30. Métiers (20)",
    "30. Career cards (20)",
    "30. Thẻ nghề nghiệp (20 nghề)",
  ],
  p2pLending: [
    "4. Prêt entre joueurs",
    "4. Peer-to-peer lending",
    "4. Cho vay ngang hàng",
  ],
  foreclosureAuction: [
    "5. Enchère de saisie",
    "5. Foreclosure auction",
    "5. Đấu giá phát mãi",
  ],
  jointVenture: [
    "12. Copropriété",
    "12. Joint venture",
    "12. Hùn vốn đồng sở hữu",
  ],
  sublease: ["15. Sous-location", "15. Subleasing", "15. Cho thuê lại đất"],
  reverseAuction: [
    "19. Enchère inversée",
    "19. Emergency auction",
    "19. Đấu giá ngược",
  ],
  choiHui: ["31. Tontine", "31. Savings circle", "31. Chơi hụi"],
  bankLoans: [
    "32. Prêt bancaire",
    "32. Bank cash loan",
    "32. Vay tiền ngân hàng",
  ],
  alliances: [
    "20. Cartel",
    "20. Real estate alliance",
    "20. Liên minh bất động sản",
  ],
  cornerGoldLand: [
    "33. Terrain d'angle",
    "33. Corner gold land",
    "33. Đất vàng 2 mặt tiền",
  ],
  homestay: ["34. Homestay", "34. Homestay / Airbnb", "34. Homestay / Airbnb"],
  heritageZone: ["35. Phố Cổ", "35. Heritage zone", "35. Bảo tồn Phố Cổ"],
  compoundEstate: [
    "36. Compound",
    "36. Compound estate",
    "36. Khu đô thị Compound",
  ],
  foundationCollapse: [
    "37. Sập móng",
    "37. Foundation risk",
    "37. Sự cố sập móng",
  ],
  residentialZoning: ["38. Zonage", "38. Residential zoning", "38. Lên thổ cư"],
  hotLoan: ["39. Prêt express", "39. Hot loan", "39. Vay vốn nóng"],
  playgroundEvents: [
    "40. 50 cartes",
    "40. 50 Playground cards",
    "40. Bộ 50 thẻ Sân Chơi",
  ],
};

/** The expanded "Sân Chơi" rules and 50 event cards; unified in a filterable popup. */
function ExtraRulesSetting({
  config,
  onChange,
  disabled = false,
  enabledCareers = [],
  onCardsChange,
}: RoomSettingsProps & {
  enabledCareers?: readonly Career[];
  onCardsChange?: (nextCards: PlaygroundCardId[]) => void;
}) {
  const { t } = useLocale();
  const [popupSection, setPopupSection] = useState<"rules" | "cards" | null>(
    null,
  );
  const enabled = config.extraRules ?? [];
  const selectableRules = EXTRA_RULES.filter(
    (rule) => rule !== "playgroundEvents" && rule !== "careers",
  );
  const activeSelectable = selectableRules.filter((rule) =>
    enabled.includes(rule),
  );
  const selectedCards: readonly PlaygroundCardId[] = enabled.includes(
    "playgroundEvents",
  )
    ? (config.playgroundCards ?? PLAYGROUND_CARDS)
    : [];
  const updateCards = (nextCards: PlaygroundCardId[]) => {
    if (onCardsChange) {
      onCardsChange(nextCards);
      return;
    }
    const chosen = new Set(nextCards);
    const ordered = PLAYGROUND_CARDS.filter((card) => chosen.has(card));
    const withoutEvents = enabled.filter(
      (entry) => entry !== "playgroundEvents",
    );
    if (ordered.length === 0) {
      onChange({
        ...config,
        extraRules: withoutEvents,
        playgroundCards: undefined,
      });
    } else if (ordered.length === PLAYGROUND_CARDS.length) {
      onChange({
        ...config,
        extraRules: [...withoutEvents, "playgroundEvents"],
        playgroundCards: undefined,
      });
    } else {
      onChange({
        ...config,
        extraRules: [...withoutEvents, "playgroundEvents"],
        playgroundCards: [...ordered],
      });
    }
  };
  return (
    <fieldset className="room-settings-rules room-settings-extra">
      <legend>
        {t("Règles du Terrain de jeu", "Playground rules", "Luật Sân Chơi")}
      </legend>
      <div className="room-extra-launcher">
        <div className="room-extra-launcher-head">
          <div className="room-extra-launcher-copy">
            <strong>
              {t(
                `${activeSelectable.length}/${selectableRules.length} règles · ${selectedCards.length}/${PLAYGROUND_CARDS.length} cartes`,
                `${activeSelectable.length}/${selectableRules.length} rules · ${selectedCards.length}/${PLAYGROUND_CARDS.length} cards`,
                `Đã chọn ${activeSelectable.length}/${selectableRules.length} luật · ${selectedCards.length}/${PLAYGROUND_CARDS.length} thẻ Sân Chơi`,
              )}
            </strong>
            <span className="room-extra-launcher-hint">
              {t(
                "Filtrez les 35 règles et les 50 cartes Sân Chơi dans une seule fenêtre.",
                "Filter all 35 rules and 50 Playground cards in one popup.",
                "Lọc và chọn cả 35 luật mở rộng cùng 50 thẻ Sân Chơi trong một cửa sổ.",
              )}
            </span>
          </div>
          <button
            type="button"
            className="room-extra-open-btn"
            data-open-playground-rules="true"
            aria-haspopup="dialog"
            aria-expanded={popupSection !== null}
            onClick={() => setPopupSection("rules")}
          >
            <Icon name="sliders" size={16} />
            <span>
              {disabled
                ? t("Voir les règles", "Browse rules", "Xem luật & thẻ")
                : t(
                    "Choisir règles & cartes",
                    "Select rules & cards",
                    "Chọn luật Sân Chơi",
                  )}
            </span>
          </button>
        </div>

        {(activeSelectable.length > 0 || selectedCards.length > 0) && (
          <div className="room-extra-chips">
            {activeSelectable.map((rule) => (
              <span className="room-extra-chip" key={rule}>
                <span>{t(...EXTRA_RULE_LABELS[rule])}</span>
                {!disabled && (
                  <button
                    type="button"
                    className="room-extra-chip-remove"
                    aria-label={t(
                      `Retirer ${t(...EXTRA_RULE_LABELS[rule])}`,
                      `Remove ${t(...EXTRA_RULE_LABELS[rule])}`,
                      `Bỏ ${t(...EXTRA_RULE_LABELS[rule])}`,
                    )}
                    onClick={() =>
                      onChange({
                        ...config,
                        extraRules: enabled.filter((entry) => entry !== rule),
                      })
                    }
                  >
                    <Icon name="close" size={12} />
                  </button>
                )}
              </span>
            ))}
            {selectedCards.length > 0 && (
              <span className="room-extra-chip room-extra-chip--cards">
                <button
                  type="button"
                  className="room-extra-chip-link"
                  onClick={() => setPopupSection("cards")}
                >
                  {t(
                    `50 cartes (${selectedCards.length}/${PLAYGROUND_CARDS.length})`,
                    `50 Playground cards (${selectedCards.length}/${PLAYGROUND_CARDS.length})`,
                    `50 Thẻ Sân Chơi (${selectedCards.length}/${PLAYGROUND_CARDS.length})`,
                  )}
                </button>
                {!disabled && (
                  <button
                    type="button"
                    className="room-extra-chip-remove"
                    aria-label={t(
                      "Retirer les 50 cartes Sân Chơi",
                      "Remove 50 Playground cards",
                      "Bỏ tất cả 50 Thẻ Sân Chơi",
                    )}
                    onClick={() => updateCards([])}
                  >
                    <Icon name="close" size={12} />
                  </button>
                )}
              </span>
            )}
          </div>
        )}
      </div>

      {popupSection !== null && (
        <Suspense fallback={null}>
          <PlaygroundRulesDialog
            enabled={enabled}
            selectedCards={selectedCards}
            enabledCareers={enabledCareers}
            initialSection={popupSection}
            disabled={disabled}
            onChangeRules={(nextExtraRules) =>
              onChange({
                ...config,
                extraRules: nextExtraRules,
              })
            }
            onChangeCards={updateCards}
            onClose={() => setPopupSection(null)}
          />
        </Suspense>
      )}
    </fieldset>
  );
}

const CARD_DECKS = [
  ["classic", "Classique", "Classic", "Cổ Điển"],
  ["reworked", "Remanié", "Reworked", "Đã Làm Lại"],
  ["cotyphu", "Cờ Tỷ Phú", "Cờ Tỷ Phú", "Cờ Tỷ Phú"],
] as const;

/** Which Chance and Fortune decks the room deals; frozen at the start. */
function CardDeckSetting({
  config,
  onChange,
  disabled = false,
}: RoomSettingsProps) {
  const { t } = useLocale();
  const id = useId();
  return (
    <fieldset
      className="room-setting-choice room-setting-bots"
      aria-labelledby={`${id}-label`}
    >
      <legend>
        <span className="room-setting-label">
          <span id={`${id}-label`}>
            {t(
              "Cartes Chance et Fortune",
              "Chance and Fortune cards",
              "Bộ thẻ Cơ Hội và Khí Vận",
            )}
          </span>
        </span>
      </legend>
      <div className="room-setting-pills">
        {CARD_DECKS.map(([option, fr, en, vi]) => (
          <div className="room-setting-bot-option" key={option}>
            <label className="room-setting-pill">
              <input
                type="radio"
                name={id}
                value={option}
                checked={option === config.cardDeck}
                disabled={disabled}
                onChange={() => {
                  if (!disabled) onChange({ ...config, cardDeck: option });
                }}
              />
              <span>{t(fr, en, vi)}</span>
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

/** Quick economy and bot choices before opening a room. */
export function QuickSettings({
  config,
  onChange,
  disabled = false,
}: RoomSettingsProps) {
  const { t } = useLocale();
  const update = (patch: Partial<RoomConfig>) => {
    if (!disabled) onChange({ ...config, ...patch });
  };
  return (
    <div className="room-settings">
      <div className="room-settings-main">
        <NumberSetting
          label={t("Capital de départ", "Starting cash")}
          value={config.startingCash}
          max={10_000_000}
          step={10_000}
          disabled={disabled}
          onChange={(startingCash) => update({ startingCash })}
          monetary
          compact
        />
        <NumberSetting
          label={t("Salaire au départ", "Salary per lap")}
          value={config.startSalary}
          max={1_000_000}
          step={10_000}
          disabled={disabled}
          onChange={(startSalary) => update({ startSalary })}
          monetary
          compact
        />
        <NumberSetting
          label={t("Festivals initiaux", "Starting festivals")}
          value={config.festivalCount}
          max={20}
          step={1}
          disabled={disabled}
          onChange={(festivalCount) => update({ festivalCount })}
          compact
        />
        <BotDifficultySetting
          config={config}
          onChange={onChange}
          disabled={disabled}
          compact
        />
      </div>
    </div>
  );
}

function TimeSetting({
  label,
  value,
  choices,
  min,
  max,
  suffix,
  unlimitedLabel,
  disabled,
  onChange,
}: {
  label: string;
  value: number | null;
  choices: readonly (number | null)[];
  min: number;
  max: number;
  suffix: string;
  unlimitedLabel?: string;
  disabled: boolean;
  onChange: (value: number | null) => void;
}) {
  const id = useId();
  const { t } = useLocale();
  const [draft, setDraft] = useState(String(value ?? ""));
  const editing = useRef(false);
  useLayoutEffect(() => {
    if (disabled) editing.current = false;
    if (!editing.current) setDraft(String(value ?? ""));
  }, [value, disabled]);
  const finiteMax = unlimitedLabel ? Math.max(max, value ?? max) : max;
  const sliderMax = finiteMax + (unlimitedLabel ? 1 : 0);
  const sliderValue = value ?? sliderMax;
  const commit = () => {
    editing.current = false;
    if (disabled) return;
    const entered = Math.round(Number(draft));
    const next =
      draft.trim() !== "" && Number.isSafeInteger(entered)
        ? Math.max(min, unlimitedLabel ? entered : Math.min(max, entered))
        : value;
    setDraft(String(next ?? ""));
    if (next !== value) onChange(next);
  };
  return (
    <fieldset
      className="room-setting-choice room-setting-choice--time"
      aria-labelledby={`${id}-label`}
    >
      <legend>
        <span className="room-setting-label">
          <span id={`${id}-label`}>{label}</span>
        </span>
      </legend>
      <div className="room-setting-time-row">
        <input
          className="room-setting-range"
          type="range"
          min={min}
          max={sliderMax}
          step={1}
          value={sliderValue}
          disabled={disabled}
          aria-label={label}
          aria-valuetext={
            value === null ? unlimitedLabel : `${value} ${suffix}`
          }
          style={
            {
              "--setting-progress": `${((sliderValue - min) / (sliderMax - min)) * 100}%`,
            } as CSSProperties
          }
          onChange={(event) => {
            const entered = Number(event.currentTarget.value);
            if (!disabled) onChange(entered > finiteMax ? null : entered);
          }}
        />
        <div className="room-setting-time-value">
          <input
            type="number"
            min={min}
            max={unlimitedLabel ? undefined : max}
            step={1}
            value={draft}
            placeholder={value === null ? "∞" : undefined}
            disabled={disabled}
            aria-label={t(
              `${label} : valeur exacte`,
              `${label}: exact value`,
              `${label}: giá trị chính xác`,
            )}
            onFocus={() => {
              editing.current = true;
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            onChange={(event) => {
              if (disabled) return;
              const text = event.currentTarget.value;
              setDraft(text);
              const entered = Number(text);
              if (
                text !== "" &&
                Number.isSafeInteger(entered) &&
                entered >= min &&
                (unlimitedLabel || entered <= max)
              )
                onChange(entered);
            }}
          />
          <span>{suffix}</span>
        </div>
      </div>
      <div className="room-setting-pills">
        {choices.map((option) => (
          <label className="room-setting-pill" key={option ?? "unlimited"}>
            <input
              type="radio"
              name={id}
              value={option ?? "unlimited"}
              aria-label={option === null ? unlimitedLabel : undefined}
              checked={option === value}
              disabled={disabled}
              onChange={() => {
                if (!disabled) onChange(option);
              }}
            />
            <span>
              {option === null ? (
                "∞"
              ) : (
                <>
                  {option} <span>{suffix}</span>
                </>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The caller owns the settings popup and the host's draft/save lifecycle. */
export function RoomSettings({
  config,
  onChange,
  disabled = false,
}: RoomSettingsProps) {
  const { t } = useLocale();
  const winsHeadingId = useId();
  // Track cards that were auto-ticked purely from selecting a profession so
  // unticking that profession cleans them up without touching host overrides.
  const autoAddedCardsRef = useRef<Set<PlaygroundCardId>>(new Set());
  const update = (patch: Partial<RoomConfig>) => {
    if (!disabled) onChange({ ...config, ...patch });
  };
  const extraRules = config.extraRules ?? [];
  const enabledCareers: readonly Career[] = extraRules.includes("careers")
    ? (config.enabledCareers ?? CAREERS)
    : [];
  const selectedCards: readonly PlaygroundCardId[] = extraRules.includes(
    "playgroundEvents",
  )
    ? (config.playgroundCards ?? PLAYGROUND_CARDS)
    : [];
  const handleManualCardsChange = (nextCards: PlaygroundCardId[]) => {
    const chosen = new Set(nextCards);
    // Any card explicitly removed or manually toggled stops being auto-managed.
    for (const card of [...autoAddedCardsRef.current]) {
      if (!chosen.has(card)) autoAddedCardsRef.current.delete(card);
    }
    const ordered = PLAYGROUND_CARDS.filter((card) => chosen.has(card));
    const withoutEvents = extraRules.filter(
      (entry) => entry !== "playgroundEvents",
    );
    if (ordered.length === 0) {
      autoAddedCardsRef.current.clear();
      update({ extraRules: withoutEvents, playgroundCards: undefined });
    } else if (ordered.length === PLAYGROUND_CARDS.length) {
      update({
        extraRules: [...withoutEvents, "playgroundEvents"],
        playgroundCards: undefined,
      });
    } else {
      update({
        extraRules: [...withoutEvents, "playgroundEvents"],
        playgroundCards: [...ordered],
      });
    }
  };
  const handleCareersChange = (nextCareers: Career[]) => {
    const prevSet = new Set(enabledCareers);
    const chosen = new Set(nextCareers);
    const orderedCareers = CAREERS.filter((career) => chosen.has(career));
    const addedCareers = orderedCareers.filter((c) => !prevSet.has(c));
    const removedCareers = enabledCareers.filter((c) => !chosen.has(c));

    const nextCardSet = new Set(selectedCards);
    if (addedCareers.length > 0) {
      for (const card of compatiblePlaygroundCards(addedCareers)) {
        if (!nextCardSet.has(card)) {
          nextCardSet.add(card);
          autoAddedCardsRef.current.add(card);
        }
      }
    }
    if (removedCareers.length > 0 && autoAddedCardsRef.current.size > 0) {
      const stillCompatible = new Set(
        compatiblePlaygroundCards(orderedCareers),
      );
      for (const card of [...autoAddedCardsRef.current]) {
        if (!stillCompatible.has(card)) {
          nextCardSet.delete(card);
          autoAddedCardsRef.current.delete(card);
        }
      }
    }

    const orderedCards = PLAYGROUND_CARDS.filter((card) =>
      nextCardSet.has(card),
    );
    const baseRules = extraRules.filter(
      (entry) => entry !== "careers" && entry !== "playgroundEvents",
    );
    const nextExtraRules: ExtraRule[] = [
      ...baseRules,
      ...(orderedCareers.length > 0 ? (["careers"] as const) : []),
      ...(orderedCards.length > 0 ? (["playgroundEvents"] as const) : []),
    ];
    update({
      extraRules: nextExtraRules,
      enabledCareers:
        orderedCareers.length === 0 || orderedCareers.length === CAREERS.length
          ? undefined
          : [...orderedCareers],
      playgroundCards:
        orderedCards.length === 0 ||
        orderedCards.length === PLAYGROUND_CARDS.length
          ? undefined
          : [...orderedCards],
    });
  };
  return (
    <div
      className="room-settings"
      data-readonly={disabled}
      data-disabled-reason={
        disabled
          ? t(
              "Seul le chef de salle peut modifier les réglages avant la partie, une fois connecté.",
              "Only the room leader can change settings before the game, while connected.",
            )
          : undefined
      }
    >
      <div className="room-settings-country-row">
        <CountryPicker
          value={config.countryMap}
          disabled={disabled}
          onChange={(countryMap) => update({ countryMap })}
        />
        <PlayerCountPicker
          value={config.maxPlayers}
          disabled={disabled}
          onChange={(maxPlayers) => {
            const currentSize = config.boardSize ?? 32;
            const autoBoardSize =
              currentSize === recommendedBoardSize(config.maxPlayers)
                ? recommendedBoardSize(maxPlayers)
                : currentSize;
            update({ maxPlayers, boardSize: autoBoardSize });
          }}
        />
        <BoardSizePicker
          value={config.boardSize}
          maxPlayers={config.maxPlayers}
          disabled={disabled}
          onChange={(boardSize) => update({ boardSize })}
        />
      </div>
      <div className="room-settings-main">
        <NumberSetting
          label={t("Capital de départ", "Starting cash")}
          value={config.startingCash}
          max={10_000_000}
          step={10_000}
          disabled={disabled}
          onChange={(startingCash) => update({ startingCash })}
          monetary
        />
        <NumberSetting
          label={t("Salaire au départ", "Salary per lap")}
          value={config.startSalary}
          max={1_000_000}
          step={10_000}
          disabled={disabled}
          onChange={(startSalary) => update({ startSalary })}
          monetary
        />
        <NumberSetting
          label={t("Festivals initiaux", "Starting festivals")}
          value={config.festivalCount}
          max={20}
          step={1}
          disabled={disabled}
          onChange={(festivalCount) => update({ festivalCount })}
          wide
        />
        <TimeSetting
          label={t("Durée de partie", "Game duration")}
          value={config.timeLimitMinutes}
          choices={[20, 60, 120, null]}
          min={15}
          max={120}
          suffix="min"
          unlimitedLabel={t("Durée illimitée", "Unlimited duration")}
          disabled={disabled}
          onChange={(timeLimitMinutes) => update({ timeLimitMinutes })}
        />
        <TimeSetting
          label={t("Temps de décision", "Decision timer")}
          value={config.decisionSeconds}
          choices={[15, 30, 45, 60]}
          min={10}
          max={60}
          suffix="s"
          disabled={disabled}
          onChange={(decisionSeconds) => {
            if (decisionSeconds !== null) update({ decisionSeconds });
          }}
        />
        <BotDifficultySetting
          config={config}
          onChange={onChange}
          disabled={disabled}
        />
        <CardDeckSetting
          config={config}
          onChange={onChange}
          disabled={disabled}
        />
        <div className="room-settings-careers">
          <Suspense fallback={null}>
            <CareerChecklist
              selected={enabledCareers}
              disabled={disabled}
              onChange={handleCareersChange}
            />
          </Suspense>
        </div>
      </div>
      <fieldset className="room-settings-rules">
        <legend>{t("Règles personnalisées", "Custom rules")}</legend>
        <div className="room-settings-toggles">
          {TOGGLES.map(([key, fr, en]) => (
            <div className="room-setting-toggle-row" key={key}>
              <label className="room-setting-toggle">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={config[key]}
                  onChange={(event) =>
                    update({ [key]: event.currentTarget.checked })
                  }
                />
                <span>{t(fr, en)}</span>
              </label>
              {key === "constructionLoans" && (
                <RulePreview rule={key} label={t(fr, en)} />
              )}
            </div>
          ))}
        </div>
      </fieldset>
      <ExtraRulesSetting
        config={config}
        onChange={onChange}
        disabled={disabled}
        enabledCareers={enabledCareers}
        onCardsChange={handleManualCardsChange}
      />
      {config.randomnessMode === "drand" && (
        <details className="room-settings-fairness">
          <summary>{t("Source des dés", "Dice source")}</summary>
          <p>
            {t(
              "Cette ancienne salle conserve ses dés drand : chaque lancer attend un signal public et sa signature vérifiée.",
              "This older room keeps its drand dice: each roll waits for a public beacon and a verified signature.",
            )}
          </p>
        </details>
      )}
      <section
        className="room-settings-wins"
        aria-labelledby={winsHeadingId}
        aria-live="polite"
      >
        <h3 id={winsHeadingId}>
          {t(
            "Comment gagner avec ces réglages",
            "How to win with these settings",
          )}
        </h3>
        <ul>
          <li>
            {t(
              "Rester le dernier joueur en jeu après la faillite de tous les autres. Zéro en espèces ne suffit pas : les propriétés peuvent couvrir une dette.",
              "Be the last player left after everyone else goes bankrupt. Zero cash alone is not bankruptcy: properties can cover a debt.",
            )}
          </li>
          {config.resortMonopoly !== false && (
            <li>{t("Posséder les quatre plages.", "Own all four beaches.")}</li>
          )}
          {config.lineMonopoly && (
            <li>
              {t(
                "Posséder toutes les villes et plages d’un même côté du plateau.",
                "Own every city and beach on one side of the board.",
              )}
            </li>
          )}
          {config.tripleMonopoly && (
            <li>
              {t(
                "Posséder trois collections de pays complètes.",
                "Own three complete country sets.",
              )}
            </li>
          )}
          {config.timeLimitMinutes !== null && (
            <>
              <li>
                {t(
                  `Avoir le patrimoine le plus élevé après ${config.timeLimitMinutes} min : argent + valeur investie dans les propriétés.`,
                  `Have the highest net worth after ${config.timeLimitMinutes} min: cash + invested property value.`,
                  `Có tổng tài sản cao nhất sau ${config.timeLimitMinutes} phút: tiền mặt + giá trị tài sản đã đầu tư.`,
                )}
              </li>
              <li>
                {t(
                  `Si la limite de ${config.roundLimit} tours de table est atteinte avant, le patrimoine le plus élevé gagne.`,
                  `If the ${config.roundLimit}-round limit is reached first, highest net worth wins.`,
                  `Nếu chạm giới hạn ${config.roundLimit} vòng trước, người có tổng tài sản cao nhất thắng.`,
                )}
              </li>
            </>
          )}
        </ul>
        <p>
          {config.timeLimitMinutes === null
            ? t(
                "Durée illimitée : aucune limite de temps ou de tours. Seules les conditions de victoire ci-dessus terminent la partie.",
                "Unlimited duration: no time or round limit. Only the win conditions above end the game.",
              )
            : t(
                "À égalité de patrimoine : argent disponible, puis nombre de plages, puis ordre de jeu initial.",
                "Net-worth ties: most cash, then most beaches, then original turn order.",
              )}
        </p>
      </section>
    </div>
  );
}

export default RoomSettings;
