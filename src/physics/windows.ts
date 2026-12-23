import { floorDepthM, railTopDepthM, WINDOW_DT_S } from './constants.ts';
import { driftAt } from './integrate.ts';
import { CLEARANCE, dragConstants, type Orientation } from './log.ts';

export interface WindowQuery {
  orientation: Orientation;
  /** Balcony edge to the near side of the log at release. */
  gapM: number;
  /** Target balcony, counted down from the dropper's. */
  floorsDown: number;
  airDensityKgM3: number;
}

export interface WindWindow {
  /** Slowest wind that carries the log over the target's rail. */
  loMps: number;
  /** Fastest wind that still clears the balcony above. 0 if the log starts out touching. */
  hiMps: number;
  /** False when no steady wind works (`hiMps < loMps`). */
  reachable: boolean;
}

/** A drift error this small is far below any meaningful wind speed difference. */
const DRIFT_TOLERANCE_M = 1e-9;
const MAX_GUESSES = 100;

/** Range of steady winds that land the log on the target (PHYSICS.md section 6). */
export function findWindow(query: WindowQuery, dtS: number = WINDOW_DT_S): WindWindow {
  const { orientation, gapM, floorsDown, airDensityKgM3 } = query;
  if (!Number.isInteger(floorsDown) || floorsDown < 1) {
    throw new RangeError('floorsDown must be a whole number, 1 or more');
  }
  if (!Number.isFinite(gapM) || !(airDensityKgM3 > 0)) {
    throw new RangeError('gapM must be finite and airDensityKgM3 positive');
  }
  const { needM, limM, extraM } = CLEARANCE[orientation];
  const drag = dragConstants(airDensityKgM3);

  /**
   * Bracketed root find. Same answer as the bisection in PHYSICS.md section 6, but it aims each
   * guess with a straight line between the bracket ends (Illinois method), so it needs several
   * times fewer falls. Drift strictly increases with wind, so there is exactly one root.
   */
  const windForDrift = (heightM: number, targetM: number): number => {
    const excess = (windMps: number) => driftAt(windMps, heightM, orientation, drag, dtS) - targetM;
    let below = 0;
    let belowExcess = -targetM;
    let above = 32;
    let aboveExcess = excess(above);
    while (aboveExcess < 0) {
      below = above;
      belowExcess = aboveExcess;
      above *= 2;
      aboveExcess = excess(above);
    }
    let lastSide = 0;
    for (let i = 0; i < MAX_GUESSES; i++) {
      const guess = (below * aboveExcess - above * belowExcess) / (aboveExcess - belowExcess);
      const e = excess(guess);
      if (Math.abs(e) < DRIFT_TOLERANCE_M) return guess;
      if (e < 0) {
        below = guess;
        belowExcess = e;
        if (lastSide === -1) aboveExcess /= 2;
        lastSide = -1;
      } else {
        above = guess;
        aboveExcess = e;
        if (lastSide === 1) belowExcess /= 2;
        lastSide = 1;
      }
    }
    throw new Error('Window solver did not converge');
  };

  const loMps = windForDrift(railTopDepthM(floorsDown), gapM + needM);
  const hiMps =
    gapM + limM <= 0 ? 0 : windForDrift(floorDepthM(floorsDown - 1) + extraM, gapM + limM);
  return { loMps, hiMps, reachable: hiMps >= loMps };
}
