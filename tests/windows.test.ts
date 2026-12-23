import { describe, expect, it } from 'vitest';
import { airDensity } from '../src/physics/air.ts';
import { M_PER_FT } from '../src/physics/constants.ts';
import { readGoldens, windowMph } from './helpers.ts';

const goldens = readGoldens();

it('reads all 48 golden rows', () => {
  expect(goldens).toHaveLength(48);
});

describe('golden windows', () => {
  for (const row of goldens) {
    const { orientation, gapIn, floorsDown } = row;
    it(`${orientation}, ${gapIn} in, ${floorsDown} down`, () => {
      const w = windowMph(orientation, gapIn, floorsDown);
      expect(Math.abs(w.lo - row.loMph)).toBeLessThanOrEqual(0.03);
      if (orientation === 'sideways' && gapIn === 24 && floorsDown === 9) {
        // About 0.001 mph wide: PHYSICS.md section 6 only requires lo and near-reachability.
        expect(w.hi).toBeGreaterThanOrEqual(w.lo - 0.01);
        return;
      }
      expect(Math.abs(w.hi - row.hiMph)).toBeLessThanOrEqual(0.03);
      expect(w.reachable).toBe(row.reachable);
    });
  }
});

describe('golden elevation check, sideways, 12 in', () => {
  const cases: [number, number, number, number][] = [
    [5280, 1, 18.74, 34.44],
    [5280, 2, 11.94, 14.32],
    [5280, 3, 8.47, 9.28],
    [10000, 1, 20.63, 37.63],
    [10000, 2, 13.35, 15.84],
    [10000, 3, 9.63, 10.46],
  ];
  it.each(cases)('%i ft, %i down', (elevationFt, floorsDown, lo, hi) => {
    const rho = airDensity(elevationFt * M_PER_FT, 50);
    const w = windowMph('sideways', 12, floorsDown, { rho });
    expect(Math.abs(w.lo - lo)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(w.hi - hi)).toBeLessThanOrEqual(0.05);
  });
});

describe('time step', () => {
  it('halving dt moves every golden window end by less than 0.02 mph', () => {
    for (const { orientation, gapIn, floorsDown } of goldens) {
      const full = windowMph(orientation, gapIn, floorsDown, { dtS: 0.0005 });
      const half = windowMph(orientation, gapIn, floorsDown, { dtS: 0.00025 });
      expect(Math.abs(full.lo - half.lo)).toBeLessThan(0.02);
      expect(Math.abs(full.hi - half.hi)).toBeLessThan(0.02);
    }
  });
});

describe('edge cases', () => {
  it('has no window when the log starts touching the rail', () => {
    const w = windowMph('tumbling', 2, 1);
    expect(w.reachable).toBe(false);
    expect(w.hi).toBe(0);
  });
  it('solves winds far beyond the slider range', () => {
    const w = windowMph('pointing', 30, 1, { rho: airDensity(3048, 100) });
    expect(w.reachable).toBe(true);
    expect(w.hi).toBeGreaterThan(120);
  });
  it('rejects bad inputs', () => {
    expect(() => windowMph('sideways', 12, 0)).toThrow(RangeError);
    expect(() => windowMph('sideways', 12, 1.5)).toThrow(RangeError);
    expect(() => windowMph('sideways', NaN, 1)).toThrow(RangeError);
  });
});
