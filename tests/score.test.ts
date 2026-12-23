import { describe, expect, it } from 'vitest';
import { DEFAULT_CONDITIONS } from '../src/state/scenario.ts';
import { NO_SCORE, openScoreBook } from '../src/state/score.ts';

const c = DEFAULT_CONDITIONS;

function memoryStore(initial: string | null = null) {
  let saved = initial;
  return {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value;
    },
  };
}

describe('scores', () => {
  it('count hits, tries and the best streak, and survive a reload', () => {
    const store = memoryStore();
    const book = openScoreBook(() => store);
    expect(book.isEmpty()).toBe(true);
    for (const hit of [true, true, false, true]) book.record(c, hit);
    const expected = { hits: 3, tries: 4, streak: 1, bestStreak: 2 };
    expect(book.get(c)).toEqual(expected);
    expect(openScoreBook(() => store).get(c)).toEqual(expected);
  });
  it('are separate for each scenario', () => {
    const book = openScoreBook(() => memoryStore());
    book.record(c, true);
    expect(book.get({ ...c, target: 2 })).toEqual(NO_SCORE);
    expect(book.get({ ...c, gapIn: 25 })).toEqual(NO_SCORE);
  });
  it.each(['not json', 'null', '[]', '7', '{"3|sideways|24|50|0":{"hits":"<b>","tries":-1}}'])(
    'ignore corrupt storage: %s',
    (saved) => {
      const book = openScoreBook(() => memoryStore(saved));
      expect(book.get(c)).toEqual(NO_SCORE);
      expect(book.record(c, true).hits).toBe(1);
    },
  );
  it('still count when storage is blocked or full', () => {
    const blocked = openScoreBook(() => {
      throw new Error('SecurityError');
    });
    expect(blocked.record(c, true).tries).toBe(1);
    const full = openScoreBook(() => ({
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    }));
    full.record(c, true);
    expect(full.get(c).tries).toBe(1);
  });
});
