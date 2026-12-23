import { describe, expect, it } from 'vitest';
import { M_PER_IN, MPS_PER_MPH } from '../src/physics/index.ts';
import {
  guaranteedGapM,
  heightRatio,
  impossibleGapM,
  simplifiedDrift,
} from '../src/physics/proof.ts';
import { smallestGapIn } from '../src/math/values.ts';
import { windowMph } from './helpers.ts';

it('lemma: q < x(H2)/x(H1) < q^(3/2) for n = 1 to 20 and V = 1 to 60 mph', () => {
  for (let n = 1; n <= 20; n++) {
    const q = heightRatio(n);
    for (let mph = 1; mph <= 60; mph++) {
      const v = mph * MPS_PER_MPH;
      const ratio = simplifiedDrift(v, 12 * n) / simplifiedDrift(v, 12 * n - 9);
      expect(ratio).toBeGreaterThan(q);
      expect(ratio).toBeLessThan(q ** 1.5);
    }
  }
});

describe('minimum gaps in PROOF.md', () => {
  it.each([
    [1, 0.46, 1, 1.08],
    [2, 3.17, 4, 5.42],
    [3, 6.02, 6.75, 9.75],
    [9, 23.3, 24, 35.75],
  ])('%i down', (n, impossible, simulated, guaranteed) => {
    expect(impossibleGapM(n) / M_PER_IN).toBeCloseTo(impossible, n === 9 ? 1 : 2);
    expect(guaranteedGapM(n) / M_PER_IN).toBeCloseTo(guaranteed, 2);
    expect(simulated).toBeGreaterThan(impossibleGapM(n) / M_PER_IN);
    expect(simulated).toBeLessThan(guaranteedGapM(n) / M_PER_IN);
    // The table rounds up to a quarter inch. The full model agrees with it.
    expect(smallestGapIn(n)).toBe(simulated);
    expect(windowMph('sideways', simulated, n).reachable).toBe(true);
    expect(windowMph('sideways', simulated - 0.25, n).reachable).toBe(false);
  });
});
