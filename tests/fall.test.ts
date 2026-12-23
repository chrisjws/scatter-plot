import { describe, expect, it } from 'vitest';
import { M_PER_FT, M_PER_IN, MPS_PER_MPH } from '../src/physics/constants.ts';
import { fall } from '../src/physics/fall.ts';
import { DEFAULT_RHO, readGoldens, steadyFall, windowMph } from './helpers.ts';

describe('fall() agrees with findWindow()', () => {
  const EDGE_MPH = 0.001;
  for (const { orientation, gapIn, floorsDown } of readGoldens()) {
    const w = windowMph(orientation, gapIn, floorsDown);
    if (w.hi - w.lo < 0.05) continue;
    it(`${orientation}, ${gapIn} in, ${floorsDown} down`, () => {
      const floors = floorsDown === 9 ? 10 : 4;
      const target = { kind: 'land', floorsDown };
      const outcome = (mph: number) => steadyFall(orientation, gapIn, mph, floors).outcome;
      expect(outcome(w.lo + EDGE_MPH)).toEqual(target);
      expect(outcome((w.lo + w.hi) / 2)).toEqual(target);
      expect(outcome(w.hi - EDGE_MPH)).toEqual(target);
      expect(outcome(w.lo - EDGE_MPH)).not.toEqual(target);
      expect(outcome(w.hi + EDGE_MPH)).toEqual({ kind: 'rail', floorsDown: floorsDown - 1 });
    });
  }
});

describe('known outcomes, sideways, 3 in gap', () => {
  it.each([
    [0, { kind: 'ground' }],
    [3, { kind: 'rail', floorsDown: 2 }],
    [5.7, { kind: 'rail', floorsDown: 1 }],
    [12, { kind: 'land', floorsDown: 1 }],
    [16, { kind: 'rail', floorsDown: 0 }],
  ])('%f mph', (mph, expected) => {
    expect(steadyFall('sideways', 3, mph).outcome).toEqual(expected);
  });

  it('hits the outer face, not the rail top, at 5.7 mph', () => {
    const end = steadyFall('sideways', 3, 5.7).path.at(-1);
    expect(end?.yM).toBeGreaterThan(12 * M_PER_FT);
    expect(end?.yM).toBeLessThan(15 * M_PER_FT);
    expect(end?.xM).toBeCloseTo(3 * M_PER_IN, 9);
  });
});

describe('path and average wind', () => {
  const scenario = {
    orientation: 'sideways',
    gapM: 24 * M_PER_IN,
    floors: 4,
    airDensityKgM3: DEFAULT_RHO,
  } as const;

  it('starts at the release point and ends on the floor it lands on', () => {
    const { path, outcome } = steadyFall('sideways', 24, 33.9);
    expect(outcome).toEqual({ kind: 'land', floorsDown: 1 });
    expect(path[0]).toEqual({ tS: 0, xM: 0, yM: 0 });
    expect(path.at(-1)?.yM).toBeCloseTo(15 * M_PER_FT, 9);
  });
  it('ends at the ground on a miss', () => {
    const { path } = steadyFall('sideways', 24, 0);
    expect(path.at(-1)?.yM).toBeCloseTo(42 * M_PER_FT, 9);
  });
  it('moves forward in time and down', () => {
    const { path } = steadyFall('tumbling', 24, 18);
    path.slice(1).forEach((p, i) => {
      expect(p.tS).toBeGreaterThan(path[i]?.tS ?? NaN);
      expect(p.yM).toBeGreaterThan(path[i]?.yM ?? NaN);
    });
  });
  it('reports the wind when it is constant', () => {
    expect(steadyFall('sideways', 24, 17.1).averageWindMps).toBeCloseTo(17.1 * MPS_PER_MPH, 9);
  });
  it('averages a changing wind over the fall only', () => {
    const { path, averageWindMps } = fall(scenario, (tS) => 2 * tS);
    expect(averageWindMps).toBeCloseTo(path.at(-1)?.tS ?? NaN, 2);
  });
  it('rejects bad inputs instead of looping forever', () => {
    expect(() => fall(scenario, () => NaN)).toThrow(RangeError);
    expect(() => fall({ ...scenario, floors: 0 }, () => 1)).toThrow(RangeError);
    expect(() => fall({ ...scenario, gapM: NaN }, () => 1)).toThrow(RangeError);
    expect(() => fall(scenario, () => 1, { dtS: 0 })).toThrow(RangeError);
  });
});
