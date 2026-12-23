import type { Scenario } from '../state/scenario.ts';
import { allWindows } from '../state/model.ts';
import { byId } from './dom.ts';

export const ARTICLES = ['math', 'paper', 'about'] as const;
export type Article = (typeof ARTICLES)[number];

interface Content {
  html: string;
  /** Text for each `data-v`. */
  values: Record<string, string>;
  /** Drawings for each `data-figure`. */
  figures: Record<string, string>;
}

const loaders: Readonly<Record<Article, (s: Scenario) => Promise<Content>>> = {
  async math(s) {
    const [{ default: html }, { mathValues }] = await Promise.all([
      import('../math/math.mathpage'),
      import('../math/values.ts'),
      import('katex/dist/katex.min.css'),
    ]);
    return { html, values: mathValues(s, allWindows(s)), figures: {} };
  },
  async paper() {
    const [{ default: html }, { paperFigures, paperValues }] = await Promise.all([
      import('../paper/paper.mathpage'),
      import('../paper/values.ts'),
      import('katex/dist/katex.min.css'),
    ]);
    return { html, values: paperValues(), figures: paperFigures() };
  },
  async about() {
    const [{ default: html }, { comic }] = await Promise.all([
      import('../about/about.mathpage'),
      import('../about/comic.ts'),
    ]);
    return { html, values: {}, figures: { comic: comic() } };
  },
};

/** Loads a long page the first time it is opened, then fills in its numbers and drawings. */
export async function showArticle(
  name: Article,
  s: Scenario,
  isCurrent: () => boolean,
): Promise<void> {
  const { html, values, figures } = await loaders[name](s);
  if (!isCurrent()) return;
  const body = byId(`${name}-body`, HTMLElement);
  // Our own pages, typeset at build time. Nothing from the URL goes in here as HTML.
  if (body.childElementCount === 0) {
    body.innerHTML = html;
    body.querySelector('[data-print]')?.addEventListener('click', () => {
      window.print();
    });
  }
  for (const el of body.querySelectorAll<HTMLElement>('[data-v]')) {
    const value = values[el.dataset.v ?? ''];
    if (value === undefined) throw new Error(`No value for ${String(el.dataset.v)}`);
    el.textContent = value;
  }
  for (const el of body.querySelectorAll<HTMLElement>('[data-figure]')) {
    const figure = figures[el.dataset.figure ?? ''];
    if (figure === undefined) throw new Error(`No figure ${String(el.dataset.figure)}`);
    el.innerHTML = figure;
  }
}
