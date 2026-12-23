import { M_PER_FT, M_PER_IN, MPS_PER_MPH } from '../physics/index.ts';

/** What the numbers are shown in. Scenarios and links always use mph, inches and feet. */
export const UNITS = ['us', 'metric'] as const;
export type Units = (typeof UNITS)[number];

const KEY = 'balcony-drop:units:v1';
const KMH_PER_MPH = MPS_PER_MPH * 3.6;

let units: Units = 'us';
export const currentUnits = (): Units => units;

/** Switches units, and remembers the choice if the browser allows it. */
export function setUnits(next: Units, getStore?: () => Pick<Storage, 'setItem'>): void {
  units = next;
  try {
    getStore?.().setItem(KEY, next);
  } catch {
    // Not saved, but still used for this visit.
  }
}

export function savedUnits(getStore: () => Pick<Storage, 'getItem'>): Units {
  try {
    const saved = getStore().getItem(KEY);
    return UNITS.find((u) => u === saved) ?? 'us';
  } catch {
    return 'us';
  }
}

const isMetric = (): boolean => units === 'metric';
const whole = (n: number): string => Math.round(n).toLocaleString('en-US');

export const windUnit = (): string => (isMetric() ? 'km/h' : 'mph');
/** A wind to one decimal place, without its unit. */
export const windNumber = (mph: number): string =>
  (isMetric() ? mph * KMH_PER_MPH : mph).toFixed(1);

const gapNumber = (gapIn: number): string => whole(isMetric() ? gapIn * M_PER_IN * 100 : gapIn);
export const formatGap = (gapIn: number): string =>
  `${gapNumber(gapIn)} ${isMetric() ? 'cm' : 'in'}`;
export const spokenGap = (gapIn: number): string =>
  `${gapNumber(gapIn)} ${isMetric() ? 'centimeters' : 'inches'}`;

const elevationNumber = (ft: number): string => whole(isMetric() ? ft * M_PER_FT : ft);
export const formatElevation = (ft: number): string =>
  `${elevationNumber(ft)} ${isMetric() ? 'm' : 'ft'}`;
export const spokenElevation = (ft: number): string =>
  `${elevationNumber(ft)} ${isMetric() ? 'meters' : 'feet'}`;
