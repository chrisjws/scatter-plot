import { describe, expect, it } from 'vitest';
import { createRandom, createWind } from '../src/physics/wind.ts';

const wind = (seed: number, meanMps = 7.6, gustDecay = 0.83) =>
  createWind({ meanMps, gustDecay, random: createRandom(seed) });
const TIMES = Array.from({ length: 200 }, (_, i) => i * 1.7 - 50);

describe('seeding', () => {
  it('gives identical signals for the same seed', () => {
    const [a, b] = [wind(8231), wind(8231)];
    for (const t of TIMES) {
      expect(a.meterMps(t)).toBe(b.meterMps(t));
      expect(a.readingMps(t)).toBe(b.readingMps(t));
      expect(a.buildingMps(t)).toBe(b.buildingMps(t));
    }
  });
  it('gives different signals for different seeds', () => {
    const [a, b] = [wind(1), wind(2)];
    const gaps = TIMES.map((t) => Math.abs(a.meterMps(t) - b.meterMps(t)));
    expect(Math.max(...gaps)).toBeGreaterThan(1);
  });
  it('spreads random numbers evenly from 0 to 1', () => {
    const random = createRandom(5);
    const values = Array.from({ length: 20000 }, random);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((a, b) => a + b) / values.length).toBeCloseTo(0.5, 1);
  });
});

describe('statistics over many seeds', () => {
  it.each([1.39, 7.6, 15.2])('mean and spread at %f m/s', (meanMps) => {
    let sum = 0;
    let squares = 0;
    let count = 0;
    for (let seed = 0; seed < 1500; seed++) {
      const w = wind(seed, meanMps);
      for (const t of [0, 400, 800]) {
        const v = w.meterMps(t);
        sum += v;
        squares += (v - meanMps) ** 2;
        count++;
      }
    }
    expect(Math.abs(sum / count / meanMps - 1)).toBeLessThan(0.02);
    const expected = wind(0, meanMps).sigmaMps;
    expect(Math.abs(Math.sqrt(squares / count) / expected - 1)).toBeLessThan(0.1);
    // Most of the 15% turbulence is inside the frequency range used.
    expect(expected / meanMps).toBeGreaterThan(0.12);
    expect(expected / meanMps).toBeLessThan(0.15);
  });
});

describe('travel to the building', () => {
  it('takes about 66 s at 3.11 mph', () => {
    expect(wind(1, 3.11 * 0.44704).travelS).toBeCloseTo(65.8, 1);
  });
  it('arrives unchanged when gusts do not decay', () => {
    const w = wind(3, 7.6, 0);
    for (const t of TIMES) expect(w.buildingMps(t)).toBeCloseTo(w.meterMps(t - w.travelS), 9);
  });
  it('matches the meter less when gusts decay faster', () => {
    const correlation = (gustDecay: number) => {
      let xy = 0;
      let xx = 0;
      let yy = 0;
      for (let seed = 0; seed < 1500; seed++) {
        const w = wind(seed, 7.6, gustDecay);
        const x = w.meterMps(-w.travelS) - 7.6;
        const y = w.buildingMps(0) - 7.6;
        xy += x * y;
        xx += x * x;
        yy += y * y;
      }
      return xy / Math.sqrt(xx * yy);
    };
    const usual = correlation(0.83);
    const choppy = correlation(3);
    expect(choppy).toBeLessThan(usual - 0.05);
    expect(usual).toBeLessThan(1);
    expect(choppy).toBeGreaterThan(0);
  });
});

it('shows a 1 s average as the reading', () => {
  const w = wind(9);
  let sum = 0;
  for (let i = 0; i < 1000; i++) sum += w.meterMps(20 - 0.5 + (i + 0.5) / 1000);
  expect(w.readingMps(20)).toBeCloseTo(sum / 1000, 5);
});

it('never blows backward at the building', () => {
  // Enough seeds to find rare lulls; the clamp is what keeps them at 0.
  for (let seed = 0; seed < 50; seed++) {
    for (const t of TIMES) expect(wind(seed, 1).buildingMps(t)).toBeGreaterThanOrEqual(0);
  }
});

it('rejects a mean wind it cannot model', () => {
  expect(() => wind(1, 0)).toThrow(RangeError);
  expect(() => wind(1, Infinity)).toThrow(RangeError);
});
