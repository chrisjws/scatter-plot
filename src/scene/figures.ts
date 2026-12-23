import { HEAD } from './geometry.ts';
import { svgEl } from './svg.ts';

const ARMS_UP = 'M-14 -48 L0 -37 L13 -44';
const IMPACT = 'M10 -57 L15 -61 M12 -51 L19 -52 M5 -61 L7 -67';

/** What each neighbor was doing before this. Drawn with feet at 0, 0 and about 57 units tall. */
const POSES = [
  { arms: 'M-10 -27 L0 -37 L11 -28', prop: '' },
  { arms: 'M-9 -26 L0 -37 L9 -30 L14 -35', prop: 'M12 -42 V-35 H18 V-42 Z M18 -41 H21 V-37 H18' },
  { arms: 'M0 -37 L8 -28 L15 -34 M0 -37 L10 -31', prop: 'M12 -44 L20 -46 V-31 L12 -29 Z' },
] as const;

export type Mood = 'calm' | 'startled' | 'hit';

export interface Neighbor {
  setMood: (mood: Mood) => void;
}

export function drawNeighbor(
  parent: Element,
  floor: number,
  x: number,
  y: number,
  scale: number,
): Neighbor {
  const pose = POSES[floor % POSES.length] ?? POSES[0];
  const place = `translate(${x} ${y}) scale(${scale})`;
  const g = svgEl(parent, 'g', { transform: place });
  svgEl(g, 'circle', { cx: 0, cy: -HEAD.up, r: HEAD.r });
  svgEl(g, 'path', { d: 'M0 -43 L1 -20 L-7 -1 M1 -20 L7 -1' });
  const arms = svgEl(g, 'path', { d: pose.arms });
  const prop = svgEl(g, 'path', { d: pose.prop });
  const impact = svgEl(g, 'path');
  return {
    setMood(mood) {
      arms.setAttribute('d', mood === 'calm' ? pose.arms : ARMS_UP);
      prop.setAttribute('d', mood === 'calm' ? pose.prop : '');
      impact.setAttribute('d', mood === 'hit' ? IMPACT : '');
      g.setAttribute('transform', mood === 'hit' ? `${place} rotate(-10)` : place);
    },
  };
}

/** The dropper, crouched at the end of the plank. The log leaves from 0, 0. */
export function drawDropper(parent: Element): SVGGElement {
  const g = svgEl(parent, 'g');
  svgEl(g, 'circle', { cx: -12, cy: -40, r: 8 });
  svgEl(g, 'path', { d: 'M-11 -32 L0 -10 L-23 -16 L-14 -4 M-9 -27 L-27 -22' });
  return g;
}
