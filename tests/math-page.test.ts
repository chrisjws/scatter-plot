import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { renderMath } from '../build/math-page.ts';
import { comic } from '../src/about/comic.ts';
import { mathValues } from '../src/math/values.ts';
import { allWindows, oddsQueryFor } from '../src/state/model.ts';
import { paperFigures, paperValues } from '../src/paper/values.ts';
import { createOddsRun, ODDS_TRIALS } from '../src/physics/odds.ts';
import { DEFAULT_CONDITIONS, TARGETS } from '../src/state/scenario.ts';
import { formatPercent, marginPoints } from '../src/ui/copy.ts';

const source = readFileSync(new URL('../src/math/math.mathpage', import.meta.url), 'utf8');
const html = renderMath(source);

it('typesets every formula and leaves no TeX behind', () => {
  expect(html.match(/<math/g)?.length).toBeGreaterThan(50);
  expect(html).not.toMatch(/\\[a-zA-Z([\])]/);
  expect(html).not.toContain('katex-error');
  // KaTeX gives \min and \max subscripts a third child, which is invalid MathML.
  expect(html).not.toMatch(/<mo>\u2061<\/mo><\/msub>/);
});

it('has a value for every number placeholder, and no spares', () => {
  const used = new Set([...source.matchAll(/data-v="([^"]+)"/g)].map((m) => m[1]));
  for (const target of TARGETS) {
    for (const gapIn of [3, 24]) {
      const c = { ...DEFAULT_CONDITIONS, target, gapIn };
      const values = mathValues(c, allWindows(c));
      expect(new Set(Object.keys(values))).toEqual(used);
      for (const v of Object.values(values)) expect(v).not.toMatch(/NaN|undefined|Infinity/);
    }
  }
});

it('computes the numbers PHYSICS.md and PROOF.md state', () => {
  const v = mathValues(DEFAULT_CONDITIONS, allWindows(DEFAULT_CONDITIONS));
  expect(v).toMatchObject({
    mass: '127',
    'published-each': '116',
    'k-side': '0.01719',
    'k-end': '0.00304',
    'k-tumble': '0.01530',
    'original-limit': '3.17',
    'rho-sea': '1.200',
    'winds-sea': '23.2 to 44.6 mph',
  });
});

it('formats odds honestly', () => {
  expect(formatPercent(0)).toBe('0%');
  expect(formatPercent(0.003)).toBe('under 1%');
  expect(formatPercent(0.824)).toBe('82%');
  expect(formatPercent(0.998)).toBe('over 99%');
  expect(formatPercent(1)).toBe('100%');
  expect(marginPoints(6000)).toBe(2);
  expect(marginPoints(1000)).toBe(4);
});

const paper = readFileSync(new URL('../src/paper/paper.mathpage', import.meta.url), 'utf8');

it('the paper has a value or drawing for every placeholder, and no spares', () => {
  const names = (attr: string) =>
    new Set([...paper.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))].map((m) => m[1]));
  const values = paperValues();
  expect(new Set(Object.keys(values))).toEqual(names('data-v'));
  expect(new Set(Object.keys(paperFigures()))).toEqual(names('data-figure'));
  for (const v of [...Object.values(values), ...Object.values(paperFigures()), comic()]) {
    expect(v).not.toMatch(/NaN|undefined|Infinity/);
  }
  expect(renderMath(paper)).not.toMatch(/\\[a-zA-Z([\])]|katex-error/);
  expect(values).toMatchObject({ 's-base': '15.3 to 19.0', 'gap-limit': '3.17', 'gap-found': '4' });
});

it('the odds printed in the paper are the odds page results', () => {
  const cells = [...paper.matchAll(/data-odds="(\d) (\d) (\w+)">([^<]+)</g)];
  expect(cells).toHaveLength(12);
  for (const target of [1, 2, 3] as const) {
    const query = oddsQueryFor({ ...DEFAULT_CONDITIONS, target });
    if (!query) throw new Error('unreachable');
    const run = createOddsRun(query);
    run.advance(ODDS_TRIALS);
    for (const [, floor, decay, strategy, printed] of cells) {
      if (floor !== String(target)) continue;
      const hits = run.hits[Number(decay)]?.[strategy as 'random' | 'live' | 'wait'] ?? NaN;
      expect(printed).toBe(formatPercent(hits / ODDS_TRIALS));
    }
  }
}, 30_000);
