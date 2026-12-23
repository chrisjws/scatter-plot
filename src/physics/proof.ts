import { M_PER_FT } from './constants.ts';
import { CLEARANCE } from './log.ts';

/** The simplified model in docs/PROOF.md: no vertical drag, and a log far slower than the wind. */

const CLEARANCE_M = CLEARANCE.sideways.needM;
const G_MPS2 = 9.81;

/** Fall height to the target rail over fall height to the floor above it. */
export const heightRatio = (floorsDown: number): number => (4 * floorsDown) / (4 * floorsDown - 3);

/** Theorem (a): at or below this gap, no steady wind works. */
export const impossibleGapM = (floorsDown: number): number =>
  CLEARANCE_M / (heightRatio(floorsDown) ** 1.5 - 1);

/** Theorem (b): at or above this gap, some steady wind works. */
export const guaranteedGapM = (floorsDown: number): number =>
  CLEARANCE_M / (heightRatio(floorsDown) - 1);

/** Drift in the simplified model with K = 1. K cancels out of every ratio. */
export function simplifiedDrift(windMps: number, heightFt: number, steps = 4000): number {
  const fallS = Math.sqrt((2 * heightFt * M_PER_FT) / G_MPS2);
  const dtS = fallS / steps;
  let drift = 0;
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) * dtS;
    drift += (fallS - s) * windMps * Math.hypot(windMps, G_MPS2 * s) * dtS;
  }
  return drift;
}
