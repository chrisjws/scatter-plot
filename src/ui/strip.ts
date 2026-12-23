import type { FloorWindow } from '../state/model.ts';
import { floorsIn, maxWindMph, targetFloor, type Conditions } from '../state/scenario.ts';
import { formatWindow, ordinal } from './copy.ts';
import { windUnit } from './units.ts';

/** Share of the strip a segment needs before its floor label fits. */
const LABEL_MIN_SHARE = 0.06;

/** Colors each wind by the floor it lands on. Gray means rail or sidewalk. */
export function renderStrip(
  bar: HTMLElement,
  key: HTMLElement,
  c: Conditions,
  windows: readonly FloorWindow[],
): void {
  const max = maxWindMph(c.orientation);
  bar.replaceChildren();
  for (const w of windows) {
    if (w.loMph >= max) continue;
    const share = (Math.min(w.hiMph, max) - w.loMph) / max;
    const segment = document.createElement('span');
    segment.className = 'segment';
    segment.dataset.floor = String(w.floor);
    segment.style.left = `${(w.loMph / max) * 100}%`;
    segment.style.width = `${share * 100}%`;
    if (share >= LABEL_MIN_SHARE) {
      const label = document.createElement('span');
      label.textContent = ordinal(w.floor);
      segment.append(label);
    }
    bar.append(segment);
  }

  key.replaceChildren();
  key.setAttribute('aria-label', `Winds that land on each floor, in ${windUnit()}`);
  const addKey = (text: string, floor?: number) => {
    const item = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    if (floor !== undefined) swatch.dataset.floor = String(floor);
    item.append(swatch, text);
    if (floor === targetFloor(c.target)) item.className = 'target';
    key.append(item);
  };
  // Ten floors of winds would bury the controls, so list only the target there.
  const floors =
    c.target === 10 ? [1] : Array.from({ length: floorsIn(c.target) - 1 }, (_, i) => i + 1);
  for (const floor of floors) {
    const w = windows.find((x) => x.floor === floor);
    addKey(`${ordinal(floor)}: ${w ? formatWindow(w) : 'none'}`, floor);
  }
  addKey('Rail or sidewalk');
}
