import { ORIENTATIONS, type Orientation } from '../physics/index.ts';

/** 3, 2 and 1 aim for that floor from the 4th. 10 aims for the 1st floor from the 10th. */
export const TARGETS = [3, 2, 1, 10] as const;
export type Target = (typeof TARGETS)[number];

export const MODES = ['steady', 'gust'] as const;
export type Mode = (typeof MODES)[number];

/** Everything needed to reproduce a drop, in the units people see. */
export interface Scenario {
  target: Target;
  orientation: Orientation;
  gapIn: number;
  humidityPct: number;
  elevationFt: number;
  mode: Mode;
  /** The slider's wind. Gusts use the middle of the target's window instead. */
  windMph: number;
  /** Picks the gusts. The same seed always gives the same wind. */
  seed: number;
}

export type Conditions = Omit<Scenario, 'mode' | 'windMph' | 'seed'>;
export type SteadyDrop = Conditions & Pick<Scenario, 'windMph'>;

export const MAX_SEED = 999_999;

export const DEFAULT_CONDITIONS: Conditions = {
  target: 3,
  orientation: 'sideways',
  gapIn: 24,
  humidityPct: 50,
  elevationFt: 0,
};

export const LIMITS = {
  gapIn: { min: 3, max: 30 },
  humidityPct: { min: 0, max: 100 },
  elevationFt: { min: 0, max: 10000 },
} as const;

export const maxWindMph = (orientation: Orientation): number =>
  orientation === 'pointing' ? 120 : 50;

export const floorsIn = (target: Target): number => (target === 10 ? 10 : 4);
export const targetFloor = (target: Target): number => (target === 10 ? 1 : target);

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Fine enough to hit the narrowest window, coarse enough to survive a trip through a link. */
export const roundWind = (mph: number): number => Math.round(mph * 1e6) / 1e6;

export function normalizeConditions(c: Conditions): Conditions {
  const whole = (value: number, { min, max }: { min: number; max: number }) =>
    Math.round(clamp(value, min, max));
  return {
    target: TARGETS.includes(c.target) ? c.target : DEFAULT_CONDITIONS.target,
    orientation: ORIENTATIONS.includes(c.orientation)
      ? c.orientation
      : DEFAULT_CONDITIONS.orientation,
    gapIn: whole(c.gapIn, LIMITS.gapIn),
    humidityPct: whole(c.humidityPct, LIMITS.humidityPct),
    elevationFt: whole(c.elevationFt, LIMITS.elevationFt),
  };
}

export function normalizeScenario(
  s: SteadyDrop & Partial<Pick<Scenario, 'mode' | 'seed'>>,
): Scenario {
  return {
    ...normalizeConditions(s),
    mode: s.mode === 'gust' ? 'gust' : 'steady',
    seed: Math.round(clamp(s.seed ?? 1, 0, MAX_SEED)),
    windMph: roundWind(clamp(s.windMph, 0, maxWindMph(s.orientation))),
  };
}
