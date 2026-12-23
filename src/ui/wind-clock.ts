const DRAW_EVERY_MS = 48;
/** Longest jump the clock may take, so coming back to the tab does not skip gusts. */
const MAX_STEP_S = 0.1;

export interface WindClock {
  readonly nowS: number;
  /** Paused by the player. */
  paused: boolean;
  /** Held while a drop replays, or while gusts are not in play. */
  held: boolean;
  reset: () => void;
}

/** Runs the wind and calls `draw` about 20 times a second while time is passing. */
export function startWindClock(paused: boolean, draw: (nowS: number) => void): WindClock {
  let nowS = 0;
  let last: number | null = null;
  let lastDraw = 0;
  const clock: WindClock = {
    get nowS() {
      return nowS;
    },
    paused,
    held: false,
    reset() {
      nowS = 0;
      draw(nowS);
    },
  };
  const tick = (now: number) => {
    const running = !clock.paused && !clock.held && !document.hidden;
    if (running && last !== null) {
      nowS += Math.min(MAX_STEP_S, (now - last) / 1000);
      if (now - lastDraw >= DRAW_EVERY_MS) {
        lastDraw = now;
        draw(nowS);
      }
    }
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return clock;
}
