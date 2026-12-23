import type { Conditions } from './scenario.ts';

export interface Score {
  hits: number;
  tries: number;
  streak: number;
  bestStreak: number;
}

export const NO_SCORE: Score = { hits: 0, tries: 0, streak: 0, bestStreak: 0 };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'balcony-drop:scores:v1';

export function addTry(score: Score, hit: boolean): Score {
  const streak = hit ? score.streak + 1 : 0;
  return {
    hits: score.hits + (hit ? 1 : 0),
    tries: score.tries + 1,
    streak,
    bestStreak: Math.max(score.bestStreak, streak),
  };
}

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

function isScore(value: unknown): value is Score {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return isCount(v.hits) && isCount(v.tries) && isCount(v.streak) && isCount(v.bestStreak);
}

const scenarioKey = (c: Conditions): string =>
  [c.target, c.orientation, c.gapIn, c.humidityPct, c.elevationFt].join('|');

export interface ScoreBook {
  get: (c: Conditions) => Score;
  record: (c: Conditions, hit: boolean) => Score;
  isEmpty: () => boolean;
}

/** Scores per scenario. Still works, without saving, if storage is blocked, full or corrupt. */
export function openScoreBook(getStore: () => Store): ScoreBook {
  const scores = new Map<string, Score>();
  let store: Store | null = null;
  try {
    store = getStore();
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? '{}');
    if (typeof saved === 'object' && saved !== null) {
      for (const [key, value] of Object.entries(saved)) if (isScore(value)) scores.set(key, value);
    }
  } catch {
    // Keep whatever was read and carry on in memory.
  }
  const get = (c: Conditions) => scores.get(scenarioKey(c)) ?? NO_SCORE;
  return {
    get,
    record(c, hit) {
      const score = addTry(get(c), hit);
      scores.set(scenarioKey(c), score);
      try {
        store?.setItem(KEY, JSON.stringify(Object.fromEntries(scores)));
      } catch {
        // Not saved, but still counted for this visit.
      }
      return score;
    },
    isEmpty: () => scores.size === 0,
  };
}
