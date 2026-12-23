import { describe, expect, it } from 'vitest';
import { M_PER_IN, MPS_PER_MPH } from '../src/physics/index.ts';
import { createOddsRun, ODDS_TRIALS } from '../src/physics/odds.ts';
import { DEFAULT_RHO, windowMph } from './helpers.ts';

function run(floorsDown: number, trials = ODDS_TRIALS, seed = 1) {
  const w = windowMph('sideways', 24, floorsDown);
  const odds = createOddsRun({
    scenario: {
      orientation: 'sideways',
      gapM: 24 * M_PER_IN,
      floors: floorsDown === 9 ? 10 : 4,
      airDensityKgM3: DEFAULT_RHO,
    },
    floorsDown,
    meanMps: ((w.lo + w.hi) / 2) * MPS_PER_MPH,
    gustDecays: [0.83, 3],
    seed,
  });
  odds.advance(trials);
  return odds.hits.map((h) => ({
    random: (100 * h.random) / trials,
    live: (100 * h.live) / trials,
    wait: (100 * h.wait) / trials,
  }));
}

describe('golden odds, sideways, 24 in, within 4 points', () => {
  it.each([
    [1, 98, 98, 100, 100],
    [2, 58, 52, 81, 69],
    [3, 42, 38, 62, 49],
    [9, 1, 1, 1, 1],
  ])('%i down', (floorsDown, random, live, wait, waitChoppy) => {
    const [usual, choppy] = run(floorsDown);
    expect(Math.abs((usual?.random ?? NaN) - random)).toBeLessThanOrEqual(4);
    expect(Math.abs((usual?.live ?? NaN) - live)).toBeLessThanOrEqual(4);
    expect(Math.abs((usual?.wait ?? NaN) - wait)).toBeLessThanOrEqual(4);
    expect(Math.abs((choppy?.wait ?? NaN) - waitChoppy)).toBeLessThanOrEqual(4);
  });
});

it('is repeatable', () => {
  expect(run(2, 300, 7)).toEqual(run(2, 300, 7));
  expect(run(2, 300, 7)).not.toEqual(run(2, 300, 8));
});

it('rejects a mean wind it cannot model', () => {
  expect(() =>
    createOddsRun({
      scenario: { orientation: 'sideways', gapM: 0.6, floors: 4, airDensityKgM3: 1.2 },
      floorsDown: 1,
      meanMps: 0,
      gustDecays: [1],
      seed: 1,
    }),
  ).toThrow(RangeError);
});
