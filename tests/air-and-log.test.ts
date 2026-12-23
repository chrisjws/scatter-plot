import { describe, expect, it } from 'vitest';
import { airDensity } from '../src/physics/air.ts';
import { LOG } from '../src/physics/constants.ts';
import { dragConstants } from '../src/physics/log.ts';

describe('airDensity', () => {
  it('is exactly 1.2 at the default conditions', () => {
    expect(airDensity(0, 50)).toBe(1.2);
  });
  it('falls with elevation and with humidity', () => {
    expect(airDensity(1000, 50)).toBeLessThan(airDensity(0, 50));
    expect(airDensity(0, 100)).toBeLessThan(airDensity(0, 0));
  });
});

describe('log', () => {
  it('has the documented mass', () => {
    expect(LOG.massKg).toBeCloseTo(0.1267, 4);
  });
  it('has the documented drag constants at 1.2 kg/m3', () => {
    const k = dragConstants(1.2);
    expect(k.sidePerM).toBeCloseTo(0.01719, 5);
    expect(k.endPerM).toBeCloseTo(0.00304, 5);
    expect(k.tumblingPerM).toBeCloseTo(0.0153, 5);
  });
});
