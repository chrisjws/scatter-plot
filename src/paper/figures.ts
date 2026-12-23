import {
  CLEARANCE,
  dragConstants,
  driftAt,
  M_PER_FT,
  M_PER_IN,
  MPS_PER_MPH,
} from '../physics/index.ts';
import type { FloorWindow } from '../state/model.ts';
import { formatWindow, ordinal } from '../ui/copy.ts';
import { currentUnits, windUnit } from '../ui/units.ts';

const W = 360;
const LEFT = 40;
const RIGHT = 350;
const KMH = MPS_PER_MPH * 3.6;

const text = (x: number, y: number, words: string, anchor = 'start') =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${words}</text>`;
const metric = () => currentUnits() === 'metric';

/** Drift at the two heights that matter for the 2nd floor, against wind. The gap between is the window. */
export function driftFigure(gapIn: number, w: FloorWindow, airDensityKgM3: number): string {
  const top = 14;
  const bottom = 226;
  const maxMph = 28;
  const maxIn = 48;
  const x = (mph: number) => LEFT + ((RIGHT - LEFT) * mph) / maxMph;
  const y = (inches: number) => bottom - ((bottom - top) * inches) / maxIn;
  const drag = dragConstants(airDensityKgM3);
  const curve = (heightFt: number) => {
    const points: string[] = [];
    for (let mph = 0; mph <= maxMph; mph += 0.5) {
      const drift = driftAt(mph * MPS_PER_MPH, heightFt * M_PER_FT, 'sideways', drag) / M_PER_IN;
      if (drift > maxIn) break;
      points.push(`${x(mph).toFixed(1)},${y(drift).toFixed(1)}`);
    }
    return points.join(' ');
  };
  const needIn = gapIn + CLEARANCE.sideways.needM / M_PER_IN;
  const windTicks = metric() ? [0, 10, 20, 30, 40] : [0, 5, 10, 15, 20, 25];
  const driftTicks = metric() ? [0, 25, 50, 75, 100] : [0, 10, 20, 30, 40];
  return `<svg viewBox="0 0 ${W} 262" role="img" aria-label="Line chart of drift against wind at two heights. Winds of ${formatWindow(w)} ${windUnit()} carry the log past the 2nd floor rail while still clearing the 3rd floor.">
<rect class="window" x="${x(w.loMph).toFixed(1)}" y="${top}" width="${(x(w.hiMph) - x(w.loMph)).toFixed(1)}" height="${bottom - top}"/>
<path class="axis" d="M${LEFT} ${top} V${bottom} H${RIGHT}"/>
${windTicks.map((t) => text(x(metric() ? t / KMH : t), bottom + 15, String(t), 'middle')).join('')}
${driftTicks.map((t) => text(LEFT - 6, y(metric() ? t / 2.54 : t) + 4, String(t), 'end')).join('')}
<path class="level" d="M${LEFT} ${y(gapIn).toFixed(1)} H${RIGHT} M${LEFT} ${y(needIn).toFixed(1)} H${RIGHT}"/>
${text(LEFT + 5, y(gapIn) + 13, 'G')}${text(LEFT + 5, y(needIn) - 5, 'G + c')}
<polyline class="rail-line" points="${curve(24)}"/><polyline class="floor-line" points="${curve(15)}"/>
${text(x(14.6), y(36), 'at the 2nd floor rail', 'end')}${text(x(27.6), y(17), 'at the 3rd floor', 'end')}
${text(x((w.loMph + w.hiMph) / 2), top + 200, 'wins', 'middle')}
${text((LEFT + RIGHT) / 2, 258, `Wind, ${windUnit()}`, 'middle')}${text(LEFT + 6, top + 4, `Drift, ${metric() ? 'cm' : 'in'}`)}
</svg>`;
}

/** Winning winds for each floor below the 10th. */
export function floorsFigure(windows: readonly FloorWindow[]): string {
  const maxMph = 50;
  const x = (mph: number) => LEFT + ((RIGHT - LEFT) * mph) / maxMph;
  const rows = [...windows].reverse();
  const row = 24;
  const bottom = 10 + rows.length * row;
  const ticks = metric() ? [0, 20, 40, 60, 80] : [0, 10, 20, 30, 40, 50];
  const bars = rows.map((w, i) => {
    const y = 10 + i * row;
    const width = Math.max(2, x(w.hiMph) - x(w.loMph));
    // Beside the bar, on whichever side has room.
    const label =
      w.hiMph > 35
        ? text(x(w.loMph) - 6, y + 16, formatWindow(w), 'end')
        : text(x(w.loMph) + width + 6, y + 16, formatWindow(w));
    return `${text(LEFT - 6, y + 16, ordinal(w.floor), 'end')}<rect class="bar" x="${x(w.loMph).toFixed(1)}" y="${y + 5}" width="${width.toFixed(1)}" height="14" rx="2"/>${label}`;
  });
  return `<svg viewBox="0 0 ${W} ${bottom + 38}" role="img" aria-label="Winning winds for each floor below the 10th. ${rows.map((w) => `${ordinal(w.floor)}: ${formatWindow(w)}`).join('. ')}. In ${windUnit()}.">
${bars.join('')}<path class="axis" d="M${LEFT} 6 V${bottom} H${RIGHT}"/>
${ticks.map((t) => text(x(metric() ? t / KMH : t), bottom + 15, String(t), 'middle')).join('')}
${text((LEFT + RIGHT) / 2, bottom + 34, `Wind, ${windUnit()}`, 'middle')}</svg>`;
}
