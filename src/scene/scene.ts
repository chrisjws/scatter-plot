import { floorsIn, type SteadyDrop, type Target } from '../state/scenario.ts';
import { ordinal } from '../ui/copy.ts';
import type { DrawnFall, Frame } from './drawn-fall.ts';
import { drawDropper, drawNeighbor, type Neighbor } from './figures.ts';
import {
  EDGE_X,
  groundDepthFt,
  LOG_SHAPES,
  logX,
  NEIGHBOR_X,
  slabDepthFt,
  WALL_X,
  yAt,
  yPerFt,
} from './geometry.ts';
import { svgEl } from './svg.ts';
import { wobblyPath, type Point } from './wobble.ts';

const SLOW_MOTION = 2.5;
const TUMBLE_DEG_PER_S = 500;

export interface PlayOptions {
  /** Show the finished trail at once. */
  instant: boolean;
  /** Read on every frame, so the toggle works mid-drop. */
  isRealSpeed: () => boolean;
  /** Runs once, at the moment the neighbor reacts. */
  onReact: () => void;
  onDone: () => void;
}

export interface Scene {
  /** Draws a scenario with the log ready to drop. Stops any drop in progress. */
  render: (s: SteadyDrop) => void;
  play: (fall: DrawnFall, options: PlayOptions) => void;
  /** `hit` knocks the neighbor's head back. */
  say: (floor: number, text: string, hit: boolean) => void;
}

export function createScene(svg: SVGSVGElement): Scene {
  const wind = svgEl(svg, 'g', { class: 'ink wind' });
  const building = svgEl(svg, 'g', { class: 'ink' });
  const labels = svgEl(svg, 'g');
  const plank = svgEl(svg, 'path', { class: 'ink plank' });
  const dropper = drawDropper(svgEl(svg, 'g', { class: 'ink' }));
  const trail = svgEl(svg, 'polyline', { class: 'trail' });
  const log = svgEl(svg, 'ellipse', { class: 'log', 'data-testid': 'log' });
  const speech = svgEl(svg, 'text', {
    class: 'speech',
    'text-anchor': 'middle',
    'data-testid': 'speech',
  });

  let neighbors = new Map<number, Neighbor>();
  let drawnTarget: Target | null = null;
  let scenario: SteadyDrop | null = null;
  let frame = 0;

  function drawBuilding(target: Target): void {
    building.replaceChildren();
    labels.replaceChildren();
    neighbors = new Map();
    const floors = floorsIn(target);
    const line = (...points: Point[]) => svgEl(building, 'path', { d: wobblyPath(points) });
    const railHeight = 3 * yPerFt(target);
    const groundY = yAt(target, groundDepthFt(target));

    line([WALL_X, 8], [WALL_X, groundY]);
    line([8, groundY], [372, groundY]);
    for (let floor = floors; floor > 0; floor--) {
      const y = yAt(target, slabDepthFt(target, floor));
      line([WALL_X, y], [EDGE_X, y], [EDGE_X, y + 4], [WALL_X, y + 4]);
      line([EDGE_X - 9, y], [EDGE_X - 9, y - railHeight], [EDGE_X, y - railHeight], [EDGE_X, y]);
      svgEl(labels, 'text', { x: WALL_X + 6, y: y - 6 }, ordinal(floor));
      if (floor < floors) {
        neighbors.set(floor, drawNeighbor(building, floor, NEIGHBOR_X, y, yPerFt(target) / 10));
      }
    }
    svgEl(labels, 'text', { x: 372, y: groundY + 17, 'text-anchor': 'end' }, 'Sidewalk');
    const caption = { x: 190, 'text-anchor': 'middle' };
    if (target === 10) {
      const text = "At this point it's not aim. It's destiny.";
      svgEl(labels, 'text', { ...caption, y: groundY + 17, class: 'caption' }, text);
      labels.querySelector('text[text-anchor="end"]')?.remove();
    }
    const note = 'Not to scale. Sideways distances are stretched.';
    svgEl(labels, 'text', { ...caption, y: 535, class: 'note' }, note);
  }

  function drawWind(s: SteadyDrop): void {
    wind.replaceChildren();
    if (s.windMph === 0) return;
    const length = Math.min(75, 14 + 1.4 * s.windMph);
    const y = yAt(s.target, groundDepthFt(s.target)) - 62;
    [0, 12, 24].forEach((dy, i) => {
      const right = 368 - 7 * (i % 2);
      const tip = right - length;
      svgEl(wind, 'path', {
        d: wobblyPath([
          [right, y + dy],
          [tip, y + dy],
        ]),
      });
      svgEl(wind, 'path', { d: `M${tip + 6} ${y + dy - 4} L${tip} ${y + dy} l6 4` });
    });
    svgEl(wind, 'text', { x: 368, y: y - 9, 'text-anchor': 'end' }, 'Wind');
  }

  function placeLog(s: SteadyDrop, f: Frame, atRest: boolean): void {
    const { rx, ry } = LOG_SHAPES[s.orientation];
    const angle = s.orientation === 'tumbling' && !atRest ? (f.tS * TUMBLE_DEG_PER_S) % 360 : 0;
    log.setAttribute('transform', `translate(${f.x} ${f.y}) rotate(${angle})`);
    log.setAttribute('rx', String(rx));
    log.setAttribute('ry', String(ry));
  }

  function silence(): void {
    speech.textContent = '';
    for (const n of neighbors.values()) n.setMood('calm');
  }

  function render(s: SteadyDrop): void {
    cancelAnimationFrame(frame);
    scenario = s;
    if (drawnTarget !== s.target) {
      drawBuilding(s.target);
      drawnTarget = s.target;
    }
    silence();
    drawWind(s);
    const x = logX(s, 0);
    const y = yAt(s.target, 0);
    placeLog(s, { tS: 0, x, y }, false);
    dropper.setAttribute('transform', `translate(${x} ${y})`);
    plank.setAttribute(
      'd',
      wobblyPath([
        [EDGE_X - 45, y - 2],
        [x - 8, y - 2],
      ]),
    );
    trail.setAttribute('points', '');
  }

  function play({ frames, reactAtS }: DrawnFall, options: PlayOptions): void {
    const s = scenario;
    const end = frames.at(-1);
    if (!s || !end) return;
    cancelAnimationFrame(frame);
    const points = frames.map((f) => `${f.x.toFixed(1)},${f.y.toFixed(1)}`);

    let reacted = false;
    const react = () => {
      if (!reacted) options.onReact();
      reacted = true;
    };
    const finish = () => {
      trail.setAttribute('points', points.join(' '));
      placeLog(s, end, true);
      react();
      options.onDone();
    };
    if (options.instant) {
      finish();
      return;
    }

    let tS = 0;
    let index = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const realDt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      tS += options.isRealSpeed() ? realDt : realDt / SLOW_MOTION;
      if (tS >= end.tS) {
        finish();
        return;
      }
      if (tS >= reactAtS) react();
      while ((frames[index + 1]?.tS ?? Infinity) <= tS) index++;
      const from = frames[index] ?? end;
      const to = frames[index + 1] ?? end;
      const part = to.tS > from.tS ? (tS - from.tS) / (to.tS - from.tS) : 0;
      const mix = (a: number, b: number) => a + (b - a) * part;
      placeLog(s, { tS, x: mix(from.x, to.x), y: mix(from.y, to.y) }, false);
      trail.setAttribute('points', points.slice(0, index + 1).join(' '));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  function say(floor: number, text: string, hit: boolean): void {
    silence();
    if (!scenario) return;
    const y = yAt(scenario.target, slabDepthFt(scenario.target, floor));
    const tall = scenario.target !== 10;
    speech.setAttribute('y', String(y - (tall ? 68 : 26)));
    speech.textContent = text;
    // Centered over the neighbor, unless that would run into the back wall.
    const leftmost = WALL_X + 8 + speech.getComputedTextLength() / 2;
    speech.setAttribute('x', String(Math.max(NEIGHBOR_X, leftmost)));
    neighbors.get(floor)?.setMood(hit ? 'hit' : 'startled');
  }

  return { render, play, say };
}
