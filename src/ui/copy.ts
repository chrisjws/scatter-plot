import type { Orientation, Outcome } from '../physics/index.ts';
import type { FloorWindow } from '../state/model.ts';
import { floorsIn, targetFloor, type Conditions } from '../state/scenario.ts';
import { windNumber, windUnit } from './units.ts';

export function ordinal(n: number): string {
  return `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`;
}

export interface Verdict {
  result: string;
  /** Landed on the target. */
  hit: boolean;
  /** The one neighbor who reacts, if any. */
  speech: { floor: number; text: string } | null;
}

export function describeOutcome(c: Conditions, outcome: Outcome): Verdict {
  if (outcome.kind === 'ground') return { result: 'Sidewalk.', hit: false, speech: null };
  const floor = floorsIn(c.target) - outcome.floorsDown;
  if (outcome.kind === 'rail') {
    return outcome.floorsDown === 0
      ? { result: 'Own goal: your own rail.', hit: false, speech: null }
      : {
          result: `Hit the ${ordinal(floor)} floor rail.`,
          hit: false,
          speech: { floor, text: '...what was that?' },
        };
  }
  const hit = floor === targetFloor(c.target);
  return {
    result: `${hit ? 'Hit!' : 'Wrong neighbor:'} ${ordinal(floor)} floor.`,
    hit,
    speech: { floor, text: hit && c.target === 10 ? 'Destiny.' : 'HEY!' },
  };
}

export const noWindMessage = (c: Conditions): string =>
  `No steady wind can reach the ${ordinal(targetFloor(c.target))} floor with this log and gap.`;

export const GUST_HINT = 'Drop when the blue line is in the green band at the orange marker.';

export const averageWindNote = (mph: number): string =>
  `Wind averaged ${windNumber(mph)} ${windUnit()} on the way down.`;

export function travelLabel(travelS: number): string {
  const text = `Gusts take ${Math.round(travelS)} s to get here`;
  return travelS > 30 ? `${text}. Get comfortable.` : text;
}

/** Shows winds to 0.1 mph, and says "about" when the real value is finer than that. */
export function formatWind(mph: number): string {
  const text = `${windNumber(mph)} ${windUnit()}`;
  return Number(mph.toFixed(1)) === mph ? text : `about ${text}`;
}

/**
 * Window ends, without the unit. Rounded inward to the slider's 0.1 mph steps before converting, so
 * every wind in the printed range really works.
 */
export function formatWindow(w: FloorWindow): string {
  const lo = Math.ceil(w.loMph * 10) / 10;
  const hi = Math.floor(w.hiMph * 10) / 10;
  return lo < hi
    ? `${windNumber(lo)} to ${windNumber(hi)}`
    : `about ${windNumber((w.loMph + w.hiMph) / 2)}`;
}

const LOG_NAMES: Readonly<Record<Orientation, string>> = {
  sideways: 'sideways log',
  vertical: 'vertical log',
  tumbling: 'tumbling log',
  pointing: 'log pointing at the building',
};
export const describeLog = (orientation: Orientation): string => LOG_NAMES[orientation];

/** Whole percents, without pretending a rare event never happens. */
export function formatPercent(share: number): string {
  if (share > 0 && share < 0.01) return 'under 1%';
  if (share < 1 && share > 0.99) return 'over 99%';
  return `${Math.round(share * 100)}%`;
}

/** 95% margin of error in whole points, rounded up, at the worst case of 50%. */
export const marginPoints = (trials: number): number => Math.ceil(98 / Math.sqrt(trials));
