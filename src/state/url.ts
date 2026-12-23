import { ORIENTATIONS } from '../physics/index.ts';
import { aimFor, windowForFloor } from './model.ts';
import {
  DEFAULT_CONDITIONS,
  normalizeConditions,
  normalizeScenario,
  targetFloor,
  TARGETS,
  type Conditions,
  type Scenario,
} from './scenario.ts';

/** Link for a scenario, for example `#/?t=2&o=vertical&g=24&h=50&e=0&w=17.1`. */
export function encodeHash(s: Scenario): string {
  const params = new URLSearchParams({
    t: String(s.target),
    o: s.orientation,
    g: String(s.gapIn),
    h: String(s.humidityPct),
    e: String(s.elevationFt),
    w: String(s.windMph),
  });
  return `#/?${params.toString()}`;
}

const PLAIN_NUMBER = /^-?\d+(\.\d+)?(e-?\d+)?$/i;

function readNumber(params: URLSearchParams, key: string): number | null {
  const text = params.get(key)?.trim() ?? '';
  const value = PLAIN_NUMBER.test(text) ? Number(text) : NaN;
  return Number.isFinite(value) ? value : null;
}

export function defaultWind(c: Conditions): number {
  const window = windowForFloor(c, targetFloor(c.target));
  return window ? aimFor(c, window) : 10;
}

/** Reads a link. Bad or missing values fall back to defaults, and out-of-range ones are clamped. */
export function decodeHash(hash: string): Scenario {
  const queryStart = hash.indexOf('?');
  const params = new URLSearchParams(queryStart < 0 ? '' : hash.slice(queryStart + 1));
  const target = readNumber(params, 't');
  const orientation = params.get('o');
  const conditions = normalizeConditions({
    target: TARGETS.find((t) => t === target) ?? DEFAULT_CONDITIONS.target,
    orientation: ORIENTATIONS.find((o) => o === orientation) ?? DEFAULT_CONDITIONS.orientation,
    gapIn: readNumber(params, 'g') ?? DEFAULT_CONDITIONS.gapIn,
    humidityPct: readNumber(params, 'h') ?? DEFAULT_CONDITIONS.humidityPct,
    elevationFt: readNumber(params, 'e') ?? DEFAULT_CONDITIONS.elevationFt,
  });
  return normalizeScenario({
    ...conditions,
    windMph: readNumber(params, 'w') ?? defaultWind(conditions),
  });
}
