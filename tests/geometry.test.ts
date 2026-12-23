import { describe, expect, it } from 'vitest';
import { ORIENTATIONS } from '../src/physics/index.ts';
import { drawFall } from '../src/scene/drawn-fall.ts';
import {
  EDGE_X,
  HEAD,
  LOG_SHAPES,
  logX,
  NEIGHBOR_X,
  slabDepthFt,
  yAt,
  yPerFt,
} from '../src/scene/geometry.ts';
import { allWindows, dropInSteadyWind } from '../src/state/model.ts';
import { DEFAULT_CONDITIONS, maxWindMph, type SteadyDrop } from '../src/state/scenario.ts';

const draw = (s: SteadyDrop) => {
  const { path, outcome } = dropInSteadyWind(s);
  return { path, outcome, drawn: drawFall(s, path, outcome) };
};

it.each(ORIENTATIONS)('a %s log touches the rail exactly at the edge', (orientation) => {
  const s = { orientation, gapIn: 24 };
  expect(logX(s, 24 + LOG_SHAPES[orientation].halfWidthIn)).toBeCloseTo(EDGE_X, 9);
});

describe.each([3, 10] as const)('landings, target %i', (target) => {
  it.each(ORIENTATIONS)('%s: hits the head or lands short, never passes through', (orientation) => {
    const { rx, ry } = LOG_SHAPES[orientation];
    const size = yPerFt(target) / 10;
    let bonks = 0;
    for (const gapIn of [12, 24, 30]) {
      const c = { ...DEFAULT_CONDITIONS, target, orientation, gapIn };
      for (const w of allWindows(c)) {
        for (const share of [0.02, 0.25, 0.5, 0.75, 0.98]) {
          const windMph = w.loMph + (w.hiMph - w.loMph) * share;
          if (windMph > maxWindMph(orientation)) continue;
          const { outcome, drawn } = draw({ ...c, windMph });
          expect(outcome.kind).toBe('land');
          const floorY = yAt(target, slabDepthFt(target, w.floor));
          const headEdge = NEIGHBOR_X + HEAD.r * size + rx;
          const xs = drawn.frames.map((f) => f.x);
          expect(Math.min(...xs)).toBeGreaterThanOrEqual(headEdge - 1e-6);
          expect(drawn.frames.at(-1)?.y).toBeCloseTo(floorY - ry, 6);
          drawn.frames.slice(1).forEach((f, i) => {
            const last = drawn.frames[i];
            expect(f.tS).toBeGreaterThan(last?.tS ?? NaN);
            expect(Math.abs(f.x - (last?.x ?? NaN))).toBeLessThan(12);
          });
          if (drawn.bonk) {
            bonks++;
            const hit = drawn.frames.find((f) => f.tS === drawn.reactAtS);
            expect(hit?.x).toBeCloseTo(headEdge, 6);
            expect(hit?.y).toBeCloseTo(floorY - HEAD.up * size, 6);
          }
        }
      }
    }
    expect(bonks).toBeGreaterThan(3);
  });
});

it('the default drop is a head shot', () => {
  expect(draw({ ...DEFAULT_CONDITIONS, windMph: 33.9 }).drawn.bonk).toBe(true);
});

it('leaves rail hits and misses to scale', () => {
  for (const windMph of [0, 21, 50]) {
    const s = { ...DEFAULT_CONDITIONS, windMph };
    const { path, drawn } = draw(s);
    expect(drawn.bonk).toBe(false);
    drawn.frames.forEach((f, i) => {
      expect(f.x).toBeCloseTo(logX(s, (path[i]?.xM ?? NaN) / 0.0254), 9);
    });
  }
});
