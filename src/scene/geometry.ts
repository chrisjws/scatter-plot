import type { Orientation } from '../physics/index.ts';
import { floorsIn, type Scenario, type Target } from '../state/scenario.ts';

/** Drawing units. The scene is 380 x 540 and scales to fit. */
export const WALL_X = 40;
export const EDGE_X = 222;
const RELEASE_Y = 58;
/** Sideways scale. Heights use far fewer units per inch, so drift looks stretched. */
const X_PER_IN = 4.5;

export interface LogShape {
  rx: number;
  ry: number;
  /** Near side to center, so the drawn log touches what the physics says it touches. */
  halfWidthIn: number;
}

export const LOG_SHAPES: Readonly<Record<Orientation, LogShape>> = {
  sideways: { rx: 4, ry: 4, halfWidthIn: 0.625 },
  vertical: { rx: 3.5, ry: 9, halfWidthIn: 0.625 },
  tumbling: { rx: 10, ry: 4, halfWidthIn: 0.625 },
  pointing: { rx: 13, ry: 4, halfWidthIn: 3 },
};

export const yPerFt = (target: Target): number => (target === 10 ? 3.85 : 10);
export const yAt = (target: Target, depthFt: number): number =>
  RELEASE_Y + yPerFt(target) * depthFt;

/** Depth of a floor's slab below the release point. */
export const slabDepthFt = (target: Target, floor: number): number =>
  12 * (floorsIn(target) - floor) + 3;
export const groundDepthFt = (target: Target): number => 12 * floorsIn(target) - 6;

export const NEIGHBOR_X = 95;
/** Neighbor's head at full size: height above their floor, and radius. */
export const HEAD = { up: 50, r: 7 } as const;

/** Center of the log for a given drift, to the sideways scale. True everywhere outside the edge. */
export function logX(s: Pick<Scenario, 'orientation' | 'gapIn'>, driftIn: number): number {
  return EDGE_X + X_PER_IN * (s.gapIn + LOG_SHAPES[s.orientation].halfWidthIn - driftIn);
}
