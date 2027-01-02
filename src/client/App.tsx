import { AnimatePresence, animate, motion } from "motion/react";
import type { ComponentType, CSSProperties, ErrorInfo, ReactNode } from "react";
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_COUNTRY_MAP,
  ECONOMY,
  getBoard,
  getCountryMap,
  recommendedBoardSize,
} from "../shared/board/index.js";
import type {
  GameConfig,
  GameEvent,
  PlayerState,
  PublicState,
  Seat,
  WinKind,
} from "../shared/engine/index.js";
import {
  careerOf,
  chanceDeck,
  creditOf,
  decisionWindow,
  getProperty,
  legalActions,
  netSaleRefund,
  netWorth,
  propertyRent,
  resortFestivals,
  ruleOn,
} from "../shared/engine/index.js";
import type {
  RandomnessStatus,
  RoomConfig,
  RoomCredentials,
} from "../shared/protocol/index.js";
import { RoomCodeSchema, RoomConfigSchema } from "../shared/protocol/index.js";
import { BOARD_ZOOM } from "./board-view.js";
import {
  characterPreference,
  seatAppearance,
} from "./characters/appearance-store.js";
import {
  director,
  useDirector,
  useReducedMotion,
} from "./director/director.js";
import { translate as t, useLocale } from "./i18n.js";
import {
  enterRoom,
  forgetCredentials,
  readCredentials,
  useRoom,
} from "./net/room.js";
import {
  type PingState,
  useCloudflarePing,
} from "./net/use-cloudflare-ping.js";
import { useAtmosphere } from "./settings/atmosphere.js";
import { updateSettings, useSettings } from "./settings/store.js";
import ActionButton from "./ui/ActionButton.js";
import AtmospherePicker from "./ui/AtmospherePicker.js";
import {
  fullMoney,
  levelName,
  money,
  PLAYER_COLORS,
  TILE_ICONS,
  tileColor,
  tileName,
  tilePrice,
} from "./ui/board-display.js";
import {
  boardPickActions,
  boardPickKey,
  isBoardPick,
} from "./ui/board-pick.js";
import { botDifficultyName } from "./ui/bot-display.js";
import CareerTag from "./ui/CareerTag.js";
import Changelog from "./ui/Changelog.js";
import {
  BoardSizePicker,
  CountryPicker,
  PlayerCountPicker,
} from "./ui/CountryPicker.js";
import { cardName } from "./ui/card-names.js";
import Icon from "./ui/Icon.js";
import InvitationEntry from "./ui/InvitationEntry.js";
import LanguagePicker from "./ui/LanguagePicker.js";
import type { SettingsTab } from "./ui/PauseMenu.js";
import {
  deviceSeats,
  LobbySeats,
  PlayerAvatar,
  ReturnToLobby,
  RoomLeaderPicker,
  RoomLock,
  WaitingNotice,
  WaitingRoom,
} from "./ui/RoomPeople.js";
import { QuickSettings } from "./ui/RoomSettings.js";
import StreamerToggle from "./ui/StreamerToggle.js";
import "./App.css";
import "./phone-landscape.css";
import "./portrait.css";

// Board textures are painted once, so the display face has to be there first. A
// failed or slow font never holds the board back: the fallback face paints it.
const boardFont = () =>
  Promise.race([
    document.fonts.load("900 40px 'Paytone One'", "Aạ").catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2_500)),
  ]);
const BoardScene = lazy(async () => {
  const [scene] = await Promise.all([
    import("./scene/BoardScene.js"),
    boardFont(),
  ]);
  return scene;
});
const CharacterStudio = lazy(() => import("./ui/CharacterStudio.js"));
const Playground = lazy(() => import("./ui/Playground.js"));
/**
 * `lazy` that a match fetches ahead. React waits up to 300 ms before it swaps
 * a fallback for a chunk; one that is already here renders in the same frame.
 */
function preloadable<P>(load: () => Promise<{ default: ComponentType<P> }>) {
  type Module = Awaited<ReturnType<typeof load>>;
  let ready: PromiseLike<Module> | undefined;
  const preload = async () => {
    const module = await load();
    // biome-ignore lint/suspicious/noThenProperty: React reads a settled chunk from a synchronous thenable.
    ready = { then: (use) => use?.(module) as never };
    return module;
  };
  return Object.assign(
    lazy(() => (ready as Promise<Module>) ?? preload()),
    { preload },
  );
}
// Match-only card, dialog and decision UI stays out of the lobby download.
const CardMoment = preloadable(() => import("./ui/CardMoment.js"));
const CityCard = preloadable(() => import("./ui/CityCard.js"));
const DecisionPanel = preloadable(() => import("./ui/DecisionPanel.js"));
const DiceExplanation = lazy(() => import("./ui/DiceExplanation.js"));
const EconomyStatus = lazy(() => import("./ui/EconomyStatus.js"));
const FullscreenToggle = lazy(() => import("./ui/FullscreenToggle.js"));
const HeldCardHand = lazy(() => import("./ui/HeldCardHand.js"));
const LuckCardHelp = lazy(() => import("./ui/LuckCardHelp.js"));
const PauseMenu = preloadable(() => import("./ui/PauseMenu.js"));
const StartOrderMoment = lazy(() => import("./ui/StartOrderMoment.js"));
const DEFAULT_CONFIG = RoomConfigSchema.parse({});
class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Keep the accessible board available without WebGL. */
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? "brand-small" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      gotour<span className="brand-dot">.</span>
    </span>
  );
}
function MoneyCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  const counter = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      previous.current = value;
      return;
    }
    const controls = animate(previous.current, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (amount) => setDisplay(Math.round(amount)),
    });
    // Money that lands gives the purse a punch; money that leaves does not.
    const punch =
      value > previous.current && counter.current
        ? animate(
            counter.current,
            { scale: [1, 1.15, 1] },
            { duration: 0.42, ease: [0.34, 1.56, 0.64, 1] },
          )
        : null;
    previous.current = value;
    return () => {
      controls.stop();
      punch?.complete();
    };
  }, [value, reducedMotion]);
  return (
    <span ref={counter} className="money-counter">
      {/* The narrow space of French grouping vanishes between outlined digits. */}
      {fullMoney(display).replaceAll("\u202f", "\u00a0")}
    </span>
  );
}

function victoryReason(kind: WinKind) {
  const reasons: Record<WinKind, string> = {
    "last-standing": t(
      "Tous les autres joueurs ont fait faillite.",
      "All other players went bankrupt.",
    ),
    "triple-monopoly": t(
      "Trois collections complètes.",
      "Three complete city groups.",
    ),
    "line-monopoly": t(
      "Une ligne entière du plateau à votre nom.",
      "You own every property on one side of the board.",
    ),
    "resort-monopoly": t(
      "Toutes les destinations de vacances réunies.",
      "You own all four beaches.",
    ),
    "round-limit": t(
      "La plus grande fortune à la fin des manches.",
      "Highest net worth at the round limit.",
    ),
    "time-limit": t(
      "La plus grande fortune à la fin du temps imparti.",
      "Highest net worth when time runs out.",
    ),
  };
  return reasons[kind];
}

function MatchResults({
  players,
  result,
  leader,
  leaderName,
  disabled,
  onLobby,
  onLeave,
  onJournal,
  leaving,
}: {
  players: readonly PlayerState[];
  result: NonNullable<PublicState["result"]>;
  /** Only the room leader brings everyone back for another game. */
  leader: boolean;
  leaderName: string | undefined;
  disabled: boolean;
  onLobby: () => void;
  onLeave: () => void;
  onJournal: (button: HTMLButtonElement) => void;
  leaving: boolean;
}) {
  const winner = players.find((player) => player.seat === result.winner);
  const winnerWealth =
    result.standings.find((standing) => standing.seat === result.winner)
      ?.netWorth ?? 0;
  return (
    <>
      <div
        className="winner-portrait"
        style={
          { "--player-color": PLAYER_COLORS[result.winner] } as CSSProperties
        }
      >
        <PlayerAvatar seat={result.winner} />
        <span className="winner-trophy" aria-hidden="true">
          <Icon name="trophy" size={31} />
        </span>
      </div>
      <p className="victory-call">{t("Victoire !", "Victory!")}</p>
      <h2 id="winner-heading">
        {winner?.name}
        <span>{t("remporte la partie", "wins the game")}</span>
      </h2>
      <p className="victory-reason">{victoryReason(result.kind)}</p>
      <div className="winner-wealth">
        <span>{t("Fortune finale", "Final net worth")}</span>
        <strong>{money(winnerWealth)}</strong>
      </div>
      <div className="standings-label">
        <span>{t("Classement final", "Final standings")}</span>
        <span>{t("Argent + propriétés", "Cash + properties")}</span>
      </div>
      <ol className="standings">
        {result.standings.map((standing, index) => (
          <li
            key={standing.seat}
            data-winner={standing.seat === result.winner}
            style={
              {
                "--player-color": PLAYER_COLORS[standing.seat],
              } as CSSProperties
            }
          >
            <span className="standing-rank">{index + 1}</span>
            <span className="standing-color" aria-hidden="true" />
            <b>
              {players.find((player) => player.seat === standing.seat)?.name}
            </b>
            <strong>{money(standing.netWorth)}</strong>
          </li>
        ))}
      </ol>
      {leader ? (
        <ReturnToLobby
          finished
          disabled={disabled || leaving}
          onConfirm={onLobby}
        />
      ) : (
        <p className="results-leader-note">
          {t(
            `${leaderName ?? "Le chef de salle"} peut ramener tout le monde au salon pour une autre partie.`,
            `${leaderName ?? "The room leader"} can bring everyone back to the lobby for another game.`,
            `${leaderName ?? "Chủ phòng"} có thể đưa mọi người về phòng chờ để chơi trận khác.`,
          )}
        </p>
      )}
      <ActionButton
        type="button"
        className="button secondary"
        onClick={onLeave}
        disabled={leaving}
        disabledReason={t(
          "Vous quittez la salle. Veuillez patienter.",
          "You are leaving the room. Please wait.",
        )}
      >
        {t("Quitter la salle", "Leave the room")}
      </ActionButton>
      <button
        type="button"
        className="text-button"
        onClick={(event) => onJournal(event.currentTarget)}
      >
        {t("Voir le journal de la partie", "View game log")}
        <Icon name="journal" size={16} />
      </button>
    </>
  );
}

function BoardFallback({
  state,
  onSelect,
  saleTargets,
  saleSelected,
  saleBlocked = false,
  targets,
  picked,
  config,
}: {
  state: PublicState | null;
  onSelect: (tile: number) => void;
  saleTargets?: readonly number[];
  saleSelected?: number | null;
  saleBlocked?: boolean;
  targets?: readonly number[] | null;
  picked?: number | null;
  config?: GameConfig;
}) {
  const choices = targets ?? saleTargets;
  const chosen = targets != null ? picked : saleSelected;
  const boardConfig = state?.config ?? config;
  return (
    <section
      className="flat-board"
      data-sale-active={saleTargets !== undefined}
      data-pick-active={targets != null}
      aria-label={t("Plateau accessible", "Accessible board")}
    >
      <p className="flat-board-note">
        {t("Vue légère du plateau", "Simple board view")}
      </p>
      {getBoard(boardConfig).map((tile) => {
        const owner = state ? getProperty(state, tile.index)?.owner : null;
        return (
          <ActionButton
            type="button"
            key={tile.index}
            style={
              {
                "--tile-color": tileColor(tile.index, boardConfig),
              } as CSSProperties
            }
            data-sale={saleTargets?.includes(tile.index) || undefined}
            data-pick={targets?.includes(tile.index) || undefined}
            aria-pressed={
              choices?.includes(tile.index) ? chosen === tile.index : undefined
            }
            aria-label={
              state && saleTargets?.includes(tile.index)
                ? t(
                    `Choisir ${tileName(tile.index, boardConfig)} à vendre · ${money(netSaleRefund(state, state.pending?.seat ?? state.activeSeat, tile.index))}`,
                    `Select ${tileName(tile.index, boardConfig)} to sell · ${money(netSaleRefund(state, state.pending?.seat ?? state.activeSeat, tile.index))}`,
                    `Chọn bán ${tileName(tile.index, boardConfig)} · ${money(netSaleRefund(state, state.pending?.seat ?? state.activeSeat, tile.index))}`,
                  )
                : undefined
            }
            disabledReason={
              saleBlocked
                ? t(
                    "Attendez la fin de l’action en cours.",
                    "Wait for the current action to finish.",
                  )
                : t(
                    "Choisissez une propriété en surbrillance disponible pour cette action.",
                    "Choose a highlighted property available for this action.",
                  )
            }
            disabled={
              choices !== undefined &&
              (saleBlocked || !choices.includes(tile.index))
            }
            onClick={() => onSelect(tile.index)}
          >
            <span>{tileName(tile.index, boardConfig)}</span>
            <b
              style={
                owner != null ? { color: PLAYER_COLORS[owner] } : undefined
              }
            >
              {state && saleTargets?.includes(tile.index)
                ? `+${money(netSaleRefund(state, state.pending?.seat ?? state.activeSeat, tile.index))}`
                : state && owner != null
                  ? money(propertyRent(state, tile.index))
                  : tilePrice(
                        tile.index,
                        state ?? (config ? { config } : null),
                      ) != null
                    ? money(
                        tilePrice(
                          tile.index,
                          state ?? (config ? { config } : null),
                        ) ?? 0,
                      )
                    : TILE_ICONS[tile.kind]}
            </b>
          </ActionButton>
        );
      })}
    </section>
  );
}

function eventText(event: GameEvent, state: PublicState): ReactNode | null {
  const name = (seat: PlayerState["seat"]) => (
    <strong
      className="journal-player"
      data-seat={seat}
      style={{ color: PLAYER_COLORS[seat] }}
    >
      {state.players.find((player) => player.seat === seat)?.name ??
        t("Un joueur", "A player")}
    </strong>
  );
  /** Card effects name the hit city's owner, so everyone sees who was affected. */
  const owner = (tile: number) => {
    const seat = getProperty(state, tile)?.owner;
    return seat == null ? t("la banque", "the bank") : name(seat);
  };
  const entry = (
    icon: Parameters<typeof Icon>[0]["name"],
    content: ReactNode,
  ) => (
    <>
      <Icon name={icon} size={16} />
      <span className="journal-event-text">{content}</span>
    </>
  );
  switch (event.type) {
    case "DiceRolled":
      return entry(
        "dice",
        <>
          {name(event.seat)}{" "}
          {t(
            `lance ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Double !" : ""}`,
            `rolls ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Doubles!" : ""}`,
            `đổ ${event.dice[0]} + ${event.dice[1]} = ${event.dice[0] + event.dice[1]}${event.isDouble ? " · Đổ đôi!" : ""}`,
          )}
        </>,
      );
    case "PropertyBought":
      return entry(
        "buy",
        <>
          {name(event.seat)}{" "}
          {t(
            `achète ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `buys ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `mua ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
          )}
        </>,
      );
    case "PropertyUpgraded":
      return entry(
        "build",
        <>
          {name(event.seat)}{" "}
          {t(
            `construit à ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
            `builds in ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
            `xây ở ${tileName(event.tile, state.config)} · ${levelName(event.level)}`,
          )}
        </>,
      );
    case "BoughtOut":
      return entry(
        "buy",
        <>
          {name(event.seat)}{" "}
          {t(
            `rachète ${tileName(event.tile, state.config)} à`,
            `buys out ${tileName(event.tile, state.config)} from`,
            `mua lại ${tileName(event.tile, state.config)} từ`,
          )}{" "}
          {name(event.previousOwner)} · {money(event.amount)}
        </>,
      );
    case "PropertySold":
      return entry(
        "sell",
        <>
          {name(event.seat)}{" "}
          {t(
            `vend ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `sells ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
            `bán ${tileName(event.tile, state.config)} · ${money(event.amount)}`,
          )}
        </>,
      );
    case "RentPaid":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `paie ${money(event.amount)} à`,
            `pays ${money(event.amount)} to`,
            `trả ${money(event.amount)} cho`,
          )}{" "}
          {name(event.owner)}
        </>,
      );
    case "SalaryPaid":
      return entry(
        "bank",
        <>
          {name(event.seat)}{" "}
          {t(
            `reçoit ${money(event.amount)} au départ`,
            `receives ${money(event.amount)} at Start`,
            `nhận ${money(event.amount)} ở Bắt Đầu`,
          )}
        </>,
      );
    case "CardDrawn": {
      const deckLabel =
        event.deckKind === "fortune"
          ? t("Destin", "Fortune", "Khí Vận")
          : t("Chance", "Chance", "Cơ Hội");
      return entry(
        "journal",
        <>
          {name(event.seat)}{" "}
          {t(
            `tire (${deckLabel}) « ${cardName(event.card)} »`,
            `draws (${deckLabel}) “${cardName(event.card)}”`,
            `rút thẻ ${deckLabel}: « ${cardName(event.card)} »`,
          )}
          {event.roll !== undefined &&
            t(
              ` · dé ${event.roll}`,
              ` · die ${event.roll}`,
              ` · xúc xắc ${event.roll}`,
            )}
        </>,
      );
    }
    case "PropertyDowngraded":
      return entry(
        "build",
        <>
          {tileName(event.tile, state.config)} ({owner(event.tile)}){" "}
          {t("perd un bâtiment", "loses a building")}
        </>,
      );
    case "PowerCut":
      return entry(
        "build",
        <>
          {name(event.seat)}{" "}
          {t(
            `coupe le courant à ${tileName(event.tile, state.config)}`,
            `cuts the power in ${tileName(event.tile, state.config)}`,
            `cắt điện ${tileName(event.tile, state.config)}`,
          )}{" "}
          ({owner(event.tile)})
        </>,
      );
    case "ShieldRaised":
      return entry(
        "shield",
        <>
          {name(event.seat)}{" "}
          {t(
            `protège ${tileName(event.tile, state.config)}`,
            `shields ${tileName(event.tile, state.config)}`,
            `dựng lá chắn cho ${tileName(event.tile, state.config)}`,
          )}
        </>,
      );
    case "ShieldBroken":
      return entry(
        "shield",
        <>
          {t(
            `Le bouclier de ${tileName(event.tile, state.config)}`,
            `The shield on ${tileName(event.tile, state.config)}`,
            `Lá chắn ở ${tileName(event.tile, state.config)}`,
          )}{" "}
          ({owner(event.tile)}){" "}
          {t("bloque l’attaque de", "blocks the attack from")}{" "}
          {name(event.seat)}
        </>,
      );
    case "PropertyGiven":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `offre ${tileName(event.tile, state.config)} à`,
            `gives ${tileName(event.tile, state.config)} to`,
            `tặng ${tileName(event.tile, state.config)} cho`,
          )}{" "}
          {name(event.to)}
        </>,
      );
    case "PropertiesSwapped":
      return entry(
        "people",
        <>
          {name(event.seat)}{" "}
          {t(
            `échange ${tileName(event.tile, state.config)} contre ${tileName(event.otherTile, state.config)} avec`,
            `swaps ${tileName(event.tile, state.config)} for ${tileName(event.otherTile, state.config)} with`,
            `đổi ${tileName(event.tile, state.config)} lấy ${tileName(event.otherTile, state.config)} với`,
          )}{" "}
          {name(event.otherSeat)}
        </>,
      );
    case "CardUsed":
      return entry(
        "journal",
        <>
          {name(event.seat)}{" "}
          {t(
            `joue « ${cardName(event.card)} »`,
            `plays “${cardName(event.card)}”`,
            `dùng thẻ “${cardName(event.card)}”`,
          )}
        </>,
      );
    case "PlayerBankrupt":
      return entry(
        "bank",
        <>
          {name(event.seat)} {t("fait faillite", "goes bankrupt")}
        </>,
      );
    case "SentToIsland":
      return entry(
        "pin",
        <>
          {name(event.seat)} {t("séjourne sur l’île", "arrives on the island")}
        </>,
      );
    case "LeftIsland":
      return entry(
        "exit",
        <>
          {name(event.seat)} {t("quitte l’île", "leaves the island")}
        </>,
      );
    case "ChampionshipChanged":
      return event.host
        ? entry(
            "crown",
            t(
              `Championnat à ${tileName(event.host.tile, state.config)} · loyers ×${event.host.multiplier}`,
              `Championship in ${tileName(event.host.tile, state.config)} · rent ×${event.host.multiplier}`,
              `Giải vô địch ở ${tileName(event.host.tile, state.config)} · tiền thuê ×${event.host.multiplier}`,
            ),
          )
        : null;
    case "MoneyTransferred":
      if (
        (event.reason === "BankLoan" || event.reason === "ConstructionLoan") &&
        event.from === null &&
        event.to !== null
      )
        return entry(
          "bank",
          <>
            {name(event.to)}{" "}
            {t(
              "emprunte à la banque",
              "borrows from the bank",
              "vay ngân hàng",
            )}{" "}
            · {money(event.amount)}
          </>,
        );
      if (
        (event.reason === "BankLoan" || event.reason === "ConstructionLoan") &&
        event.from !== null &&
        event.to === null
      )
        return entry(
          "bank",
          <>
            {name(event.from)}{" "}
            {t("rembourse la banque", "repays the bank", "trả nợ ngân hàng")} ·{" "}
            {money(event.amount)}
          </>,
        );
      if (event.reason === "HuiContribution" && event.from !== null)
        return entry(
          "bank",
          <>
            {name(event.from)}{" "}
            {t("cotise à la tontine", "contributes to the circle", "đóng hụi")}{" "}
            · {money(event.amount)}
          </>,
        );
      if (event.reason === "HuiInterest" && event.from !== null)
        return entry(
          "bank",
          <>
            {name(event.from)}{" "}
            {t("verse les intérêts", "pays bid interest", "trả lãi hụi")} ·{" "}
            {money(event.amount)}
          </>,
        );
      if (
        (event.reason === "HuiPayout" || event.reason === "HuiFinal") &&
        event.to !== null
      )
        return entry(
          "bank",
          <>
            {name(event.to)}{" "}
            {event.reason === "HuiFinal"
              ? t(
                  "reçoit la cagnotte et les intérêts",
                  "collects the final pot with interest",
                  "hốt chót cả quỹ và lãi",
                )
              : t("reçoit la cagnotte", "collects the pot", "hốt hụi")}{" "}
            · {money(event.amount)}
          </>,
        );
      return entry(
        event.from === null || event.to === null ? "bank" : "people",
        <>
          {event.from === null ? t("La banque", "The bank") : name(event.from)}{" "}
          {t(
            `verse ${money(event.amount)} à`,
            `pays ${money(event.amount)} to`,
            `trả ${money(event.amount)} cho`,
          )}{" "}
          {event.to === null ? t("la banque", "the bank") : name(event.to)}
        </>,
      );
    case "CreditChanged":
      return entry(
        "bank",
        <>
          {name(event.seat)}{" "}
          {t(
            `passe au rang de crédit ${event.tier}`,
            `moves to credit tier ${event.tier}`,
            `đạt hạng tín dụng ${event.tier}`,
          )}
        </>,
      );
    case "ForeclosureChanged":
      return entry(
        "bank",
        event.debt === null
          ? t(
              `${tileName(event.tile, state.config)} est libéré de saisie`,
              `${tileName(event.tile, state.config)} is released from foreclosure`,
              `${tileName(event.tile, state.config)} đã được giải tỏa phong tỏa`,
            )
          : t(
              `${tileName(event.tile, state.config)} est saisi · dette ${money(event.debt)}`,
              `${tileName(event.tile, state.config)} is foreclosed · debt ${money(event.debt)}`,
              `${tileName(event.tile, state.config)} bị tịch thu · nợ ${money(event.debt)}`,
            ),
      );
    case "GameOver":
      return entry(
        "trophy",
        <>
          {name(event.winner)} {t("remporte la partie", "wins the game")}
        </>,
      );
    default:
      return null;
  }
}

function RandomnessPanel({
  value,
  mode,
  onHelp,
  expanded = false,
}: {
  value: RandomnessStatus | null;
  mode: RoomConfig["randomnessMode"];
  onHelp: () => void;
  expanded?: boolean;
}) {
  const proof = value?.proof;
  const commitment = value?.commitment ?? proof;
  function downloadProof() {
    if (!proof) return;
    const href = URL.createObjectURL(
      new Blob([JSON.stringify(proof, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = href;
    link.download = `polytour-dice-${proof.round ?? "crypto"}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  if (mode === "secure") {
    return (
      <details className="proof-panel" open={expanded}>
        <summary>
          <span className="proof-indicator" />
          {t("Dés cryptographiques serveur", "Server-generated dice")}
          <span>↗</span>
        </summary>
        <div className="proof-body">
          {proof ? (
            <p className="proof-result">
              {t(
                `Dernier lancer : ${proof.dice[0]} + ${proof.dice[1]}`,
                `Last roll: ${proof.dice[0]} + ${proof.dice[1]}`,
                `Lượt đổ gần nhất: ${proof.dice[0]} + ${proof.dice[1]}`,
              )}
            </p>
          ) : (
            <p>{t("Aucun lancer pour le moment.", "No rolls yet.")}</p>
          )}
          <button type="button" className="text-button" onClick={onHelp}>
            {t("Comment fonctionnent les dés ?", "How are the dice rolled?")}
          </button>
        </div>
      </details>
    );
  }
  return (
    <details className="proof-panel" open={expanded}>
      <summary>
        <span
          className={`proof-indicator ${proof?.verified ? "verified" : ""}`}
        />
        {proof?.verified
          ? t("Dernier lancer vérifié", "Last roll verified")
          : t("Dés vérifiables · drand", "Verifiable dice · drand")}
        <span>↗</span>
      </summary>
      <div className="proof-body">
        <p>
          {t(
            "Un signal public futur est choisi avant de connaître son résultat. Le serveur vérifie sa signature, puis transforme les octets en deux dés sans biais de modulo.",
            "A future public beacon round is chosen before its result is known. The server verifies the signature and derives two dice without modulo bias.",
          )}
        </p>
        {commitment && (
          <dl>
            <div>
              <dt>{t("Tour fixé", "Committed round")}</dt>
              <dd>
                {commitment.round ?? t("Crypto serveur", "Server randomness")}
              </dd>
            </div>
            <div>
              <dt>{t("Contexte", "Context")}</dt>
              <dd className="proof-value">{commitment.context}</dd>
            </div>
          </dl>
        )}
        {proof && (
          <>
            <p className="proof-result">
              {t(
                `Dés : ${proof.dice[0]} + ${proof.dice[1]}`,
                `Dice: ${proof.dice[0]} + ${proof.dice[1]}`,
                `Xúc xắc: ${proof.dice[0]} + ${proof.dice[1]}`,
              )}{" "}
              ·{" "}
              {proof.verified
                ? t(
                    "Signature vérifiée par le serveur",
                    "Signature verified by the server",
                  )
                : t(
                    "Source cryptographique serveur",
                    "Server cryptographic source",
                  )}
            </p>
            {proof.randomness && (
              <label>
                {t("Aléa public", "Public randomness")}
                <input
                  readOnly
                  value={proof.randomness}
                  aria-label={t("Aléa public drand", "Public drand randomness")}
                />
              </label>
            )}
            {proof.signature && (
              <label>
                Signature
                <input
                  readOnly
                  value={proof.signature}
                  aria-label={t(
                    "Signature du signal drand",
                    "drand beacon signature",
                  )}
                />
              </label>
            )}
            <button
              type="button"
              className="text-button"
              onClick={() =>
                void navigator.clipboard.writeText(
                  JSON.stringify(proof, null, 2),
                )
              }
            >
              {t("Copier la preuve", "Copy proof")}
              <Icon name="copy" size={15} />
            </button>
            <button
              type="button"
              className="text-button proof-download"
              onClick={downloadProof}
            >
              {t("Télécharger la preuve ↓", "Download proof ↓")}
            </button>
          </>
        )}
        {!commitment && (
          <p className="field-note">
            {t(
              "La preuve apparaîtra après le premier lancer.",
              "The proof appears after the first roll.",
            )}
          </p>
        )}
        <a
          href="https://docs.drand.love/developer/clients/"
          target="_blank"
          rel="noreferrer"
        >
          {t("Comprendre drand ↗", "About drand ↗")}
        </a>
      </div>
    </details>
  );
}
function Help({
  open,
  onClose,
  mode,
  config,
}: {
  open: boolean;
  onClose: () => void;
  mode: RoomConfig["randomnessMode"];
  config: GameConfig;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="help-dialog"
      aria-labelledby="help-heading"
      onCancel={onClose}
      onClose={onClose}
    >
      <div className="help-top">
        <h2 id="help-heading">{t("Comment jouer", "How to play")}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer les règles", "Close rules")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <p>
        {t(
          "Une partie de 2 à 8 joueurs sur 21 cartes, avec des amis ou des bots.",
          "Two to eight players across 21 maps, with friends or bots.",
          "Chơi từ 2 đến 8 người trên 21 bản đồ cùng bạn bè hoặc máy.",
        )}
      </p>
      <button
        type="button"
        className="text-button help-card-shortcut"
        onClick={() =>
          dialog.current?.querySelector<HTMLElement>(".help-cards h3")?.focus()
        }
      >
        {t(
          `Voir les ${new Set(chanceDeck(config)).size} cartes Chance & Destin`,
          `View all ${new Set(chanceDeck(config)).size} Chance & Fortune cards`,
          `Xem toàn bộ ${new Set(chanceDeck(config)).size} lá Cơ Hội & Khí Vận`,
        )}
        <Icon name="arrow" size={15} />
      </button>
      <ol className="rules-list">
        <li>
          <b>{t("Lancez et voyagez", "Roll and move")}</b>
          <span>
            {t(
              "Deux dés vous déplacent. Un double vous offre un nouveau lancer si cette option est activée ; trois doubles vous envoient sur l’île.",
              "Move using two dice. Doubles grant another roll when that rule is enabled; three doubles send you to the island.",
            )}
          </span>
        </li>
        <li>
          <b>{t("Achetez et construisez", "Buy and build")}</b>
          <span>
            {t(
              "Choisissez un terrain ou un bâtiment. Vos visiteurs paient le loyer ; les collections de villes, les festivals et le championnat l’augmentent.",
              "Choose land or a building. Other players pay rent when they land there; complete city groups, festivals and the championship increase the rent.",
            )}
          </span>
        </li>
        <li>
          <b>{t("Gardez une réserve", "Keep cash in reserve")}</b>
          <span>
            {t(
              "Un rachat peut renverser la partie. Vendez des propriétés si vous devez payer plus que votre trésorerie.",
              "A buyout can change ownership. Sell properties if a payment exceeds your cash.",
            )}
          </span>
        </li>
        <li>
          <b>{t("Visez la victoire", "Winning the game")}</b>
          <span>
            {t(
              "Dernier joueur debout, trois collections complètes, une ligne complète ou les quatre plages : plusieurs routes mènent à la victoire selon les réglages. À la fin du temps, la fortune totale départage les joueurs.",
              "Win by being the last player standing, completing three city groups, owning a whole side or all four beaches, depending on the room settings. When time runs out, highest net worth wins.",
            )}
          </span>
        </li>
      </ol>
      {open && (
        <Suspense fallback={null}>
          <LuckCardHelp config={config} />
        </Suspense>
      )}
      <section className="help-dice" aria-labelledby="help-dice-heading">
        <h3 id="help-dice-heading">
          {t("Le tirage des dés", "How dice are rolled")}
        </h3>
        {mode === "secure" ? (
          <Suspense fallback={null}>
            <DiceExplanation />
          </Suspense>
        ) : (
          <p>
            {t(
              "Cette ancienne salle conserve ses dés drand : chaque lancer attend un signal public et sa signature vérifiée.",
              "This older room keeps its drand dice: each roll waits for a public beacon and a verified signature.",
            )}
          </p>
        )}
      </section>
      <button type="button" className="button primary" onClick={onClose}>
        {t("C’est parti", "Got it")}
        <Icon name="arrow" />
      </button>
    </dialog>
  );
}

function MatchClock({
  deadline,
  finished,
  pausedAt,
}: {
  deadline: number | null;
  finished: boolean;
  pausedAt: number | null;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (finished || deadline === null || pausedAt !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline, finished, pausedAt]);
  if (deadline === null) return null;
  const seconds = finished
    ? 0
    : Math.max(0, Math.ceil((deadline - (pausedAt ?? now)) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const text = `${hours ? `${hours}:` : ""}${hours ? String(minutes).padStart(2, "0") : minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <time
      className="match-clock"
      dateTime={`PT${seconds}S`}
      title={t("Temps de partie restant", "Time remaining")}
    >
      {text}
    </time>
  );
}

// The deciding player's remaining time, as a bar under their name. The engine's
// deadline also holds the animations that open the decision, so the bar waits
// at full until the player's own window starts, then drains in real time.
// CSS runs the drain: no per-second re-render, and it stays smooth.
function TurnTimer({
  pending,
  config,
  pausedAt,
}: {
  pending: PublicState["pending"];
  config: GameConfig;
  pausedAt: number | null;
}) {
  const startedAt = useRef(pausedAt ?? Date.now());
  if (!pending) return <div className="player-timer" aria-hidden="true" />;
  const windowMs = decisionWindow(config, pending.kind);
  const delay = pending.deadline - windowMs - startedAt.current;
  return (
    <div className="player-timer" aria-hidden="true">
      <span
        className="player-timer-fill"
        style={
          {
            "--timer-window": `${windowMs}ms`,
            "--timer-delay": `${delay}ms`,
            animationPlayState: pausedAt !== null ? "paused" : "running",
          } as CSSProperties
        }
      />
    </div>
  );
}

type GameTool = "journal" | "proof" | "room" | null;

function NetworkStatus({
  ping,
  className,
  onClick,
}: {
  ping: PingState;
  className: string;
  onClick: () => void;
}) {
  const point =
    ping.status === "success"
      ? (ping.value.colo ?? (ping.value.runtime === "local" ? "Local" : "-"))
      : "-";
  const latency =
    ping.status === "success" ? `${ping.value.latencyMs} ms` : "- ms";
  return (
    <button
      type="button"
      className={`network-status ${className}`}
      aria-label={t("Débogage réseau", "Network debug")}
      aria-haspopup="dialog"
      title={t(
        "Ouvrir le débogage réseau. Dernière mesure du ping Cloudflare.",
        "Open network debug. Last Cloudflare ping measurement.",
      )}
      onClick={onClick}
    >
      <span role="status" aria-live="off">
        {point} · {latency}
      </span>
    </button>
  );
}

const saveBoardZoom = (boardZoom: number) => updateSettings({ boardZoom });

// THESIS: The PC board fills the screen; the interface occupies its unused corners.
// OWN-WORLD: sky blue, ivory toy controls, four colored pawn identities, physical buttons.
// STORY: watch the board, make the current choice, open a tool only when needed.
// FIRST VIEWPORT: four corner players, discreet top controls, one context action at the bottom.
// FORM: the user's pinned isometric board-game reference; the scene remains the main surface.
function MatchView({
  game,
  credentials,
  room,
  config,
  selected,
  onSelect,
  viewResetKey,
  onViewReset,
  streamer,
  onStreamerChange,
  copied,
  copyRoom,
  onLeave,
  onHelp,
  debug,
  cloudflarePing,
}: {
  game: PublicState;
  credentials: RoomCredentials;
  room: ReturnType<typeof useRoom>;
  config: RoomConfig;
  selected: number | null;
  onSelect: (tile: number) => void;
  /** Bumped to put the board back to its default framing. */
  viewResetKey: number;
  onViewReset: () => void;
  streamer: boolean;
  onStreamerChange: (enabled: boolean) => void;
  copied: boolean;
  copyRoom: () => Promise<void>;
  onLeave: () => void;
  onHelp: () => void;
  debug: boolean;
  cloudflarePing: PingState;
}) {
  const { locale } = useLocale();
  const {
    boardZoom: zoom,
    boardViewLocked: viewLocked,
    graphics,
  } = useSettings();
  const lowGraphics = graphics === "low";
  useEffect(() => {
    // A failed fetch is retried, and reported, when the part is opened.
    for (const part of [CardMoment, CityCard, DecisionPanel, PauseMenu])
      part.preload().catch(() => undefined);
  }, []);
  const [boardZoomAvailable, setBoardZoomAvailable] = useState(false);
  const { serverState, busy, history, reducedMotion } = useDirector();
  const [pauseOpen, setPauseOpen] = useState(game.pause?.kind === "paused");
  const [pauseSettingsTab, setPauseSettingsTab] = useState<SettingsTab>();
  const soloMenuPause = useRef(game.pause?.kind === "paused");
  // Panels opened only to be read leave a solo game running.
  const menuShouldPause = useRef(true);
  const [menuPauses, setMenuPauses] = useState(true);
  const soloObservedPause = useRef(game.pause?.kind === "paused");
  const [tool, setTool] = useState<GameTool>(null);
  const [cameraMode, setCameraMode] = useState<"overview" | "first-person">(
    "overview",
  );
  const [fpSeatOverride, setFpSeatOverride] = useState<Seat | null>(null);
  const [rollAnchor, setRollAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [saleSelection, setSaleSelection] = useState<{
    gameId: string;
    pending: PublicState["pending"];
    tile: number;
  } | null>(null);
  const overlayTrigger = useRef<HTMLButtonElement | null>(null);
  const toolRef = useRef<HTMLElement | null>(null);
  const decidingSeat = game.pending?.seat ?? game.activeSeat;
  const authoritative = serverState ?? game;
  // This screen plays its own seat and any local players sharing it. Whoever
  // of them decides now is the seat it acts for; someone waiting acts for none.
  const own = room.you?.seat ?? null;
  const mySeats = deviceSeats(room.lobby, own);
  const humans = authoritative.players.filter(
    (player) => player.control === "human" && !player.bankrupt,
  );
  const pauseSeats = humans.filter((player) => mySeats.includes(player.seat));
  const pauseSeat = pauseSeats[0]?.seat ?? null;
  const solo = humans.length === 1;
  const pausedAt =
    authoritative.pause?.kind === "paused"
      ? authoritative.pause.startedAt
      : null;
  const pauseBlocked =
    room.pending ||
    room.leaving ||
    room.connection !== "online" ||
    (room.randomness !== null && room.randomness.status !== "resolved");
  const pauseAnnouncement = authoritative.pause
    ? `${authoritative.pause.kind}:${authoritative.pause.kind === "vote" ? authoritative.pause.deadline : authoritative.pause.startedAt}`
    : null;
  useEffect(() => {
    if (pauseAnnouncement && !solo) {
      setTool(null);
      setInspectorOpen(false);
      setPauseSettingsTab(undefined);
      setPauseOpen(true);
    }
  }, [pauseAnnouncement, solo]);
  // Only this tab's menu lifecycle can automatically resume its solo pause.
  // Another tab may keep its menu closed without undoing the shared pause.
  useEffect(() => {
    if (
      !solo ||
      pauseSeat === null ||
      pauseBlocked ||
      authoritative.status !== "active"
    )
      return;
    if (authoritative.pause?.kind === "paused") {
      if (!soloMenuPause.current) return;
      soloObservedPause.current = true;
      if (!pauseOpen) {
        soloMenuPause.current = false;
        room.act({ type: "ResumeGame" }, pauseSeat);
      }
    } else if (soloObservedPause.current && !authoritative.pause) {
      soloObservedPause.current = false;
      soloMenuPause.current = false;
      setPauseOpen(false);
    } else if (
      pauseOpen &&
      menuShouldPause.current &&
      !authoritative.pause &&
      authoritative.pending &&
      authoritative.pending.deadline > Date.now()
    ) {
      soloMenuPause.current = true;
      room.act({ type: "RequestPause" }, pauseSeat);
    }
  }, [solo, pauseSeat, pauseBlocked, pauseOpen, authoritative, room.act]);
  const openPauseMenu = (
    settingsTab?: SettingsTab,
    pauseGame = true,
    trigger?: HTMLButtonElement,
  ) => {
    overlayTrigger.current = trigger ?? null;
    menuShouldPause.current = pauseGame;
    setMenuPauses(pauseGame);
    soloMenuPause.current = solo && pauseGame;
    setPauseSettingsTab(settingsTab);
    setTool(null);
    setInspectorOpen(false);
    setPauseOpen(true);
  };
  const authoritativeSeat =
    authoritative.pending?.seat ?? authoritative.activeSeat;
  const controlSeat = mySeats.includes(authoritativeSeat)
    ? authoritativeSeat
    : own;
  const sharedScreen = mySeats.length > 1;
  const leader = own !== null && own === room.lobby?.hostSeat;
  const leaderName = room.lobby?.seats.find(
    (entry) => entry.seat === room.lobby?.hostSeat,
  )?.name;
  const askingToJoin = leader
    ? (room.lobby?.waiting.filter((member) => !member.approved).length ?? 0)
    : 0;
  const ownPlayer = game.players.find((player) => player.seat === controlSeat);
  const activeSeats = game.players
    .filter((player) => !player.bankrupt)
    .map((player) => player.seat);
  const defaultFpSeat =
    (controlSeat !== null && activeSeats.includes(controlSeat)
      ? controlSeat
      : own !== null && activeSeats.includes(own)
        ? own
        : activeSeats.includes(authoritativeSeat)
          ? authoritativeSeat
          : activeSeats[0]) ?? 0;
  const firstPersonSeat: Seat =
    fpSeatOverride !== null && activeSeats.includes(fpSeatOverride)
      ? fpSeatOverride
      : defaultFpSeat;
  const fpPlayer = game.players.find(
    (player) => player.seat === firstPersonSeat,
  );
  const cycleFpSeat = (step: -1 | 1) => {
    if (activeSeats.length <= 1) return;
    const idx = Math.max(0, activeSeats.indexOf(firstPersonSeat));
    setFpSeatOverride(
      activeSeats[(idx + step + activeSeats.length) % activeSeats.length] ??
        defaultFpSeat,
    );
  };
  const salePending =
    controlSeat !== null &&
    authoritative.status === "active" &&
    authoritative.pending?.kind === "sell" &&
    authoritative.pending.seat === controlSeat &&
    !authoritative.players.find((player) => player.seat === controlSeat)
      ?.bankrupt
      ? authoritative.pending
      : null;
  const saleTargets = salePending
    ? legalActions(authoritative, salePending.seat).flatMap((action) =>
        action.type === "Sell" ? [action.tile] : [],
      )
    : [];
  const saleBlocked =
    pausedAt !== null ||
    busy ||
    room.pending ||
    room.leaving ||
    room.connection !== "online" ||
    (room.randomness !== null && room.randomness.status !== "resolved");
  // A new decision or recovered snapshot requires a fresh, deliberate choice.
  const saleSelected =
    salePending &&
    !busy &&
    room.connection === "online" &&
    saleSelection?.gameId === authoritative.gameId &&
    saleSelection.pending === salePending &&
    saleTargets.includes(saleSelection.tile)
      ? saleSelection.tile
      : null;
  const decisionSelected = salePending ? saleSelected : selected;
  // Travel, festival and card choices are answered by clicking the board.
  const decisionState = serverState ?? game;
  const picking =
    pausedAt === null &&
    !busy &&
    controlSeat !== null &&
    (room.randomness === null || room.randomness.status === "resolved") &&
    decisionState.status === "active" &&
    decisionState.pending?.seat === controlSeat &&
    !ownPlayer?.bankrupt &&
    isBoardPick(decisionState);
  const pickTargets = useMemo(
    () =>
      picking && controlSeat !== null
        ? boardPickActions(decisionState, controlSeat).map(
            (action) => action.tile,
          )
        : null,
    [picking, decisionState, controlSeat],
  );
  const pickKey = boardPickKey(decisionState);
  const [pick, setPick] = useState<{
    key: string;
    tile: number;
    pending: PublicState["pending"];
  } | null>(null);
  const picked =
    pickTargets &&
    room.connection === "online" &&
    pick?.key === pickKey &&
    pick.pending === decisionState.pending &&
    pickTargets.includes(pick.tile)
      ? pick.tile
      : null;
  const diceToolLabel =
    config.randomnessMode === "drand"
      ? t("Dés et preuve", "Dice and proof")
      : t("À propos des dés", "About the dice");
  const toolsTitle =
    tool === "journal"
      ? t("Carnet de voyage", "Game log")
      : tool === "proof"
        ? diceToolLabel
        : t("Votre salle", "Your room");
  const journalEntries = history
    .map((event, index) => ({ content: eventText(event, game), key: index }))
    .filter((item) => item.content !== null)
    .slice(-40)
    .reverse();
  function showTool(
    next: Exclude<GameTool, null>,
    trigger?: HTMLButtonElement,
  ) {
    overlayTrigger.current = trigger ?? null;
    setTool((current) => (current === next ? null : next));
    setInspectorOpen(false);
  }
  function closeTools() {
    setTool(null);
    setInspectorOpen(false);
    overlayTrigger.current?.focus();
  }
  function inspectTile(tile: number) {
    if (salePending) {
      if (saleBlocked || !saleTargets.includes(tile)) return;
      setSaleSelection({
        gameId: authoritative.gameId,
        pending: salePending,
        tile,
      });
      setInspectorOpen(false);
      setTool(null);
      return;
    }
    overlayTrigger.current = null;
    onSelect(tile);
    setInspectorOpen(true);
    setTool(null);
  }
  function choosePick(tile: number) {
    if (!saleBlocked && pickTargets?.includes(tile))
      setPick({ key: pickKey, tile, pending: decisionState.pending });
  }
  function selectOnBoard(tile: number) {
    // While choosing, other spaces are inert so a misclick never opens a panel.
    if (pickTargets) choosePick(tile);
    else inspectTile(tile);
  }
  // The board is memoized: hand it one callback that always sees this render.
  const latestSelect = useRef(selectOnBoard);
  latestSelect.current = selectOnBoard;
  const selectTile = useCallback(
    (tile: number) => latestSelect.current(tile),
    [],
  );
  useEffect(() => {
    setSaleSelection((previous) =>
      previous &&
      (previous.gameId !== authoritative.gameId ||
        previous.pending !== salePending ||
        room.connection !== "online" ||
        busy)
        ? null
        : previous,
    );
  }, [authoritative.gameId, salePending, room.connection, busy]);
  useEffect(() => {
    setPick((previous) =>
      previous &&
      (previous.key !== pickKey ||
        previous.pending !== decisionState.pending ||
        room.connection !== "online" ||
        busy)
        ? null
        : previous,
    );
  }, [pickKey, decisionState.pending, room.connection, busy]);
  useEffect(() => {
    if (salePending || picking) {
      setInspectorOpen(false);
      setTool(null);
    }
  }, [salePending, picking]);
  useEffect(() => {
    if (!tool) return;
    const frame = requestAnimationFrame(() => {
      toolRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [tool]);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTool(null);
        setInspectorOpen(false);
        overlayTrigger.current?.focus();
        return;
      }
      if (
        !boardZoomAvailable ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      )
        return;
      if (event.key.toLowerCase() === "v") {
        if (document.querySelector("dialog[open]")) return;
        event.preventDefault();
        setCameraMode((current) =>
          current === "first-person" ? "overview" : "first-person",
        );
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => {
      window.removeEventListener("keydown", onShortcut);
    };
  }, [boardZoomAvailable]);
  return (
    <>
      <div className="board-stage">
        <SceneBoundary
          onError={() => setBoardZoomAvailable(false)}
          fallback={
            <BoardFallback
              state={game}
              onSelect={selectOnBoard}
              targets={pickTargets}
              picked={picked}
              saleTargets={salePending ? saleTargets : undefined}
              saleSelected={saleSelected}
              saleBlocked={saleBlocked}
            />
          }
        >
          <Suspense
            fallback={
              <div className="scene-loading">
                <span className="spinner" />
                {t("Votre plateau prend place…", "Loading board…")}
              </div>
            }
          >
            <BoardScene
              state={game}
              selected={decisionSelected}
              onSelect={selectTile}
              targets={pickTargets}
              picked={picked}
              pickKey={pickKey}
              pickSeat={controlSeat ?? undefined}
              zoom={zoom}
              onZoom={saveBoardZoom}
              viewResetKey={viewResetKey}
              viewLocked={viewLocked}
              interactiveZoom
              onWebGlAvailableChange={setBoardZoomAvailable}
              lowGraphics={lowGraphics}
              onRollAnchor={setRollAnchor}
              saleSeat={salePending ? salePending.seat : undefined}
              saleBlocked={saleBlocked}
              cameraMode={cameraMode}
              firstPersonSeat={firstPersonSeat}
            />
          </Suspense>
        </SceneBoundary>
      </div>

      <Suspense fallback={null}>
        <CardMoment obscured={pauseOpen} ownSeat={sharedScreen ? null : own} />
      </Suspense>

      <header className="match-topbar">
        <Logo small />
        {(() => {
          const mapTheme = getCountryMap(
            game.config.countryMap ?? DEFAULT_COUNTRY_MAP,
          );
          return (
            <span
              className="match-country-badge"
              data-event={mapTheme.eventBadge ? "true" : undefined}
            >
              {mapTheme.eventBadge ? `${mapTheme.eventBadge[locale]} · ` : ""}
              {mapTheme.label[locale]}
            </span>
          );
        })()}
        <div className="match-time">
          {game.config.timeLimitMinutes !== null &&
            game.config.roundLimit < 10_000 && (
              <span>
                {t(
                  `Manche ${game.round}/${game.config.roundLimit}`,
                  `Round ${game.round}/${game.config.roundLimit}`,
                  `Vòng ${game.round}/${game.config.roundLimit}`,
                )}
              </span>
            )}
          {game.config.timeLimitMinutes === null && (
            <span
              className="match-clock"
              role="img"
              aria-label={t("Durée illimitée", "Unlimited duration")}
              title={t("Durée illimitée", "Unlimited duration")}
            >
              ∞
            </span>
          )}
          <MatchClock
            deadline={authoritative.matchDeadline}
            finished={authoritative.status === "finished"}
            pausedAt={pausedAt}
          />
          <Suspense fallback={null}>
            <EconomyStatus state={game} />
          </Suspense>
          {pausedAt !== null && (
            <button
              type="button"
              className="text-button"
              onClick={() => openPauseMenu()}
            >
              {t("Partie en pause", "Game paused")}
            </button>
          )}
        </div>
        {/* Only a problem is worth reading: a healthy connection stays silent. */}
        <span
          className="match-connection"
          role="status"
          data-state={room.connection}
        >
          {room.connection !== "online" && (
            <>
              <span className="connection-dot" data-state={room.connection} />
              {room.connection === "offline"
                ? t("Hors ligne", "Offline")
                : t("Reconnexion…", "Reconnecting…")}
            </>
          )}
        </span>
      </header>

      <nav
        className="game-tools"
        aria-label={t("Outils de la partie", "Game tools")}
      >
        <AtmospherePicker compact />
        <StreamerToggle
          enabled={streamer}
          onChange={onStreamerChange}
          compact
        />
        <Suspense fallback={null}>
          <FullscreenToggle />
        </Suspense>
        <ActionButton
          type="button"
          className="game-tool-button"
          data-camera-toggle="true"
          aria-pressed={cameraMode === "first-person"}
          aria-label={
            cameraMode === "first-person"
              ? t(
                  "Revenir à la vue d'ensemble (V)",
                  "Return to overview camera (V)",
                  "Quay về góc nhìn toàn cảnh (V)",
                )
              : t(
                  "Vue 1re personne (V)",
                  "First-person character view (V)",
                  "Góc nhìn thứ nhất - nhân vật (V)",
                )
          }
          data-help-title={
            cameraMode === "first-person"
              ? t(
                  "Vue 1re personne active",
                  "First-person view active",
                  "Đang ở góc nhìn thứ nhất",
                )
              : t(
                  "Vue 1re personne (V)",
                  "First-person character view (V)",
                  "Góc nhìn thứ nhất (V)",
                )
          }
          data-help-message={
            cameraMode === "first-person"
              ? t(
                  "Cliquez ou appuyez sur V pour revenir au plateau complet.",
                  "Click or press V to return to the full board view.",
                  "Nhấn nút này hoặc phím V để quay về góc nhìn toàn cảnh.",
                )
              : t(
                  "Voir le plateau depuis les yeux du personnage. Glissez pour regarder autour.",
                  "See the board from the character's eye level. Drag to look around.",
                  "Nhìn trực tiếp từ mắt nhân vật trên bàn cờ. Kéo chuột để xoay góc nhìn 360 độ.",
                )
          }
          data-help-pin="false"
          disabled={!boardZoomAvailable}
          disabledReason={t(
            "La vue 1re personne est disponible sur le plateau 3D.",
            "First-person view is available on the 3D board.",
            "Góc nhìn thứ nhất chỉ khả dụng trên bàn cờ 3D.",
          )}
          onClick={() =>
            setCameraMode((current) =>
              current === "first-person" ? "overview" : "first-person",
            )
          }
        >
          <Icon name="eye" size={18} />
        </ActionButton>
        <ActionButton
          type="button"
          data-tool="reset"
          className="game-tool-button"
          aria-label={t("Recentrer le plateau", "Reset board view")}
          data-help-title={t("Recentrer le plateau", "Reset board view")}
          data-help-message={t(
            "Revenir à la vue par défaut.",
            "Return to the default view.",
          )}
          data-help-pin="false"
          disabled={!boardZoomAvailable}
          disabledReason={t(
            "Le recentrage est disponible sur le plateau 3D.",
            "Reset view is available on the 3D board.",
          )}
          onClick={onViewReset}
        >
          <Icon name="target" size={18} />
        </ActionButton>
        <button
          type="button"
          data-tool="journal"
          className="game-tool-button"
          aria-label={t("Carnet de voyage", "Game log")}
          title={t("Carnet de voyage", "Game log")}
          data-dock={t("Carnet", "Log", "Nhật ký")}
          aria-expanded={tool === "journal"}
          aria-controls="game-tool-panel"
          onClick={(event) => showTool("journal", event.currentTarget)}
        >
          <Icon name="journal" size={18} />
        </button>
        <button
          type="button"
          data-tool="proof"
          className={`game-tool-button ${room.randomness?.proof?.verified ? "proof-verified" : ""}`}
          aria-label={diceToolLabel}
          title={diceToolLabel}
          aria-expanded={tool === "proof"}
          onClick={(event) => showTool("proof", event.currentTarget)}
        >
          <Icon
            name={config.randomnessMode === "drand" ? "shield" : "dice"}
            size={18}
          />
        </button>
        <button
          type="button"
          data-tool="rules"
          className="game-tool-button"
          aria-label={t("Règles de la partie", "Game rules")}
          title={t("Règles de la partie", "Game rules")}
          data-dock={t("Règles", "Rules", "Luật")}
          aria-haspopup="dialog"
          onClick={(event) =>
            openPauseMenu("rules", false, event.currentTarget)
          }
        >
          <Icon name="sliders" size={18} />
        </button>
        <button
          type="button"
          data-tool="invite"
          className="game-tool-button"
          aria-label={
            askingToJoin
              ? t(
                  `Inviter des joueurs · ${askingToJoin} demande${askingToJoin > 1 ? "s" : ""} d’entrée`,
                  `Invite players · ${askingToJoin} asking to join`,
                  `Mời người chơi · ${askingToJoin} người xin vào`,
                )
              : t("Inviter des joueurs", "Invite players")
          }
          title={t("Inviter des joueurs", "Invite players")}
          data-dock={t("Inviter", "Invite", "Mời")}
          aria-expanded={tool === "room"}
          onClick={(event) => showTool("room", event.currentTarget)}
        >
          <Icon name="people" size={18} />
          {askingToJoin > 0 && (
            <span className="tool-badge" aria-hidden="true">
              {askingToJoin}
            </span>
          )}
        </button>
        <Suspense fallback={null}>
          <Playground compact />
        </Suspense>
        <button
          type="button"
          data-tool="help"
          className="game-tool-button"
          aria-label={t("Comment jouer", "How to play")}
          title={t("Comment jouer", "How to play")}
          onClick={onHelp}
        >
          <Icon name="help" size={18} />
        </button>
        <button
          type="button"
          data-tool="pause"
          className="game-tool-button"
          aria-label={t("Menu pause", "Pause menu")}
          title={t("Menu pause", "Pause menu")}
          aria-haspopup="dialog"
          aria-expanded={pauseOpen}
          onClick={() => openPauseMenu()}
        >
          <Icon name="pause" size={18} />
        </button>
      </nav>

      {cameraMode === "first-person" && fpPlayer && (
        <aside
          className="first-person-hud"
          aria-label={t(
            "Caméra à la première personne",
            "First-person character camera",
            "Thanh điều khiển góc nhìn thứ nhất",
          )}
        >
          <span
            className="first-person-dot"
            style={{ background: PLAYER_COLORS[fpPlayer.seat] }}
            aria-hidden="true"
          />
          <span className="first-person-label">
            {t("Vue 1re pers.", "1st person", "Góc nhìn thứ 1")}
            {" - "}
            <strong>{fpPlayer.name}</strong>
          </span>
          {activeSeats.length > 1 && (
            <span className="first-person-switcher">
              <button
                type="button"
                className="first-person-step"
                aria-label={t(
                  "Personnage précédent",
                  "Previous character",
                  "Nhân vật trước",
                )}
                onClick={() => cycleFpSeat(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="first-person-step"
                aria-label={t(
                  "Personnage suivant",
                  "Next character",
                  "Nhân vật tiếp theo",
                )}
                onClick={() => cycleFpSeat(1)}
              >
                ›
              </button>
            </span>
          )}
          <span className="first-person-tip">
            {t(
              "Glisser: regarder · V: quitter",
              "Drag to look · V to exit",
              "Kéo chuột nhìn quanh · V thoát",
            )}
          </span>
          <button
            type="button"
            className="first-person-exit"
            onClick={() => setCameraMode("overview")}
          >
            {t("Vue globale", "Overview", "Toàn cảnh")}
          </button>
        </aside>
      )}

      {(() => {
        const useRails = game.players.length > 4;
        const renderCard = (
          player: PlayerState,
          railSide?: "left" | "right",
        ) => {
          const active =
            decidingSeat === player.seat && game.status === "active";
          const presence = room.lobby?.seats.find(
            (entry) => entry.seat === player.seat,
          );
          return (
            <motion.article
              key={player.seat}
              data-seat={player.seat}
              data-rail-side={railSide}
              className={`player-card ${active ? "active" : ""} ${player.bankrupt ? "bankrupt" : ""}`}
              style={
                {
                  "--player-color": PLAYER_COLORS[player.seat],
                } as CSSProperties
              }
              animate={{ opacity: player.bankrupt ? 0.7 : 1 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
            >
              <PlayerAvatar seat={player.seat} />
              <div className="player-card-body">
                <div className="player-name-row">
                  <strong title={player.name}>{player.name}</strong>
                  {player.heldCards.length > 0 && (
                    <Suspense fallback={null}>
                      <HeldCardHand
                        cards={player.heldCards}
                        config={game.config}
                        below={
                          railSide
                            ? true
                            : player.seat === 1 || player.seat === 2
                        }
                      />
                    </Suspense>
                  )}
                  {(mySeats.includes(player.seat) ||
                    player.bankrupt ||
                    player.control === "bot" ||
                    !presence?.online) && (
                    <span>
                      {player.seat === own
                        ? t("Vous", "You")
                        : player.bankrupt
                          ? t("Faillite", "Bankrupt")
                          : mySeats.includes(player.seat)
                            ? t("Ce PC", "This PC")
                            : player.control === "bot"
                              ? `Bot · ${botDifficultyName(player.botDifficulty ?? game.config.botDifficulty)}`
                              : t("Absent", "Away")}
                    </span>
                  )}
                  <CareerTag career={careerOf(game, player.seat)} />
                  {(game.config.constructionLoans === true ||
                    ruleOn(game, "bankLoans")) &&
                    !player.bankrupt &&
                    (() => {
                      const credit = creditOf(player);
                      const loan = player.buildLoan;
                      return (
                        <span
                          className="player-credit"
                          data-tier={credit.tier}
                          data-debt={Boolean(loan)}
                          title={
                            loan
                              ? t(
                                  `Rang ${credit.tier} · prêt ${money(loan.owed)} (${loan.rate} %/tour, échéance tour ${loan.dueLap})`,
                                  `Tier ${credit.tier} · loan ${money(loan.owed)} (${loan.rate}%/lap, due lap ${loan.dueLap})`,
                                  `Hạng ${credit.tier} · nợ ${money(loan.owed)} (lãi ${loan.rate}%/vòng, hạn vòng ${loan.dueLap})`,
                                )
                              : t(
                                  `Rang de crédit ${credit.tier} (${credit.onTime} remboursement${credit.onTime > 1 ? "s" : ""})`,
                                  `Credit tier ${credit.tier} (${credit.onTime} on-time)`,
                                  `Hạng tín dụng ${credit.tier} (${credit.onTime} lần trả đúng hạn)`,
                                )
                          }
                        >
                          {loan
                            ? `${credit.tier} · -${money(loan.owed)}`
                            : credit.tier}
                        </span>
                      );
                    })()}
                </div>
                <TurnTimer
                  // A new decision restarts the bar, even for the same seat.
                  key={active ? game.pending?.deadline : "idle"}
                  pending={active ? game.pending : null}
                  config={game.config}
                  pausedAt={pausedAt}
                />
                <div
                  className="player-cash"
                  title={t(
                    `Fortune ${money(netWorth(game, player.seat))} · ${player.properties.length} propriété${player.properties.length > 1 ? "s" : ""}`,
                    `Net worth ${money(netWorth(game, player.seat))} · ${player.properties.length} ${player.properties.length === 1 ? "property" : "properties"}`,
                    `Tổng tài sản ${money(netWorth(game, player.seat))} · ${player.properties.length} ô đất`,
                  )}
                >
                  <span className="coin-symbol" aria-hidden="true">
                    ●
                  </span>
                  <MoneyCounter value={player.cash} />
                </div>
              </div>
              {player.heldCards.length > 0 && (
                <span
                  className="player-held-cards"
                  role="img"
                  title={player.heldCards.map(cardName).join(" · ")}
                  aria-label={t(
                    `${player.heldCards.length} carte${player.heldCards.length > 1 ? "s" : ""}`,
                    `${player.heldCards.length} card${player.heldCards.length === 1 ? "" : "s"}`,
                    `${player.heldCards.length} thẻ`,
                  )}
                >
                  ×{player.heldCards.length}
                </span>
              )}
            </motion.article>
          );
        };

        if (useRails) {
          const split = Math.ceil(game.players.length / 2);
          const leftPlayers = game.players.slice(0, split);
          const rightPlayers = game.players.slice(split);
          const leftTopCount = Math.ceil(leftPlayers.length / 2);
          const rightTopCount = Math.ceil(rightPlayers.length / 2);
          return (
            <section
              className="player-roster player-roster--rails"
              data-layout="rails"
              data-player-count={game.players.length}
              aria-label={t("Joueurs de la partie", "Players")}
            >
              <div className="player-rail player-rail--left">
                <div className="player-rail-cluster">
                  {leftPlayers
                    .slice(0, leftTopCount)
                    .map((player) => renderCard(player, "left"))}
                </div>
                <div className="player-rail-cluster">
                  {leftPlayers
                    .slice(leftTopCount)
                    .map((player) => renderCard(player, "left"))}
                </div>
              </div>
              <div className="player-rail player-rail--right">
                <div className="player-rail-cluster">
                  {rightPlayers
                    .slice(0, rightTopCount)
                    .map((player) => renderCard(player, "right"))}
                </div>
                <div className="player-rail-cluster">
                  {rightPlayers
                    .slice(rightTopCount)
                    .map((player) => renderCard(player, "right"))}
                </div>
              </div>
            </section>
          );
        }

        return (
          <section
            className="player-roster"
            data-layout="corners"
            data-player-count={game.players.length}
            aria-label={t("Joueurs de la partie", "Players")}
          >
            {game.players.map((player) => renderCard(player))}
          </section>
        );
      })()}

      <AnimatePresence mode="wait">
        {game.status === "finished" && game.result && !busy ? (
          <motion.section
            key="finished"
            className="end-panel match-end-panel"
            aria-labelledby="winner-heading"
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.35 }}
          >
            <MatchResults
              players={game.players}
              result={game.result}
              leader={leader}
              leaderName={leaderName}
              disabled={room.connection !== "online"}
              onLobby={room.returnToLobby}
              onLeave={onLeave}
              onJournal={(button) => showTool("journal", button)}
              leaving={room.leaving}
            />
          </motion.section>
        ) : (
          <motion.div
            key="decision"
            className="contextual-action"
            style={
              rollAnchor
                ? ({
                    "--roll-x": `${rollAnchor.x}px`,
                    "--roll-y": `${rollAnchor.y}px`,
                  } as CSSProperties)
                : undefined
            }
            data-sale={Boolean(salePending && !busy)}
            initial={false}
            animate={{ opacity: 1 }}
          >
            {own === null && (
              <div className="spectator-note">
                <WaitingNotice
                  lobby={room.lobby}
                  member={room.you?.member ?? null}
                />
              </div>
            )}
            <Suspense fallback={null}>
              <DecisionPanel
                state={serverState ?? game}
                seat={controlSeat}
                playerName={
                  sharedScreen && controlSeat !== null
                    ? authoritative.players.find(
                        (player) => player.seat === controlSeat,
                      )?.name
                    : undefined
                }
                act={(action) =>
                  room.act(
                    action,
                    controlSeat !== null && controlSeat !== own
                      ? controlSeat
                      : undefined,
                  )
                }
                blocked={saleBlocked}
                randomness={room.randomness}
                obscured={pauseOpen || pausedAt !== null}
                selected={decisionSelected}
                onSelect={salePending ? inspectTile : onSelect}
                picked={picked}
                onPick={choosePick}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {inspectorOpen && (
        <Suspense fallback={null}>
          <CityCard
            state={game}
            seat={controlSeat}
            selected={selected}
            onClose={closeTools}
          />
        </Suspense>
      )}
      <AnimatePresence>
        {tool && (
          <motion.section
            id="game-tool-panel"
            ref={toolRef}
            key={tool}
            className={`tool-drawer${tool === "journal" ? " tool-drawer--journal" : ""}`}
            aria-labelledby="tool-title"
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            <div className="tool-drawer-head">
              <h2 id="tool-title">{toolsTitle}</h2>
              <button
                type="button"
                className="icon-button"
                aria-label={t("Fermer les outils", "Close tools")}
                onClick={closeTools}
              >
                <Icon name="close" size={17} />
              </button>
            </div>
            {tool === "journal" && (
              <div className="journal">
                <p className="held-cards-note">
                  {ownPlayer?.heldCards.length
                    ? t(
                        `Vos cartes : ${ownPlayer.heldCards.map(cardName).join(" · ")}`,
                        `Your cards: ${ownPlayer.heldCards.map(cardName).join(" · ")}`,
                        `Thẻ của bạn: ${ownPlayer.heldCards.map(cardName).join(" · ")}`,
                      )
                    : t(
                        "Toutes les actions récentes de la partie.",
                        "Recent game actions.",
                      )}
                </p>
                <ol>
                  {journalEntries.map((item) => (
                    <li key={item.key}>{item.content}</li>
                  ))}
                </ol>
                {journalEntries.length === 0 && (
                  <p>
                    {t(
                      "Lancez les dés pour commencer.",
                      "Roll the dice to start.",
                    )}
                  </p>
                )}
              </div>
            )}
            {tool === "proof" && (
              <RandomnessPanel
                value={room.randomness}
                mode={config.randomnessMode}
                onHelp={() => {
                  closeTools();
                  onHelp();
                }}
                expanded
              />
            )}
            {tool === "room" && (
              <div className="room-tool">
                <span className="small-label">
                  {t("Code de votre salle", "Room code")}
                </span>
                <div className="room-tool-code">
                  <strong>
                    {streamer
                      ? t("Code masqué", "Code hidden")
                      : credentials.roomCode}
                  </strong>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => void copyRoom()}
                  >
                    <Icon name={copied ? "check" : "copy"} size={16} />
                    {copied
                      ? t("Invitation copiée", "Invite copied")
                      : t("Copier l’invitation", "Copy invite")}
                  </button>
                </div>
                <WaitingRoom
                  lobby={room.lobby}
                  // The match knows the real bots: a seat a bot only covers
                  // for an absent person stays theirs.
                  bots={
                    authoritative.status === "active"
                      ? authoritative.players.filter(
                          (player) =>
                            player.control === "bot" && !player.bankrupt,
                        )
                      : []
                  }
                  leader={leader}
                  disabled={room.connection !== "online"}
                  onAdmit={room.admit}
                  onDeny={room.deny}
                  onReplaceBot={room.replaceBot}
                />
                {leader ? (
                  <div className="leader-tools">
                    <h3>{t("Vous menez la salle", "You lead this room")}</h3>
                    <RoomLock
                      locked={room.lobby?.locked ?? false}
                      pending={room.pending}
                      disabled={room.connection !== "online"}
                      onChange={room.lock}
                    />
                    <ReturnToLobby
                      finished={game.status === "finished"}
                      disabled={room.connection !== "online"}
                      onConfirm={() => {
                        closeTools();
                        room.returnToLobby();
                      }}
                    />
                  </div>
                ) : (
                  <p className="leader-note">
                    <Icon name="crown" size={14} />
                    {t(
                      `Chef de salle : ${leaderName ?? "-"}`,
                      `Room leader: ${leaderName ?? "-"}`,
                      `Chủ phòng: ${leaderName ?? "-"}`,
                    )}
                  </p>
                )}
                {room.lobby && (
                  <RoomLeaderPicker
                    lobby={room.lobby}
                    leader={leader}
                    disabled={
                      room.pending ||
                      room.leaving ||
                      room.connection !== "online"
                    }
                    onTransferHost={room.transferHost}
                  />
                )}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {debug && (
        <NetworkStatus
          className="match-network"
          ping={cloudflarePing}
          onClick={() => openPauseMenu("debug")}
        />
      )}
      {pauseOpen && (
        <Suspense fallback={null}>
          <PauseMenu
            initialSettingsTab={pauseSettingsTab}
            rules={{ config, disabled: true, onChange: () => {} }}
            willPause={menuPauses}
            returnFocus={overlayTrigger}
            game={authoritative}
            mySeats={mySeats}
            blocked={pauseBlocked}
            solo={solo}
            error={room.error}
            onRequestPause={() => {
              if (pauseSeat !== null)
                room.act({ type: "RequestPause" }, pauseSeat);
            }}
            onVote={(seat, accept) =>
              room.act({ type: "VotePause", accept }, seat)
            }
            onResume={() => {
              if (pauseSeat !== null)
                room.act({ type: "ResumeGame" }, pauseSeat);
              setPauseOpen(false);
            }}
            onClose={() => {
              setPauseOpen(false);
            }}
            onLeave={() => {
              setPauseOpen(false);
              onLeave();
            }}
            onViewReset={onViewReset}
            zoomAvailable={boardZoomAvailable}
            streamer={streamer}
            onStreamerChange={onStreamerChange}
            debugAvailable={debug}
            connection={room.connection}
            ping={cloudflarePing}
            roomDebug={room.roomDebug}
            ownSeat={own}
            onDebugActiveChange={room.setDebugActive}
            bank={{
              received: authoritative.bankReceived,
              paidOut: authoritative.bankPaidOut,
              balance: authoritative.bankReceived - authoritative.bankPaidOut,
            }}
          />
        </Suspense>
      )}
      {debug && (
        <div id="frame-monitor" className="frame-monitor">
          {t(
            "Scène au repos · rendu à la demande",
            "Scene idle · on-demand rendering",
          )}
        </div>
      )}
    </>
  );
}

function App() {
  useLocale();
  const { atmosphere } = useAtmosphere();
  const [invitationCode, setInvitationCode] = useState<string | null>(
    () =>
      new URLSearchParams(window.location.search)
        .get("room")
        ?.trim()
        .toUpperCase() ?? null,
  );
  const invalidInvitation =
    invitationCode !== null &&
    !RoomCodeSchema.safeParse(invitationCode).success;
  const [credentials, setCredentials] = useState<RoomCredentials | null>(() => {
    const saved = readCredentials();
    return invitationCode !== null && saved?.roomCode !== invitationCode
      ? null
      : saved;
  });
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem("polytour-name") ?? "";
    } catch {
      return "";
    }
  });
  const [joinCode, setJoinCode] = useState("");
  const [streamer, setStreamer] = useState(() => {
    try {
      return localStorage.getItem("polytour.streamer") === "true";
    } catch {
      return false;
    }
  });
  const streamerRef = useRef(streamer);
  function changeStreamer(enabled: boolean) {
    streamerRef.current = enabled;
    setStreamer(enabled);
    try {
      localStorage.setItem("polytour.streamer", String(enabled));
    } catch {
      // Keep the preference working for this session without browser storage.
    }
  }
  useEffect(() => {
    if (!streamer) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    if (/^\/rooms\//.test(url.pathname)) url.pathname = "/";
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [streamer]);
  const [config, setConfig] = useState<RoomConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(false);
  const entering = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Null follows the active pawn; an explicit inspection stays pinned.
  const [selected, setSelected] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [characterOpen, setCharacterOpen] = useState(false);
  const [homeSettingsTab, setHomeSettingsTab] = useState<SettingsTab | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const {
    boardZoom: zoom,
    boardViewLocked: viewLocked,
    graphics,
  } = useSettings();
  const lowGraphics = graphics === "low";
  const [viewResetKey, setViewResetKey] = useState(0);
  const [previewZoomAvailable, setPreviewZoomAvailable] = useState(false);
  function resetBoardView() {
    updateSettings({ boardZoom: BOARD_ZOOM.default });
    setViewResetKey((key) => key + 1);
  }
  const debug =
    import.meta.env.DEV ||
    new URLSearchParams(window.location.search).has("debug");
  const { serverState, viewState, reducedMotion } = useDirector();
  const room = useRoom(credentials);
  const cloudflarePing = useCloudflarePing(debug, room.connection);
  const serverConfigKey = room.lobby ? JSON.stringify(room.lobby.config) : null;
  const activePosition = viewState?.players.find(
    (player) => player.seat === viewState.activeSeat,
  )?.position;
  useEffect(() => {
    if (serverConfigKey)
      setConfig(RoomConfigSchema.parse(JSON.parse(serverConfigKey) as unknown));
  }, [serverConfigKey]);
  const settingsDirty =
    serverConfigKey !== null && JSON.stringify(config) !== serverConfigKey;
  // Play opens a lobby filled to maxPlayers with bots; a code joins a friend's room.
  async function enter(join = false) {
    if (entering.current) return;
    const cleanName = name.trim();
    const code = (invitationCode ?? joinCode).trim().toUpperCase();
    if (!cleanName) {
      setFormError(
        t(
          "Choisissez un nom pour prendre place sur le plateau.",
          "Enter a player name.",
        ),
      );
      document.getElementById("player-name")?.focus();
      return;
    }
    if (join && !RoomCodeSchema.safeParse(code).success) {
      setFormError(
        t(
          "Le code de salle contient six lettres ou chiffres.",
          "Room codes contain six letters or digits.",
        ),
      );
      return;
    }
    entering.current = true;
    setLoading(true);
    setFormError(null);
    try {
      const targetBots = Math.max(1, Math.min(7, (config.maxPlayers ?? 4) - 1));
      const entered = await enterRoom(
        cleanName,
        join ? config : { ...config, randomnessMode: "secure" },
        join ? code : undefined,
        join ? 0 : targetBots,
      );
      try {
        localStorage.setItem("polytour-name", cleanName);
      } catch {
        // Entering a room still works when browser storage is unavailable.
      }
      director.reset(null);
      setCredentials(entered);
      window.history.replaceState(
        null,
        "",
        streamerRef.current
          ? window.location.pathname
          : `${window.location.pathname}?room=${entered.roomCode}`,
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : t(
              "Impossible d’ouvrir la partie. Réessayez.",
              "Could not open the game. Try again.",
            ),
      );
    } finally {
      entering.current = false;
      setLoading(false);
    }
  }
  async function leave(): Promise<boolean> {
    if (!(await room.leave())) return false;
    forgetCredentials();
    setCredentials(null);
    setInvitationCode(null);
    setJoinCode("");
    setFormError(null);
    setConfig((current) => ({ ...current, randomnessMode: "secure" }));
    director.reset(null);
    setSelected(null);
    window.history.replaceState(null, "", window.location.pathname);
    return true;
  }
  async function copyRoom() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/?room=${credentials.roomCode}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }
  const game = viewState ?? serverState;
  const isGame = credentials && game;
  useEffect(() => {
    if (isGame) setHomeSettingsTab(null);
  }, [isGame]);
  // Room controls stay steady while a quick change awaits its answer: the
  // room hook already drops a second command until the first is answered.
  const roomOffline = room.leaving || room.connection !== "online";
  const starting = room.pendingOp === "start";
  const previewConfig: GameConfig = {
    ...config,
    gameId: "preview",
    boardRule: room.lobby?.boardRule ?? "country",
    economyRule: room.lobby?.economyRule ?? "reference",
    hotelPurchaseRule: room.lobby?.hotelPurchaseRule ?? "staged-hotels",
    sellBackPercent: room.lobby?.sellBackPercent ?? 100,
    worldTourRule: room.lobby?.worldTourRule ?? "free-and-own",
    fourResortRent: room.lobby?.fourResortRent ?? true,
    buildAfterBuyout: room.lobby?.buildAfterBuyout ?? true,
    chanceRule: room.lobby?.chanceRule ?? "reworked",
    resortFestivals: room.lobby ? resortFestivals(room.lobby) : false,
    escapeCard: room.lobby ? room.lobby.escapeCard === true : true,
    startLandingBonus: room.lobby
      ? room.lobby.startLandingBonus === true
      : true,
  };
  const you = room.you?.seat ?? null;
  const leader = you !== null && you === room.lobby?.hostSeat;
  const leaderName = room.lobby?.seats.find(
    (entry) => entry.seat === room.lobby?.hostSeat,
  )?.name;
  const seated =
    room.lobby?.seats.filter((seat) => seat.control !== null).length ?? 0;
  const roomMax = room.lobby?.config.maxPlayers ?? config.maxPlayers ?? 4;
  const seatedHumans =
    room.lobby?.seats.filter((seat) => seat.control === "human").length ?? 1;
  return (
    <main
      className={isGame ? "game-shell" : "lobby-shell"}
      data-atmosphere={atmosphere}
      data-reduced-motion={reducedMotion}
    >
      <Suspense fallback={null}>
        <StartOrderMoment />
      </Suspense>
      {!isGame && (
        <header className="topbar">
          <span className="brand-button">
            <Logo small={Boolean(isGame)} />
          </span>
          <div className="topbar-right">
            <AtmospherePicker />
            <LanguagePicker />
            <StreamerToggle enabled={streamer} onChange={changeStreamer} />
            <button
              type="button"
              className="text-button character-trigger"
              aria-haspopup="dialog"
              aria-expanded={characterOpen}
              onClick={() => setCharacterOpen(true)}
            >
              <Icon name="people" size={18} />
              <span>{t("Personnage", "Character", "Nhân vật")}</span>
            </button>
            <button
              type="button"
              className="text-button personal-settings-trigger"
              aria-label={t("Réglages", "Settings")}
              title={t("Réglages", "Settings")}
              aria-haspopup="dialog"
              aria-expanded={homeSettingsTab !== null}
              onClick={() => setHomeSettingsTab("video")}
            >
              <Icon name="settings" size={18} />
              <span>{t("Réglages", "Settings")}</span>
            </button>
            <Suspense fallback={null}>
              <Playground
                roomRules={
                  !credentials && invitationCode === null
                    ? {
                        extraRules: config.extraRules,
                        playgroundCards: config.playgroundCards,
                        enabledCareers: config.enabledCareers,
                        onChange: (
                          extraRules,
                          playgroundCards,
                          enabledCareers,
                        ) =>
                          setConfig((current) => ({
                            ...current,
                            extraRules,
                            playgroundCards,
                            enabledCareers,
                          })),
                      }
                    : undefined
                }
              />
            </Suspense>
            <button
              type="button"
              className="text-button help-button"
              onClick={() => setHelpOpen(true)}
            >
              <Icon name="book" size={18} />
              <span>{t("Comment jouer", "How to play")}</span>
            </button>
            {(credentials || invitationCode !== null) && (
              <ActionButton
                type="button"
                className="text-button"
                disabled={loading || room.leaving}
                onClick={() => void leave()}
              >
                {room.leaving
                  ? t("Départ en cours…", "Leaving…")
                  : t("Quitter", "Leave")}
              </ActionButton>
            )}
          </div>
        </header>
      )}
      {!credentials ? (
        <section
          className={`welcome-grid${invitationCode !== null ? " invitation-entry" : ""}`}
        >
          {invitationCode !== null ? (
            <InvitationEntry
              name={name}
              onName={setName}
              onJoin={() => void enter(true)}
              loading={loading}
              error={formError}
              invalid={invalidInvitation}
            />
          ) : (
            <div className="welcome-copy">
              <span className="travel-stamp">
                <Icon name="people" size={17} />
                {t(
                  "2-8 places · 20 pays · 24-39 lieux",
                  "2-8 seats · 20 countries · 24-39 places",
                  "2-8 người chơi · 20 quốc gia · 24-39 địa danh",
                )}
              </span>
              <h1>{t("Nouvelle partie", "New game", "Ván đấu mới")}</h1>
              <p className="welcome-intro">
                {t(
                  "Achetez. Construisez. Améliorez. Encaissez.",
                  "Buy. Build. Upgrade. Collect.",
                  "Mua đất. Xây nhà. Nâng khách sạn. Thu tiền thuê.",
                )}
              </p>
              <div className="welcome-form">
                <label htmlFor="player-name">
                  {t("Votre nom de joueur", "Player name", "Tên người chơi")}
                </label>
                <input
                  id="player-name"
                  value={name}
                  maxLength={24}
                  autoComplete="nickname"
                  placeholder={t(
                    "Votre pseudo",
                    "Your nickname",
                    "Nhập tên của bạn",
                  )}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void enter();
                  }}
                />
                <CountryPicker
                  value={config.countryMap}
                  onChange={(countryMap) =>
                    setConfig((current) => ({ ...current, countryMap }))
                  }
                />
                <PlayerCountPicker
                  compact
                  value={config.maxPlayers}
                  onChange={(maxPlayers) =>
                    setConfig((current) => {
                      const currentSize = current.boardSize ?? 32;
                      const boardSize =
                        currentSize === recommendedBoardSize(current.maxPlayers)
                          ? recommendedBoardSize(maxPlayers)
                          : currentSize;
                      return { ...current, maxPlayers, boardSize };
                    })
                  }
                />
                <BoardSizePicker
                  compact
                  value={config.boardSize}
                  maxPlayers={config.maxPlayers}
                  onChange={(boardSize) =>
                    setConfig((current) => ({ ...current, boardSize }))
                  }
                />
                <ActionButton
                  type="button"
                  className="button primary welcome-play"
                  disabled={loading}
                  onClick={() => void enter()}
                >
                  {loading ? (
                    <span className="spinner" />
                  ) : (
                    <Icon name="dice" size={24} />
                  )}
                  {loading
                    ? t(
                        "Préparation du salon…",
                        "Preparing the lobby…",
                        "Đang tạo phòng…",
                      )
                    : t("Jouer", "Play", "Chơi ngay")}
                  <Icon name="arrow" />
                </ActionButton>
                <div className="join-form">
                  <label htmlFor="room-code">
                    {t(
                      "Vous avez un code ?",
                      "Have a room code?",
                      "Bạn có mã phòng?",
                    )}
                  </label>
                  <div>
                    <input
                      id="room-code"
                      className="code-input"
                      type={streamer ? "password" : "text"}
                      value={joinCode}
                      maxLength={6}
                      placeholder={streamer ? "••••••" : "ABCD23"}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      onChange={(event) =>
                        setJoinCode(event.target.value.toUpperCase())
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void enter(true);
                      }}
                    />
                    <ActionButton
                      type="button"
                      className="button ink"
                      disabled={loading}
                      onClick={() => void enter(true)}
                    >
                      {t("Rejoindre", "Join", "Vào phòng")}
                      <Icon name="arrow" size={18} />
                    </ActionButton>
                  </div>
                </div>
                {formError && (
                  <p className="error-message" role="alert">
                    {formError}
                  </p>
                )}
              </div>
            </div>
          )}
          <div className="welcome-world">
            <div className="welcome-board-preview">
              <SceneBoundary
                onError={() => setPreviewZoomAvailable(false)}
                fallback={
                  <BoardFallback
                    state={null}
                    config={previewConfig}
                    onSelect={setSelected}
                  />
                }
              >
                <Suspense
                  fallback={
                    <div className="scene-loading">
                      <span className="spinner" />
                      {t("Chargement du plateau…", "Loading board…")}
                    </div>
                  }
                >
                  <BoardScene
                    state={null}
                    config={previewConfig}
                    selected={null}
                    onSelect={setSelected}
                    preview
                    zoom={zoom}
                    viewResetKey={viewResetKey}
                    viewLocked={viewLocked}
                    onWebGlAvailableChange={setPreviewZoomAvailable}
                    lowGraphics={lowGraphics}
                  />
                </Suspense>
              </SceneBoundary>
            </div>
            {invitationCode === null && (
              <div className="welcome-quick-settings">
                <span className="welcome-setup-title">
                  {t("Réglages rapides", "Quick settings", "Cài đặt nhanh")}
                </span>
                <QuickSettings config={config} onChange={setConfig} />
              </div>
            )}
          </div>
        </section>
      ) : !game ? (
        <section className="room-lobby" data-many={roomMax > 4 || seated > 4}>
          <div className="room-lobby-main">
            <span className="travel-stamp">
              <Icon name="people" size={17} />
              {t("Salle de jeu", "Game room", "Phòng chờ")}
            </span>
            <h1>{t("Joueurs", "Players", "Người chơi")}</h1>
            <p className="welcome-intro">
              {t(
                "De 2 à 8 joueurs. Vos amis prennent la place d’un bot en entrant ce code ; un joueur assis à côté de vous peut jouer sur ce PC.",
                "2 to 8 players. Friends take a bot’s seat by entering this code; someone next to you can play on this PC.",
                "Từ 2 đến 8 người chơi. Bạn bè nhập mã để thay máy hoặc thêm người chơi ngay trên máy này.",
              )}
            </p>
            <div className="room-code-block">
              <div>
                <span>{t("Code de la salle", "Room code", "Mã phòng")}</span>
                <strong>
                  {streamer
                    ? t("Code masqué", "Code hidden")
                    : credentials.roomCode}
                </strong>
              </div>
              <button
                type="button"
                className="button secondary"
                onClick={() => void copyRoom()}
              >
                <Icon name={copied ? "check" : "copy"} />
                {copied
                  ? t("Lien copié", "Link copied", "Đã sao chép")
                  : t("Copier l’invitation", "Copy invite", "Sao chép lời mời")}
              </button>
            </div>
            <div className="lobby-quick-picks">
              <CountryPicker
                value={config.countryMap}
                disabled={!leader || roomOffline || room.pending}
                onChange={(countryMap) => {
                  const next = { ...config, countryMap };
                  setConfig(next);
                  room.settings(next);
                }}
              />
              <PlayerCountPicker
                compact
                value={roomMax}
                min={Math.max(ECONOMY.minimumPlayers, seatedHumans)}
                disabled={!leader || roomOffline || room.pending}
                onChange={(maxPlayers) => {
                  const currentSize = config.boardSize ?? 32;
                  const boardSize =
                    currentSize === recommendedBoardSize(roomMax)
                      ? recommendedBoardSize(maxPlayers)
                      : currentSize;
                  const next = { ...config, maxPlayers, boardSize };
                  setConfig(next);
                  room.settings(next);
                }}
              />
              <BoardSizePicker
                compact
                value={config.boardSize}
                maxPlayers={roomMax}
                disabled={!leader || roomOffline || room.pending}
                onChange={(boardSize) => {
                  const next = { ...config, boardSize };
                  setConfig(next);
                  room.settings(next);
                }}
              />
            </div>
            <LobbySeats
              lobby={room.lobby}
              you={you}
              leader={leader}
              disabled={roomOffline}
              pending={room.pending}
              onAddBot={room.addBot}
              onRemoveBot={room.removeBot}
              onBotDifficulty={room.botDifficulty}
              onAddLocal={room.addLocal}
              onRemoveLocal={room.removeLocal}
              onTransferHost={room.transferHost}
            />
            <WaitingRoom
              lobby={room.lobby}
              leader={leader}
              disabled={roomOffline}
              onAdmit={room.admit}
              onDeny={room.deny}
              onReplaceBot={room.replaceBot}
            />
            {leader && (
              <RoomLock
                locked={room.lobby?.locked ?? false}
                pending={room.pending}
                disabled={roomOffline}
                onChange={room.lock}
              />
            )}
            {leader && (
              <>
                <p className="lobby-count" role="status">
                  {seated < ECONOMY.minimumPlayers
                    ? t(
                        "Il faut au moins 2 joueurs : ajoutez un bot ou invitez un ami.",
                        "At least 2 players are needed: add a bot or invite a friend.",
                        "Cần ít nhất 2 người chơi: hãy thêm bot hoặc mời bạn bè.",
                      )
                    : seated < roomMax
                      ? t(
                          `Partie à ${seated} joueurs. Les places libres resteront vides.`,
                          `${seated}-player game. Open seats will stay empty.`,
                          `Ván đấu ${seated} người. Các ghế trống sẽ bỏ qua.`,
                        )
                      : t(
                          `Partie à ${roomMax} joueurs.`,
                          `${roomMax}-player game.`,
                          `Ván đấu ${roomMax} người chơi.`,
                        )}
                </p>
                <ActionButton
                  type="button"
                  className="button primary welcome-play"
                  disabledReason={
                    starting
                      ? undefined
                      : roomOffline
                        ? t(
                            "Reconnectez-vous au serveur avant de démarrer.",
                            "Reconnect to the server before starting.",
                          )
                        : settingsDirty
                          ? t(
                              "Les réglages s’enregistrent à la fermeture de leur fenêtre.",
                              "Settings save when their window closes.",
                            )
                          : t(
                              "Ajoutez un bot ou invitez un ami : il faut au moins 2 joueurs.",
                              "Add a bot or invite a friend: at least 2 players are needed.",
                            )
                  }
                  disabled={
                    roomOffline ||
                    starting ||
                    settingsDirty ||
                    seated < ECONOMY.minimumPlayers
                  }
                  onClick={() => room.start(false)}
                >
                  <Icon name="dice" />
                  {starting
                    ? t("Le plateau se prépare…", "Preparing board…")
                    : t("Démarrer la partie", "Start game")}
                  <Icon name="arrow" />
                </ActionButton>
              </>
            )}
            {!leader && you !== null && (
              <p className="waiting-host">
                <span className="spinner" />
                {t(
                  `En attente du démarrage par ${leaderName ?? "le chef de salle"}.`,
                  `Waiting for ${leaderName ?? "the room leader"} to start.`,
                  `Đang chờ ${leaderName ?? "chủ phòng"} bắt đầu.`,
                )}
              </p>
            )}
            {you === null && room.you && (
              <WaitingNotice lobby={room.lobby} member={room.you.member} />
            )}
            <button
              type="button"
              className="settings-trigger"
              aria-haspopup="dialog"
              aria-expanded={homeSettingsTab === "rules"}
              onClick={() => setHomeSettingsTab("rules")}
            >
              <Icon name="sliders" size={21} />
              <span className="settings-trigger-title">
                {t("Règles de la partie", "Game rules")}
              </span>
              <span className="settings-trigger-hint">
                {leader
                  ? t("Personnaliser", "Customize")
                  : t("Consulter", "View")}
              </span>
              <Icon name="arrow" size={17} />
            </button>
          </div>
          <div className="room-preview">
            <SceneBoundary
              onError={() => setPreviewZoomAvailable(false)}
              fallback={
                <BoardFallback
                  state={null}
                  config={previewConfig}
                  onSelect={setSelected}
                />
              }
            >
              <Suspense
                fallback={
                  <div className="scene-loading">
                    {t("Préparation du plateau…", "Preparing board…")}
                  </div>
                }
              >
                <BoardScene
                  state={null}
                  config={previewConfig}
                  selected={null}
                  onSelect={setSelected}
                  preview
                  zoom={zoom}
                  viewResetKey={viewResetKey}
                  viewLocked={viewLocked}
                  onWebGlAvailableChange={setPreviewZoomAvailable}
                  lowGraphics={lowGraphics}
                />
              </Suspense>
            </SceneBoundary>
          </div>
        </section>
      ) : (
        <MatchView
          game={game}
          credentials={credentials}
          room={room}
          config={config}
          selected={selected ?? activePosition ?? null}
          onSelect={setSelected}
          viewResetKey={viewResetKey}
          onViewReset={resetBoardView}
          streamer={streamer}
          onStreamerChange={changeStreamer}
          copied={copied}
          copyRoom={copyRoom}
          onLeave={() => void leave()}
          onHelp={() => setHelpOpen(true)}
          debug={debug}
          cloudflarePing={cloudflarePing}
        />
      )}
      {credentials && !game && (
        <div className="lobby-connection" role="status">
          <span className="connection-dot" data-state={room.connection} />
          {room.connection === "online"
            ? t("Salle connectée", "Room connected")
            : t("Connexion à votre salle…", "Connecting to your room…")}
        </div>
      )}
      {room.error && (
        <div className="network-error" role="alert">
          <span>{room.error}</span>
          {room.connection !== "online" && (
            <ActionButton
              type="button"
              className="text-button"
              onClick={room.reconnect}
              disabled={room.leaving}
              disabledReason={t(
                "Vous quittez la salle. Veuillez patienter.",
                "You are leaving the room. Please wait.",
              )}
            >
              {t("Reconnecter", "Reconnect")}
            </ActionButton>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={t("Fermer le message", "Dismiss message")}
            onClick={room.clearError}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      {characterOpen && (
        <Suspense fallback={null}>
          <CharacterStudio
            initial={characterPreference() ?? seatAppearance(you ?? 0)}
            onClose={() => setCharacterOpen(false)}
          />
        </Suspense>
      )}
      <Help
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        mode={config.randomnessMode}
        config={game?.config ?? previewConfig}
      />
      {!isGame && homeSettingsTab !== null && (
        <Suspense fallback={null}>
          <PauseMenu
            game={null}
            initialSettingsTab={homeSettingsTab}
            mySeats={[]}
            blocked={false}
            solo={false}
            onRequestPause={() => {}}
            onVote={() => {}}
            onResume={() => {}}
            error={null}
            onClose={() => setHomeSettingsTab(null)}
            onLeave={() => {}}
            onViewReset={resetBoardView}
            zoomAvailable={previewZoomAvailable}
            streamer={streamer}
            onStreamerChange={changeStreamer}
            debugAvailable={debug}
            connection={room.connection}
            ping={cloudflarePing}
            roomDebug={credentials ? room.roomDebug : null}
            ownSeat={room.you?.seat ?? null}
            onDebugActiveChange={room.setDebugActive}
            bank={null}
            rules={
              room.lobby
                ? {
                    config,
                    disabled: !leader || roomOffline,
                    onChange: setConfig,
                    save: leader
                      ? {
                          dirty: settingsDirty,
                          onSave: () => room.settings(config),
                        }
                      : undefined,
                  }
                : null
            }
          />
        </Suspense>
      )}
      {!isGame && (
        <footer className="lobby-footer">
          <Changelog />
        </footer>
      )}
    </main>
  );
}
export default App;
