import {
  airDensity,
  dragConstants,
  driftAt,
  findWindow,
  LOG,
  M_PER_FT,
  M_PER_IN,
  MPS_PER_MPH,
  type Orientation,
} from '../physics/index.ts';
import { impossibleGapM } from '../physics/proof.ts';
import { travelTimeS } from '../physics/wind.ts';
import { smallestGapIn } from '../math/values.ts';
import { allWindows, type FloorWindow } from '../state/model.ts';
import { DEFAULT_CONDITIONS } from '../state/scenario.ts';
import { formatWindow } from '../ui/copy.ts';
import { formatElevation, formatGap, windNumber, windUnit } from '../ui/units.ts';
import { driftFigure, floorsFigure } from './figures.ts';

/** The paper always reports this case, whatever is set on the Play page. */
export const PAPER_GAP_IN = 24;
const RHO = airDensity(0, 50);
const GRAVITY_MPS2 = 9.81;
const AIR_VISCOSITY_M2_PER_S = 1.51e-5;

interface Case {
  orientation?: Orientation;
  floorsDown?: number;
  gapIn?: number;
  rho?: number;
}

function windowFor(c: Case): FloorWindow | null {
  const floorsDown = c.floorsDown ?? 2;
  const w = findWindow({
    orientation: c.orientation ?? 'sideways',
    gapM: (c.gapIn ?? PAPER_GAP_IN) * M_PER_IN,
    floorsDown,
    airDensityKgM3: c.rho ?? RHO,
  });
  if (!w.reachable) return null;
  return { floor: 4 - floorsDown, loMph: w.loMps / MPS_PER_MPH, hiMph: w.hiMps / MPS_PER_MPH };
}

const SENSITIVITY: Readonly<Record<string, Case>> = {
  base: {},
  'gap-less': { gapIn: PAPER_GAP_IN - 3 },
  'gap-more': { gapIn: PAPER_GAP_IN + 3 },
  // Drag per unit mass is all that matters, so a lighter log is the same as denser air.
  'mass-less': { rho: RHO / 0.9 },
  'mass-more': { rho: RHO / 1.1 },
  humid: { rho: airDensity(0, 100) },
  mile: { rho: airDensity(5280 * M_PER_FT, 50) },
};

/** Every computed number in the paper, by the name in its `data-v` attribute. */
export function paperValues(): Record<string, string> {
  const show = (c: Case) => {
    const w = windowFor(c);
    return w ? formatWindow(w) : 'none';
  };
  const base = windowFor({});
  if (!base) throw new Error('The base case must be reachable');
  const meanMph = (base.loMph + base.hiMph) / 2;
  const v = meanMph * MPS_PER_MPH;
  const heightM = 24 * M_PER_FT;
  const drag = dragConstants(RHO);
  const impactMps = Math.sqrt(2 * GRAVITY_MPS2 * heightM);
  const drift = (mph: number) => driftAt(mph * MPS_PER_MPH, heightM, 'sideways', drag);
  const diameterM = LOG.diameterM;

  const values: Record<string, string> = {
    unit: windUnit(),
    gap: formatGap(PAPER_GAP_IN),
    'gap-limit': (impossibleGapM(2) / M_PER_IN).toFixed(2),
    'gap-found': String(smallestGapIn(2)),
    'mean-2': `${windNumber(meanMph)} ${windUnit()}`,
    tau: travelTimeS(v).toFixed(0),
    mass: (LOG.massKg * 1000).toFixed(0),
    reynolds: (
      Math.round((Math.hypot(v, impactMps) * diameterM) / AIR_VISCOSITY_M2_PER_S / 1e3) * 1e3
    ).toLocaleString('en-US'),
    froude: ((v * v) / (GRAVITY_MPS2 * heightM)).toFixed(2),
    'drag-group': (drag.sidePerM * heightM).toFixed(2),
    terminal: windNumber(Math.sqrt(GRAVITY_MPS2 / drag.sidePerM) / MPS_PER_MPH),
    exponent: Math.log2(drift(20) / drift(10)).toFixed(1),
    'lbl-gap-less': formatGap(PAPER_GAP_IN - 3),
    'lbl-gap-more': formatGap(PAPER_GAP_IN + 3),
    'lbl-mile': formatElevation(5280),
  };
  for (const orientation of ['sideways', 'vertical', 'tumbling', 'pointing'] as const) {
    for (const floorsDown of [1, 2, 3]) {
      values[`${orientation}-${4 - floorsDown}`] = show({ orientation, floorsDown });
    }
  }
  for (const [name, c] of Object.entries(SENSITIVITY)) {
    const w = windowFor(c);
    values[`s-${name}`] = show(c);
    values[`width-${name}`] = w ? windNumber(w.hiMph - w.loMph) : '0';
  }
  return values;
}

/** The figures, by the name in their `data-figure` attribute. */
export function paperFigures(): Record<string, string> {
  const base = windowFor({});
  if (!base) throw new Error('The base case must be reachable');
  return {
    drift: driftFigure(PAPER_GAP_IN, base, RHO),
    floors: floorsFigure(allWindows({ ...DEFAULT_CONDITIONS, target: 10, gapIn: PAPER_GAP_IN })),
  };
}
