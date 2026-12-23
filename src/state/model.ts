import {
  airDensity,
  createRandom,
  createWind,
  fall,
  findWindow,
  M_PER_FT,
  M_PER_IN,
  MPS_PER_MPH,
  WINDOW_DT_S,
  type FallResult,
  type GustyWind,
} from '../physics/index.ts';
import type { OddsQuery } from '../physics/odds.ts';
import { CHOPPY_GUST_DECAY, DEFAULT_GUST_DECAY } from '../physics/wind.ts';
import {
  floorsIn,
  LIMITS,
  maxWindMph,
  roundWind,
  targetFloor,
  type Conditions,
  type Scenario,
  type SteadyDrop,
} from './scenario.ts';

/** Steady winds that land on one floor. */
export interface FloorWindow {
  floor: number;
  loMph: number;
  hiMph: number;
}

const densityFor = (c: Conditions): number => airDensity(c.elevationFt * M_PER_FT, c.humidityPct);

/** The window for one floor, or null if no steady wind reaches it. */
export function windowForFloor(c: Conditions, floor: number): FloorWindow | null {
  const w = findWindow({
    orientation: c.orientation,
    gapM: c.gapIn * M_PER_IN,
    floorsDown: floorsIn(c.target) - floor,
    airDensityKgM3: densityFor(c),
  });
  return w.reachable ? { floor, loMph: w.loMps / MPS_PER_MPH, hiMph: w.hiMps / MPS_PER_MPH } : null;
}

/** Windows for every reachable floor below the dropper, lowest floor (slowest wind) first. */
export function allWindows(c: Conditions): FloorWindow[] {
  const windows: FloorWindow[] = [];
  for (let floor = 1; floor < floorsIn(c.target); floor++) {
    const w = windowForFloor(c, floor);
    if (w) windows.push(w);
  }
  return windows;
}

export const targetWindow = (c: Conditions, windows: FloorWindow[]): FloorWindow | null =>
  windows.find((w) => w.floor === targetFloor(c.target)) ?? null;

/**
 * A wind near the middle of the window. Rounded to the slider's 0.1 mph steps when the rounded
 * wind still lands, exact when the window is too narrow for that.
 */
export function aimFor(c: Conditions, window: FloorWindow): number {
  const middle = (window.loMph + Math.min(window.hiMph, maxWindMph(c.orientation))) / 2;
  const rounded = Math.round(middle * 10) / 10;
  return rounded > window.loMph && rounded < window.hiMph ? rounded : roundWind(middle);
}

/** Smallest whole-inch gap on the slider that makes the target reachable, or null. */
export function smallestWorkingGap(c: Conditions): number | null {
  const works = (gapIn: number) => windowForFloor({ ...c, gapIn }, targetFloor(c.target)) !== null;
  // A bigger gap never closes a window, so halving the range finds the first one that works.
  let low: number = LIMITS.gapIn.min;
  let high: number = LIMITS.gapIn.max;
  if (!works(high)) return null;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (works(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

/** Uses the window solver's time step, so the landing strip and the drop always agree. */
export function dropInSteadyWind(s: SteadyDrop): FallResult {
  return fall(
    {
      orientation: s.orientation,
      gapM: s.gapIn * M_PER_IN,
      floors: floorsIn(s.target),
      airDensityKgM3: densityFor(s),
    },
    () => s.windMph * MPS_PER_MPH,
    { dtS: WINDOW_DT_S },
  );
}

/** Gusts average the middle of the window. */
export const meanGustMph = (w: FloorWindow): number => (w.loMph + w.hiMph) / 2;

export const gustsFor = (s: Pick<Scenario, 'seed'>, w: FloorWindow): GustyWind =>
  createWind({ meanMps: meanGustMph(w) * MPS_PER_MPH, random: createRandom(s.seed) });

/** Drops at `clockS` on the wind clock, into whatever is reaching the building from then on. */
export function dropInGusts(c: Conditions, wind: GustyWind, clockS: number): FallResult {
  return fall(
    {
      orientation: c.orientation,
      gapM: c.gapIn * M_PER_IN,
      floors: floorsIn(c.target),
      airDensityKgM3: densityFor(c),
    },
    (tS) => wind.buildingMps(clockS + tS),
  );
}

/** Fixed, so the same scenario always shows the same odds. */
const ODDS_SEED = 1;

/** What to simulate for the odds page, or null if the target cannot be hit. */
export function oddsQueryFor(c: Conditions): OddsQuery | null {
  const w = windowForFloor(c, targetFloor(c.target));
  if (!w) return null;
  return {
    scenario: {
      orientation: c.orientation,
      gapM: c.gapIn * M_PER_IN,
      floors: floorsIn(c.target),
      airDensityKgM3: densityFor(c),
    },
    floorsDown: floorsIn(c.target) - targetFloor(c.target),
    meanMps: meanGustMph(w) * MPS_PER_MPH,
    gustDecays: [DEFAULT_GUST_DECAY, CHOPPY_GUST_DECAY],
    seed: ODDS_SEED,
  };
}
