import { floorDepthM, groundDepthM, GUST_DT_S, railTopDepthM } from './constants.ts';
import { atRest, step } from './integrate.ts';
import { CLEARANCE, dragConstants, type Orientation } from './log.ts';

export interface FallScenario {
  orientation: Orientation;
  /** Balcony edge to the near side of the log at release. */
  gapM: number;
  /** Floors in the building. The log is dropped from the top one. */
  floors: number;
  airDensityKgM3: number;
}

/** `floorsDown` counts from the dropper's balcony, so 0 is their own. */
export type Outcome =
  { kind: 'land'; floorsDown: number } | { kind: 'rail'; floorsDown: number } | { kind: 'ground' };

export interface PathPoint {
  tS: number;
  /** Drift toward the building. */
  xM: number;
  /** Distance fallen. */
  yM: number;
}

export interface FallResult {
  path: PathPoint[];
  outcome: Outcome;
  averageWindMps: number;
}

/** Wind at the building, `tS` seconds after release. */
export type WindFn = (tS: number) => number;

const PATH_INTERVAL_S = 0.008;

/**
 * Drops the log and follows it until it stops (PHYSICS.md section 5).
 * Without `recordPath`, the path holds only its two ends.
 */
export function fall(
  scenario: FallScenario,
  windFn: WindFn,
  { dtS = GUST_DT_S, recordPath = true }: { dtS?: number; recordPath?: boolean } = {},
): FallResult {
  const { orientation, gapM, floors, airDensityKgM3 } = scenario;
  if (!Number.isInteger(floors) || floors < 1) {
    throw new RangeError('floors must be a whole number, 1 or more');
  }
  if (!Number.isFinite(gapM) || !(airDensityKgM3 > 0) || !(dtS > 0)) {
    throw new RangeError('gapM must be finite, airDensityKgM3 and dtS positive');
  }

  const { needM, limM, extraM } = CLEARANCE[orientation];
  const drag = dragConstants(airDensityKgM3);
  const insideM = gapM + needM;
  const touchM = gapM + limM;
  const samplesEvery = Math.max(1, Math.round(PATH_INTERVAL_S / dtS));

  const s = atRest();
  const path: PathPoint[] = [{ tS: 0, xM: 0, yM: 0 }];
  let windSum = 0;
  /** The balcony whose rail the log is beside or will reach next. */
  let level = 0;
  let passedRailTop = true;
  let inside = false;
  /** Nothing can happen above this depth, unless the log drifts into the rail face beside it. */
  let boundaryM = floorDepthM(0) + extraM;
  let besideRail = true;

  for (let i = 0; ; i++) {
    const windMps = windFn(i * dtS);
    if (!Number.isFinite(windMps)) throw new RangeError('windFn must return a finite speed');
    windSum += windMps;
    const x0 = s.xM;
    const y0 = s.yM;
    step(s, windMps, orientation, drag, dtS);
    const x1 = s.xM;
    const y1 = s.yM;

    const recordStep = recordPath && (i + 1) % samplesEvery === 0;
    if (y1 < boundaryM && !(besideRail && x1 > touchM)) {
      if (recordStep) path.push({ tS: (i + 1) * dtS, xM: x1, yM: y1 });
      continue;
    }

    /** Ends the fall `part` of the way through this step. */
    const finish = (outcome: Outcome, part: number): FallResult => {
      const end = {
        tS: (i + part) * dtS,
        xM: x0 + (x1 - x0) * part,
        yM: y0 + (y1 - y0) * part,
      };
      if (end.tS > (path.at(-1)?.tS ?? 0)) path.push(end);
      return { path, outcome, averageWindMps: windSum / (i + 1) };
    };
    const partAtDepth = (depthM: number) => (depthM - y0) / (y1 - y0);

    // One step can cross several boundaries, so handle each in the order the log meets it.
    for (;;) {
      if (inside) {
        const floorM = floorDepthM(level);
        if (y1 < floorM) break;
        return finish({ kind: 'land', floorsDown: level }, partAtDepth(floorM));
      }
      if (level >= floors) {
        const groundM = groundDepthM(floors);
        if (y1 < groundM) break;
        return finish({ kind: 'ground' }, partAtDepth(groundM));
      }
      if (!passedRailTop) {
        const railM = railTopDepthM(level);
        if (y1 < railM) break;
        const part = partAtDepth(railM);
        const xAtRail = x0 + (x1 - x0) * part;
        if (xAtRail >= insideM) {
          inside = true;
          continue;
        }
        if (xAtRail > touchM) return finish({ kind: 'rail', floorsDown: level }, part);
        passedRailTop = true;
      }
      const clearM = floorDepthM(level) + extraM;
      const partInBand = Math.min(1, partAtDepth(clearM));
      if (x0 + (x1 - x0) * partInBand > touchM) {
        const part = x0 >= touchM ? 0 : (touchM - x0) / (x1 - x0);
        return finish({ kind: 'rail', floorsDown: level }, part);
      }
      if (y1 < clearM) break;
      level += 1;
      passedRailTop = false;
    }

    besideRail = !inside && level < floors && passedRailTop;
    if (inside) boundaryM = floorDepthM(level);
    else if (level >= floors) boundaryM = groundDepthM(floors);
    else boundaryM = passedRailTop ? floorDepthM(level) + extraM : railTopDepthM(level);
    if (recordStep) path.push({ tS: (i + 1) * dtS, xM: x1, yM: y1 });
  }
}
