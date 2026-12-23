export type Point = readonly [x: number, y: number];

/** Nudges a point by an amount that depends only on where it is, so joined lines stay joined. */
function nudge([x, y]: Point): Point {
  return [
    x + 1.1 * Math.sin(0.11 * y + 0.037 * x + 1.3) + 0.5 * Math.sin(0.19 * x + 0.27 * y),
    y + 1.1 * Math.sin(0.09 * x + 0.041 * y + 0.4) + 0.5 * Math.sin(0.23 * x - 0.17 * y),
  ];
}

/** A straight-line path redrawn by an unsteady hand. Baked in, so no SVG filter is needed. */
export function wobblyPath(points: readonly Point[]): string {
  const out: Point[] = [];
  points.forEach((p, i) => {
    const from = points[i - 1];
    if (from) {
      const pieces = Math.max(1, Math.round(Math.hypot(p[0] - from[0], p[1] - from[1]) / 10));
      for (let k = 1; k < pieces; k++) {
        const t = k / pieces;
        out.push(nudge([from[0] + (p[0] - from[0]) * t, from[1] + (p[1] - from[1]) * t]));
      }
    }
    out.push(nudge(p));
  });
  return `M${out.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}`;
}
