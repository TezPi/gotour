import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DECISION_TIMING } from "../../shared/board/index.js";
import type { PublicState } from "../../shared/engine/index.js";
import {
  director,
  type SceneAnimator,
  useDirector,
} from "../director/director.js";
import { useLocale } from "../i18n.js";
import { PLAYER_COLORS } from "./board-display.js";
import "./StartOrderMoment.css";

const CORNERS = [3, 0, 1, 2] as const;
// CSS rotation starts at twelve o'clock; each arrow lands in a HUD quadrant.
const POINTER_ANGLES = [225, 315, 45, 135] as const;

type StartMoment = {
  state: PublicState;
  reducedMotion: boolean;
  spinDuration: number;
};

/**
 * The server's selected starter, presented once in the ordered event queue.
 * Uses pure GPU-composited CSS transforms and a deterministic reveal timer so
 * shader compilation on the main thread can never stall or misalign the wheel.
 */
export default function StartOrderMoment() {
  const { t } = useLocale();
  const { busy } = useDirector();
  const [moment, setMoment] = useState<StartMoment | null>(null);
  const [settled, setSettled] = useState(false);
  const finish = useRef<() => void>(() => {});
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const needsFocus = useRef(false);

  useEffect(() => {
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    let resolve: (() => void) | undefined;
    const clearTimers = () => {
      clearTimeout(revealTimer);
      clearTimeout(closeTimer);
      revealTimer = undefined;
      closeTimer = undefined;
    };
    const complete = () => {
      clearTimers();
      if (resolve) needsFocus.current = true;
      setMoment(null);
      setSettled(false);
      const done = resolve;
      resolve = undefined;
      done?.();
    };
    finish.current = complete;
    const presenter: SceneAnimator = {
      animate(event, context) {
        if (
          event.type !== "GameCreated" ||
          event.state.config.turnOrderRule !== "clockwise"
        )
          return Promise.resolve();
        complete();
        previousFocus.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        needsFocus.current = false;
        const spinDuration = context.reducedMotion
          ? 0
          : DECISION_TIMING.startSpinAnimation / context.playbackRate;
        const totalDuration =
          DECISION_TIMING.startAnimation / context.playbackRate;
        setSettled(context.reducedMotion);
        return new Promise<void>((done) => {
          resolve = done;
          setMoment({
            state: event.state,
            reducedMotion: context.reducedMotion,
            spinDuration,
          });
          if (!context.reducedMotion) {
            revealTimer = setTimeout(() => setSettled(true), spinDuration);
          }
          closeTimer = setTimeout(complete, totalDuration);
        });
      },
      cancel: complete,
      snap: complete,
    };
    const unregister = director.registerPresenter(presenter);
    // A match can start before this chunk is on the page. Until the first roll
    // the opening is still news: play it late rather than never.
    const { history, viewState, reducedMotion } = director.getSnapshot();
    const missed = history.find((event) => event.type === "GameCreated");
    if (missed && viewState?.status === "active" && !viewState.lastRoll)
      void presenter.animate(missed, {
        previous: null,
        next: viewState,
        upcoming: [],
        playbackRate: 1,
        reducedMotion,
      });
    return unregister;
  }, []);

  useEffect(() => {
    if (!moment || !dialog.current) return;
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [moment]);

  useEffect(() => {
    if (moment || busy || !needsFocus.current) return;
    needsFocus.current = false;
    const previous = previousFocus.current;
    if (
      previous?.isConnected &&
      previous !== document.body &&
      !previous.matches(":disabled")
    )
      previous.focus();
    else
      document
        .querySelector<HTMLElement>(".decision-compact .roll-button")
        ?.focus();
  }, [moment, busy]);

  if (!moment) return null;
  const { state, reducedMotion, spinDuration } = moment;
  const players = state.players;
  const manyPlayers = players.length > 4;
  const starter = players.find((player) => player.seat === state.activeSeat);
  const starterColor = PLAYER_COLORS[state.activeSeat] ?? "#236cce";
  const order = state.startingTurnOrder
    .map((seat) => players.find((player) => player.seat === seat))
    .filter((player) => player !== undefined);

  const classicQuad =
    !manyPlayers && players.every((player) => player.seat < 4);
  let angle: number;
  let winnerStartDeg: number;
  let winnerEndDeg: number;
  let sectors: string[];
  if (classicQuad && state.activeSeat < 4) {
    angle = (POINTER_ANGLES as readonly number[])[state.activeSeat] ?? 45;
    const quadSeats = [2, 3, 0, 1] as const;
    const winIdx = quadSeats.indexOf(state.activeSeat as 0 | 1 | 2 | 3);
    winnerStartDeg = Math.max(0, winIdx) * 90;
    winnerEndDeg = winnerStartDeg + 90;
    sectors = quadSeats.map(
      (seat, index) =>
        `${players.some((player) => player.seat === seat) ? PLAYER_COLORS[seat] : "#dce3df"} ${index * 90}deg ${(index + 1) * 90}deg`,
    );
  } else {
    const slice = 360 / players.length;
    const starterIndex = Math.max(
      0,
      players.findIndex((player) => player.seat === state.activeSeat),
    );
    winnerStartDeg = starterIndex * slice;
    winnerEndDeg = winnerStartDeg + slice;
    angle = winnerStartDeg + slice / 2;
    sectors = players.map(
      (player, index) =>
        `${PLAYER_COLORS[player.seat]} ${(index * slice).toFixed(2)}deg ${((index + 1) * slice).toFixed(2)}deg`,
    );
  }

  const pointerStyle = {
    "--spin-from": `${reducedMotion ? angle : 135}deg`,
    "--spin-to": `${reducedMotion ? angle : 1080 + angle}deg`,
    "--spin-ms": `${Math.round(spinDuration)}ms`,
  } as CSSProperties;

  const winnerHighlight = `conic-gradient(transparent 0deg ${winnerStartDeg.toFixed(2)}deg, rgba(255, 250, 224, 0.34) ${winnerStartDeg.toFixed(2)}deg ${winnerEndDeg.toFixed(2)}deg, transparent ${winnerEndDeg.toFixed(2)}deg 360deg)`;

  return createPortal(
    <dialog
      ref={dialog}
      className="start-order-dialog"
      data-starter={state.activeSeat}
      data-revealed={settled}
      data-reduced-motion={reducedMotion}
      data-many={manyPlayers}
      aria-labelledby="start-order-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          return;
        }
        if (
          (event.key === "Enter" || event.key === " ") &&
          !event.repeat &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey
        ) {
          event.preventDefault();
          event.stopPropagation();
          finish.current();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        finish.current();
      }}
    >
      <article className="start-order-moment">
        <h2 id="start-order-title">
          {t("Qui commence ?", "Who starts?", "Ai đi trước?")}
        </h2>
        <div
          className={`start-order-stage${manyPlayers ? " start-order-stage--many" : ""}`}
        >
          <div
            className="start-order-wheel"
            style={{ background: `conic-gradient(${sectors.join(", ")})` }}
            aria-hidden="true"
          >
            {settled && (
              <span
                className="start-order-winner-wedge"
                style={{ background: winnerHighlight }}
              />
            )}
            <div
              className={`start-order-pointer${reducedMotion ? "" : " start-order-pointer--spin"}`}
              style={pointerStyle}
            />
            <span className="start-order-hub" />
          </div>
          {!manyPlayers &&
            CORNERS.map((seat) => {
              const player = players.find((entry) => entry.seat === seat);
              if (!player) return null;
              return (
                <div
                  key={seat}
                  className="start-order-player"
                  data-seat={seat}
                  data-first={settled && seat === state.activeSeat}
                  style={
                    { "--starter-color": PLAYER_COLORS[seat] } as CSSProperties
                  }
                >
                  <span className="start-order-number" aria-hidden="true">
                    {settled ? state.startingTurnOrder.indexOf(seat) + 1 : null}
                  </span>
                  <strong title={player.name}>{player.name}</strong>
                </div>
              );
            })}
        </div>
        <p
          className="start-order-result"
          data-settled={settled}
          style={{ "--winner-color": starterColor } as CSSProperties}
          role="status"
          aria-live="polite"
        >
          {settled ? (
            <span className="start-order-winner-pill">
              <span className="start-order-winner-dot" aria-hidden="true" />
              {t(
                `${starter?.name ?? "Le premier joueur"} commence !`,
                `${starter?.name ?? "The first player"} starts!`,
                `${starter?.name ?? "Người chơi đầu tiên"} đi trước!`,
              )}
            </span>
          ) : (
            ""
          )}
        </p>
        <ol
          className={`start-order-sequence${manyPlayers ? " start-order-sequence--many" : ""}`}
          aria-label={t("Ordre de jeu", "Turn order", "Thứ tự lượt chơi")}
          data-revealed={settled}
        >
          {order.map((player, index) => (
            <li key={player.seat} data-seat={player.seat} title={player.name}>
              <span
                className="start-order-number"
                style={
                  {
                    "--starter-color": PLAYER_COLORS[player.seat],
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span>{player.name}</span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="button blue start-order-continue"
          onClick={() => finish.current()}
        >
          {t("Commencer", "Start playing", "Bắt đầu chơi")}
        </button>
      </article>
    </dialog>,
    document.body,
  );
}
