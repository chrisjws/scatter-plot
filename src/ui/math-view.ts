import { allWindows } from '../state/model.ts';
import type { Scenario } from '../state/scenario.ts';
import { byId } from './dom.ts';

/** Loads the math page the first time it is opened, then fills in its numbers. */
export async function showMath(s: Scenario, isCurrent: () => boolean): Promise<void> {
  const [{ default: html }, { mathValues }] = await Promise.all([
    import('../math/math.mathpage'),
    import('../math/values.ts'),
    import('katex/dist/katex.min.css'),
  ]);
  if (!isCurrent()) return;
  const body = byId('math-body', HTMLElement);
  // Our own page, typeset at build time. Nothing from the URL goes in here as HTML.
  if (body.childElementCount === 0) body.innerHTML = html;
  const values = mathValues(s, allWindows(s));
  for (const el of body.querySelectorAll<HTMLElement>('[data-v]')) {
    const value = values[el.dataset.v ?? ''];
    if (value === undefined) throw new Error(`No value for ${String(el.dataset.v)}`);
    el.textContent = value;
  }
}
