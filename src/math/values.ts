import {
  airDensity,
  dragConstants,
  findWindow,
  LOG,
  M_PER_FT,
  M_PER_IN,
  MPS_PER_MPH,
} from '../physics/index.ts';
import { guaranteedGapM, impossibleGapM } from '../physics/proof.ts';
import { travelTimeS } from '../physics/wind.ts';
import { targetWindow, windowForFloor, type FloorWindow } from '../state/model.ts';
import { targetFloor, type Conditions } from '../state/scenario.ts';
import { describeLog, formatWindow, ordinal } from '../ui/copy.ts';
import { formatElevation, formatGap, windNumber, windUnit } from '../ui/units.ts';

/** Smallest gap that works for a sideways log in normal air, rounded up to a quarter inch. */
export function smallestGapIn(floorsDown: number): number {
  const works = (quarters: number) =>
    findWindow({
      orientation: 'sideways',
      gapM: (quarters / 4) * M_PER_IN,
      floorsDown,
      airDensityKgM3: airDensity(0, 50),
    }).reachable;
  let low = Math.floor((impossibleGapM(floorsDown) / M_PER_IN) * 4);
  let high = Math.ceil((guaranteedGapM(floorsDown) / M_PER_IN) * 4);
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (works(mid)) high = mid;
    else low = mid;
  }
  return high / 4;
}

const PROOF_FLOORS = [1, 2, 3, 9] as const;
const inches = (m: number): string => (m / M_PER_IN).toFixed(2);

const windsFor = (c: Conditions): string => {
  const w: FloorWindow | null = windowForFloor(c, targetFloor(c.target));
  return w ? `${formatWindow(w)} ${windUnit()}` : 'no wind works';
};

/** Every computed number on the math page, by the name in its `data-v` attribute. */
export function mathValues(c: Conditions, windows: FloorWindow[]): Record<string, string> {
  const drag = dragConstants(1.2);
  const volumeCm3 = LOG.endAreaM2 * LOG.lengthM * 1e6;
  const massG = LOG.massKg * 1000;
  const density = (elevationFt: number, humidityPct: number) =>
    airDensity(elevationFt * M_PER_FT, humidityPct).toFixed(3);
  const target = targetWindow(c, windows);
  const meanMph = target ? (target.loMph + target.hiMph) / 2 : 17.1;

  const values: Record<string, string> = {
    volume: volumeCm3.toFixed(0),
    mass: massG.toFixed(0),
    'published-each': (128 / 1.1).toFixed(0),
    'mass-over': ((massG / (128 / 1.1) - 1) * 100).toFixed(0),
    'k-side': drag.sidePerM.toFixed(5),
    'k-end': drag.endPerM.toFixed(5),
    'k-tumble': drag.tumblingPerM.toFixed(5),
    setup: `${ordinal(targetFloor(c.target))} floor${c.target === 10 ? ' from the 10th' : ''}, ${describeLog(c.orientation)}, ${formatGap(c.gapIn)} gap`,
    'rho-dry': density(c.elevationFt, 0),
    'rho-humid': density(c.elevationFt, 100),
    'winds-dry': windsFor({ ...c, humidityPct: 0 }),
    'winds-humid': windsFor({ ...c, humidityPct: 100 }),
    'rho-sea': density(0, c.humidityPct),
    'rho-mile': density(5280, c.humidityPct),
    'winds-sea': windsFor({ ...c, elevationFt: 0 }),
    'winds-mile': windsFor({ ...c, elevationFt: 5280 }),
    'mean-wind': `${windNumber(meanMph)} ${windUnit()}`,
    mile: formatElevation(5280),
    travel: travelTimeS(meanMph * MPS_PER_MPH).toFixed(0),
    'original-limit': inches(impossibleGapM(2)),
  };
  for (const n of PROOF_FLOORS) {
    values[`a-${n}`] = inches(impossibleGapM(n));
    values[`sim-${n}`] = String(smallestGapIn(n));
    values[`b-${n}`] = inches(guaranteedGapM(n));
  }
  return values;
}
