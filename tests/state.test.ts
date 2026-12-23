import { describe, expect, it } from 'vitest';
import { ORIENTATIONS } from '../src/physics/index.ts';
import {
  aimFor,
  allWindows,
  dropInSteadyWind,
  smallestWorkingGap,
  targetWindow,
  windowForFloor,
} from '../src/state/model.ts';
import {
  DEFAULT_CONDITIONS,
  floorsIn,
  MAX_SEED,
  maxWindMph,
  MODES,
  normalizeScenario,
  targetFloor,
  TARGETS,
  type Conditions,
  type Scenario,
} from '../src/state/scenario.ts';
import { currentUnits, formatElevation, formatGap, savedUnits, setUnits } from '../src/ui/units.ts';
import { decodeHash, encodeHash, ROUTES, routeOf } from '../src/state/url.ts';
import {
  averageWindNote,
  describeOutcome,
  formatWind,
  formatWindow,
  noWindMessage,
} from '../src/ui/copy.ts';
import { seededRandom } from './helpers.ts';

const DEFAULT_SCENARIO: Scenario = {
  ...DEFAULT_CONDITIONS,
  mode: 'steady',
  windMph: 33.9,
  seed: 1,
};

function randomScenario(between: (min: number, max: number) => number): Scenario {
  const pick = <T>(list: readonly T[]): T => {
    const item = list[Math.floor(between(0, list.length))];
    if (item === undefined) throw new Error('empty list');
    return item;
  };
  const orientation = pick(ORIENTATIONS);
  return normalizeScenario({
    target: pick(TARGETS),
    orientation,
    gapIn: between(3, 30),
    humidityPct: between(0, 100),
    elevationFt: between(0, 10000),
    windMph: between(0, maxWindMph(orientation)),
    mode: pick(MODES),
    seed: between(0, MAX_SEED),
  });
}

describe('links', () => {
  it('round trip 500 random scenarios exactly', () => {
    const between = seededRandom(2);
    for (let i = 0; i < 500; i++) {
      const s = randomScenario(between);
      expect(decodeHash(encodeHash(s))).toEqual(s);
    }
  });
  it('carry the scenario on every page', () => {
    const s = randomScenario(seededRandom(4));
    for (const route of ROUTES) {
      const hash = encodeHash(s, route);
      expect(routeOf(hash)).toBe(route);
      expect(decodeHash(hash)).toEqual(s);
    }
    for (const hash of ['', '#/', '#/?t=2', '#/nope', '#/constructor', '#/oddsy?t=2']) {
      expect(routeOf(hash)).toBe('play');
    }
    expect(routeOf('#/math')).toBe('math');
    expect(routeOf('#/odds/')).toBe('odds');
  });
  it('keeps very light winds', () => {
    const s = normalizeScenario({ ...DEFAULT_CONDITIONS, windMph: 0.0000012 });
    expect(decodeHash(encodeHash(s))).toEqual(s);
  });
  it('reads the example in SPEC.md, including gust mode and seed', () => {
    expect(decodeHash('#/?t=2&mode=gust&o=vertical&g=24&h=50&e=0&w=17.1&seed=8231')).toEqual({
      target: 2,
      orientation: 'vertical',
      gapIn: 24,
      humidityPct: 50,
      elevationFt: 0,
      mode: 'gust',
      windMph: 17.1,
      seed: 8231,
    });
  });
  it.each(['', '#', '#/', '#/?', '#/nowhere'])('uses defaults for %j', (hash) => {
    expect(decodeHash(hash)).toEqual(DEFAULT_SCENARIO);
  });
  it('clamps out-of-range values', () => {
    expect(decodeHash('#/?g=1e9&h=-5&e=99999&w=400')).toMatchObject({
      gapIn: 30,
      humidityPct: 0,
      elevationFt: 10000,
      windMph: 50,
    });
    expect(decodeHash('#/?seed=1e12').seed).toBe(MAX_SEED);
    expect(decodeHash('#/?seed=-4').seed).toBe(0);
    expect(decodeHash('#/', 42).seed).toBe(42);
    expect(decodeHash('#/?o=pointing&w=400').windMph).toBe(120);
    expect(decodeHash('#/?g=-1&w=-3')).toMatchObject({ gapIn: 3, windMph: 0 });
  });
  it('falls back to defaults on malformed and hostile values', () => {
    const hostile = [
      '#/?t=<img src=x onerror=alert(1)>&o=<script>&g=NaN&h=Infinity&e=0x10&w=1e999&mode=chaos&seed=x',
      '#/?t=4&o=__proto__&g=&h=&e=%20&w=12abc',
      '#/?t=2.5&o=constructor&g=%E0%A4%A&h=[]&e={}&w=null',
      `#/?g=${'x'.repeat(10000)}`,
    ];
    for (const hash of hostile) {
      expect(decodeHash(hash)).toEqual(DEFAULT_SCENARIO);
    }
  });
});

describe('aiming', () => {
  it('lands on the target across every orientation and extreme condition', () => {
    let checked = 0;
    for (const target of TARGETS)
      for (const orientation of ORIENTATIONS)
        for (const gapIn of [3, 12, 24, 30])
          for (const elevationFt of [0, 10000]) {
            const c: Conditions = { target, orientation, gapIn, elevationFt, humidityPct: 100 };
            const w = windowForFloor(c, targetFloor(target));
            if (!w) continue;
            const windMph = aimFor(c, w);
            expect(windMph).toBeLessThanOrEqual(maxWindMph(orientation));
            const { outcome } = dropInSteadyWind(normalizeScenario({ ...c, windMph }));
            expect(describeOutcome(c, outcome).result).toMatch(/^Hit!/);
            checked++;
          }
    expect(checked).toBeGreaterThan(40);
  });
});

describe('strip and drop agree', () => {
  it('for 300 random scenarios', () => {
    const between = seededRandom(3);
    for (let i = 0; i < 300; i++) {
      const s = randomScenario(between);
      const colored = allWindows(s).find((w) => s.windMph >= w.loMph && s.windMph <= w.hiMph);
      const { outcome } = dropInSteadyWind(s);
      const landed = outcome.kind === 'land' ? floorsIn(s.target) - outcome.floorsDown : undefined;
      expect(landed).toBe(colored?.floor);
    }
    // Takes a couple of seconds, but can pass the 5 s default on a busy machine.
  }, 30_000);
  it('never overlaps two floors', () => {
    for (const orientation of ORIENTATIONS) {
      const windows = allWindows({ ...DEFAULT_CONDITIONS, target: 10, orientation, gapIn: 30 });
      windows.slice(1).forEach((w, i) => {
        expect(w.loMph).toBeGreaterThan(windows[i]?.hiMph ?? NaN);
      });
    }
  });
});

describe('smallestWorkingGap', () => {
  it('matches trying every gap', () => {
    for (const target of [2, 1] as const)
      for (const orientation of ORIENTATIONS) {
        const c = { ...DEFAULT_CONDITIONS, target, orientation };
        const works = (gapIn: number) => targetWindow(c, allWindows({ ...c, gapIn })) !== null;
        const gaps = Array.from({ length: 28 }, (_, i) => i + 3);
        const first = gaps.find(works) ?? null;
        expect(smallestWorkingGap(c)).toBe(first);
        if (first !== null) expect(gaps.filter((g) => g >= first).every(works)).toBe(true);
      }
  });
  it('is null when no gap on the slider works', () => {
    expect(
      smallestWorkingGap({ ...DEFAULT_CONDITIONS, target: 10, orientation: 'pointing' }),
    ).toBeNull();
  });
});

describe('copy', () => {
  const c = DEFAULT_CONDITIONS;
  it('matches SPEC.md', () => {
    const two: Conditions = { ...c, target: 2 };
    const ten: Conditions = { ...c, target: 10 };
    expect(describeOutcome(two, { kind: 'land', floorsDown: 2 })).toEqual({
      result: 'Hit! 2nd floor.',
      hit: true,
      speech: { floor: 2, text: 'HEY!' },
    });
    expect(describeOutcome(two, { kind: 'land', floorsDown: 1 })).toEqual({
      result: 'Wrong neighbor: 3rd floor.',
      hit: false,
      speech: { floor: 3, text: 'HEY!' },
    });
    expect(describeOutcome(c, { kind: 'rail', floorsDown: 2 })).toEqual({
      result: 'Hit the 2nd floor rail.',
      hit: false,
      speech: { floor: 2, text: '...what was that?' },
    });
    expect(describeOutcome(c, { kind: 'rail', floorsDown: 0 })).toEqual({
      result: 'Own goal: your own rail.',
      hit: false,
      speech: null,
    });
    expect(describeOutcome(c, { kind: 'ground' })).toEqual({
      result: 'Sidewalk.',
      hit: false,
      speech: null,
    });
    expect(describeOutcome(ten, { kind: 'land', floorsDown: 9 })).toEqual({
      result: 'Hit! 1st floor.',
      hit: true,
      speech: { floor: 1, text: 'Destiny.' },
    });
    expect(noWindMessage(two)).toBe(
      'No steady wind can reach the 2nd floor with this log and gap.',
    );
  });
  it('does not overstate precision', () => {
    expect(formatWind(17.1)).toBe('17.1 mph');
    expect(formatWind(3.110787)).toBe('about 3.1 mph');
    expect(formatWindow({ floor: 1, loMph: 3.11, hiMph: 3.112 })).toBe('about 3.1');
    expect(formatWindow({ floor: 3, loMph: 23.193, hiMph: 44.62 })).toBe('23.2 to 44.6');
  });
  it('shows metric without changing the scenario', () => {
    setUnits('metric');
    try {
      expect(formatWind(17.1)).toBe('27.5 km/h');
      expect(formatWind(3.110787)).toBe('about 5.0 km/h');
      expect(averageWindNote(17.1)).toBe('Wind averaged 27.5 km/h on the way down.');
      expect(formatGap(24)).toBe('61 cm');
      expect(formatElevation(5280)).toBe('1,609 m');
      // A slider step reads as inside the printed range exactly when it is inside the real one.
      const w = { floor: 2, loMph: 15.27, hiMph: 19.04 };
      const [lo = NaN, hi = NaN] = formatWindow(w).split(' to ').map(Number);
      for (let i = 0; i <= 500; i++) {
        const shown = Number.parseFloat(formatWind(i / 10));
        expect(shown >= lo && shown <= hi).toBe(i / 10 >= w.loMph && i / 10 <= w.hiMph);
      }
      expect(
        encodeHash({ ...DEFAULT_CONDITIONS, mode: 'steady', windMph: 17.1, seed: 1 }),
      ).toContain('g=24&h=50&e=0&w=17.1');
    } finally {
      setUnits('us');
    }
    expect(formatGap(24)).toBe('24 in');
    expect(formatElevation(5280)).toBe('5,280 ft');
  });
  it('remembers units, and survives blocked or odd storage', () => {
    const saved = new Map<string, string>();
    const store = {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
    };
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(savedUnits(() => store)).toBe('us');
    setUnits('metric', () => store);
    expect(savedUnits(() => store)).toBe('metric');
    for (const k of saved.keys()) saved.set(k, 'furlongs');
    expect(savedUnits(() => store)).toBe('us');
    expect(savedUnits(blocked)).toBe('us');
    setUnits('us', blocked);
    expect(currentUnits()).toBe('us');
  });
});
