import { LOG, M_PER_FT, M_PER_IN } from './constants.ts';

export const ORIENTATIONS = ['sideways', 'vertical', 'tumbling', 'pointing'] as const;
export type Orientation = (typeof ORIENTATIONS)[number];

/** Drag acceleration per unit of speed squared (1/m), PHYSICS.md section 4. */
export interface DragConstants {
  sidePerM: number;
  endPerM: number;
  tumblingPerM: number;
}

export function dragConstants(airDensityKgM3: number): DragConstants {
  const perArea = (0.5 * airDensityKgM3) / LOG.massKg;
  return {
    sidePerM: perArea * 0.75 * LOG.sideAreaM2,
    endPerM: perArea * 0.81 * LOG.endAreaM2,
    tumblingPerM: perArea * 0.77 * LOG.tumblingAreaM2,
  };
}

/** How each orientation clears or hits a rail, PHYSICS.md section 5. */
export interface Clearance {
  /** Drift past the gap needed to be fully inside the rail. */
  needM: number;
  /** Drift past the gap at which the log starts touching the rail's outer face. */
  limM: number;
  /** Extra depth below the floor before the log has fully passed a balcony. */
  extraM: number;
}

export const CLEARANCE: Readonly<Record<Orientation, Clearance>> = {
  sideways: { needM: 3.25 * M_PER_IN, limM: 0, extraM: 0 },
  vertical: { needM: 3.25 * M_PER_IN, limM: 0, extraM: 0.5 * M_PER_FT },
  tumbling: { needM: 5.625 * M_PER_IN, limM: -2.375 * M_PER_IN, extraM: 0 },
  pointing: { needM: 8 * M_PER_IN, limM: 0, extraM: 0 },
};
