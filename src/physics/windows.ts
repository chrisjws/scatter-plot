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

/** Halving a bracket this many times takes it below any meaningful wind speed difference. */
const BISECTIONS = 40;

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

  const windForDrift = (heightM: number, targetM: number): number => {
    const drift = (windMps: number) => driftAt(windMps, heightM, orientation, drag, dtS);
    let below = 0;
    let above = 32;
    while (drift(above) < targetM) {
      below = above;
      above *= 2;
    }
    for (let i = 0; i < BISECTIONS; i++) {
      const mid = (below + above) / 2;
      if (drift(mid) < targetM) below = mid;
      else above = mid;
    }
    return above;
  };

  const loMps = windForDrift(railTopDepthM(floorsDown), gapM + needM);
  const hiMps =
    gapM + limM <= 0 ? 0 : windForDrift(floorDepthM(floorsDown - 1) + extraM, gapM + limM);
  return { loMps, hiMps, reachable: hiMps >= loMps };
}
