import { GRAVITY_MPS2, WINDOW_DT_S } from './constants.ts';
import type { DragConstants, Orientation } from './log.ts';

/** `x` is drift toward the building, `y` is distance fallen. */
export interface Motion {
  xM: number;
  yM: number;
  vxMps: number;
  vyMps: number;
}

export const atRest = (): Motion => ({ xM: 0, yM: 0, vxMps: 0, vyMps: 0 });

/** One semi-implicit Euler step (velocity, then position). Updates `s` in place for speed. */
export function step(
  s: Motion,
  windMps: number,
  orientation: Orientation,
  drag: DragConstants,
  dtS: number,
): void {
  const u = windMps - s.vxMps;
  const w = s.vyMps;
  const q = Math.sqrt(u * u + w * w);
  let ax: number;
  let dragY: number;
  switch (orientation) {
    case 'sideways':
      ax = drag.sidePerM * q * u;
      dragY = drag.sidePerM * q * w;
      break;
    case 'vertical':
      ax = drag.sidePerM * Math.abs(u) * u;
      dragY = drag.endPerM * q * w;
      break;
    case 'tumbling':
      ax = drag.tumblingPerM * q * u;
      dragY = drag.tumblingPerM * q * w;
      break;
    case 'pointing':
      ax = drag.endPerM * q * u;
      dragY = drag.sidePerM * w * w;
      break;
  }
  s.vxMps += ax * dtS;
  s.vyMps += (GRAVITY_MPS2 - dragY) * dtS;
  s.xM += s.vxMps * dtS;
  s.yM += s.vyMps * dtS;
}

/** Drift toward the building after falling `heightM` in a steady wind. */
export function driftAt(
  windMps: number,
  heightM: number,
  orientation: Orientation,
  drag: DragConstants,
  dtS: number = WINDOW_DT_S,
): number {
  if (!Number.isFinite(windMps) || !Number.isFinite(heightM) || !(dtS > 0)) {
    throw new RangeError('driftAt needs a finite wind and height, and a positive time step');
  }
  const s = atRest();
  let prevX = 0;
  let prevY = 0;
  while (s.yM < heightM) {
    prevX = s.xM;
    prevY = s.yM;
    step(s, windMps, orientation, drag, dtS);
  }
  if (s.yM === prevY) return s.xM;
  return prevX + ((s.xM - prevX) * (heightM - prevY)) / (s.yM - prevY);
}
