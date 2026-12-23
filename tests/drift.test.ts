import { describe, expect, it } from 'vitest';
import { airDensity } from '../src/physics/air.ts';
import { ORIENTATIONS } from '../src/physics/log.ts';
import { driftIn, seededRandom } from './helpers.ts';

const HEIGHTS_FT = [3, 12, 15, 24, 36];
const GOLDEN_DRIFT_IN: [number, number[]][] = [
  [5, [0.389, 2.143, 2.873, 5.405, 9.457]],
  [10, [1.334, 6.145, 7.976, 14.042, 23.299]],
  [20, [5.026, 20.739, 26.218, 43.36, 67.777]],
];

describe('golden drift, sideways', () => {
  for (const [windMph, drifts] of GOLDEN_DRIFT_IN) {
    drifts.forEach((expected, i) => {
      const heightFt = HEIGHTS_FT[i] ?? NaN;
      it(`${windMph} mph at ${heightFt} ft`, () => {
        const actual = driftIn('sideways', windMph, heightFt);
        expect(Math.abs(actual / expected - 1)).toBeLessThanOrEqual(0.005);
      });
    });
  }
});

describe.each(ORIENTATIONS)('drift properties, %s', (orientation) => {
  const between = seededRandom(1);
  const cases = Array.from({ length: 40 }, () => ({
    windMph: between(0.5, 60),
    heightFt: between(1, 110),
    elevationM: between(0, 2500),
    humidityPct: between(0, 100),
  }));

  it('strictly increases with wind', () => {
    for (const c of cases) {
      const rho = airDensity(c.elevationM, c.humidityPct);
      expect(driftIn(orientation, c.windMph + 0.05, c.heightFt, rho)).toBeGreaterThan(
        driftIn(orientation, c.windMph, c.heightFt, rho),
      );
    }
  });
  it('strictly increases with height', () => {
    for (const c of cases) {
      const rho = airDensity(c.elevationM, c.humidityPct);
      expect(driftIn(orientation, c.windMph, c.heightFt + 0.05, rho)).toBeGreaterThan(
        driftIn(orientation, c.windMph, c.heightFt, rho),
      );
    }
  });
  it('falls as elevation rises', () => {
    for (const c of cases) {
      const low = airDensity(c.elevationM, c.humidityPct);
      const high = airDensity(c.elevationM + 50, c.humidityPct);
      expect(driftIn(orientation, c.windMph, c.heightFt, high)).toBeLessThan(
        driftIn(orientation, c.windMph, c.heightFt, low),
      );
    }
  });
  it('is zero in still air', () => {
    expect(driftIn(orientation, 0, 36)).toBe(0);
  });
});
