import { readFileSync } from 'node:fs';
import { airDensity } from '../src/physics/air.ts';
import { M_PER_FT, M_PER_IN, MPS_PER_MPH } from '../src/physics/constants.ts';
import { fall, type FallResult } from '../src/physics/fall.ts';
import { driftAt } from '../src/physics/integrate.ts';
import { dragConstants, ORIENTATIONS, type Orientation } from '../src/physics/log.ts';
import { findWindow } from '../src/physics/windows.ts';

export const DEFAULT_RHO = airDensity(0, 50);

export interface GoldenRow {
  orientation: Orientation;
  gapIn: number;
  floorsDown: number;
  loMph: number;
  hiMph: number;
  reachable: boolean;
}

function parseOrientation(text: string | undefined): Orientation {
  const found = ORIENTATIONS.find((o) => o === text);
  if (found === undefined) throw new Error(`Bad orientation: ${String(text)}`);
  return found;
}

export function readGoldens(): GoldenRow[] {
  const text = readFileSync(new URL('../docs/golden-windows.csv', import.meta.url), 'utf8');
  return text
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const cells = line.split(',');
      return {
        orientation: parseOrientation(cells[0]),
        gapIn: Number(cells[1]),
        floorsDown: Number(cells[2]),
        loMph: Number(cells[3]),
        hiMph: Number(cells[4]),
        reachable: cells[5] === 'yes',
      };
    });
}

export function windowMph(
  orientation: Orientation,
  gapIn: number,
  floorsDown: number,
  options: { rho?: number; dtS?: number } = {},
) {
  const { rho = DEFAULT_RHO, dtS } = options;
  const w = findWindow(
    { orientation, gapM: gapIn * M_PER_IN, floorsDown, airDensityKgM3: rho },
    dtS,
  );
  return { lo: w.loMps / MPS_PER_MPH, hi: w.hiMps / MPS_PER_MPH, reachable: w.reachable };
}

export function driftIn(
  orientation: Orientation,
  windMph: number,
  heightFt: number,
  rho = DEFAULT_RHO,
): number {
  return (
    driftAt(windMph * MPS_PER_MPH, heightFt * M_PER_FT, orientation, dragConstants(rho)) / M_PER_IN
  );
}

/** Steady-wind fall at the same time step the window solver uses. */
export function steadyFall(
  orientation: Orientation,
  gapIn: number,
  windMph: number,
  floors = 4,
): FallResult {
  return fall(
    { orientation, gapM: gapIn * M_PER_IN, floors, airDensityKgM3: DEFAULT_RHO },
    () => windMph * MPS_PER_MPH,
    { dtS: 0.0005 },
  );
}

/** Small seeded generator so property tests are repeatable. */
export function seededRandom(seed: number): (min: number, max: number) => number {
  let a = seed >>> 0;
  return (min, max) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}
