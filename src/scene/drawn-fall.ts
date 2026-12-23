import { M_PER_FT, M_PER_IN, type Outcome, type PathPoint } from '../physics/index.ts';
import type { Conditions } from '../state/scenario.ts';
import {
  EDGE_X,
  groundDepthFt,
  HEAD,
  LOG_SHAPES,
  logX,
  NEIGHBOR_X,
  yAt,
  yPerFt,
} from './geometry.ts';

export interface Frame {
  tS: number;
  x: number;
  y: number;
}

/** A path from `fall()` in drawing units, plus what happens to the neighbor. */
export interface DrawnFall {
  frames: Frame[];
  /** When the neighbor reacts. */
  reactAtS: number;
  /** Whether the log hits them in the head. */
  bonk: boolean;
}

/** Farthest a log that falls short of the neighbor is drawn past the edge. */
const SHORT_LIMIT = 88;
/** Share of the way to the neighbor a log must get, at head height, to be drawn hitting them. */
const BONK_REACH = 0.6;
const BOUNCE_S = 0.5;
const BOUNCE_FRAMES = 40;

/** Smooth curve that levels off at `limit`, with a slope of 1 at 0. */
const levelOff = (inside: number, limit: number): number => limit * (1 - Math.exp(-inside / limit));

/** A curve with a slope of 1 at 0 (no kink at the rail) that maps `from` exactly onto `to`. */
function easeThrough(from: number, to: number): (inside: number) => number {
  if (from <= to) {
    const bend = (to - from) / from ** 2;
    return (inside) => inside + bend * inside ** 2;
  }
  let low = to;
  let high = to * 1000;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (levelOff(from, mid) < to) low = mid;
    else high = mid;
  }
  return (inside) => levelOff(inside, high);
}

/**
 * Turns a path into something to draw. Outside the balcony it is to scale. Inside, sideways
 * distances are eased so the log meets the neighbor's head or lands on the floor in front of them,
 * and a log that hits a head bounces off. This is only the picture: `fall()` decided the outcome.
 */
export function drawFall(s: Conditions, path: readonly PathPoint[], outcome: Outcome): DrawnFall {
  const { rx, ry } = LOG_SHAPES[s.orientation];
  const toFrame = (p: PathPoint, ease: (inside: number) => number): Frame => {
    const inside = EDGE_X - logX(s, p.xM / M_PER_IN);
    return {
      tS: p.tS,
      x: EDGE_X - (inside > 0 ? ease(inside) : inside),
      y: yAt(s.target, p.yM / M_PER_FT),
    };
  };
  const endS = path.at(-1)?.tS ?? 0;

  if (outcome.kind !== 'land') {
    const restY = yAt(s.target, groundDepthFt(s.target)) - ry;
    const frames = path.map((p) => toFrame(p, (inside) => inside));
    if (outcome.kind === 'ground') for (const f of frames) f.y = Math.min(f.y, restY);
    return { frames, reactAtS: endS, bonk: false };
  }

  const size = yPerFt(s.target) / 10;
  const railY = yAt(s.target, 12 * outcome.floorsDown);
  const floorY = yAt(s.target, 12 * outcome.floorsDown + 3);
  const restY = floorY - ry;
  const headY = floorY - HEAD.up * size;
  const reach = EDGE_X - (NEIGHBOR_X + HEAD.r * size + rx);

  const straight = path.map((p) => toFrame(p, (inside) => inside));
  const hitIndex = straight.findIndex((f) => f.y >= headY);
  const before = straight[hitIndex - 1];
  const after = straight[hitIndex];
  if (before && after) {
    const part = (headY - before.y) / (after.y - before.y);
    const insideAtHead = EDGE_X - (before.x + (after.x - before.x) * part);
    if (insideAtHead >= BONK_REACH * reach) {
      const ease = easeThrough(insideAtHead, reach);
      const hit = { tS: before.tS + (after.tS - before.tS) * part, x: EDGE_X - reach, y: headY };
      const frames = path.slice(0, hitIndex).map((p) => toFrame(p, ease));
      frames.push(hit);
      const fallY = restY - headY;
      for (let i = 1; i <= BOUNCE_FRAMES; i++) {
        const u = i / BOUNCE_FRAMES;
        frames.push({
          tS: hit.tS + BOUNCE_S * u,
          x: hit.x + 26 * size * u,
          // Up a little off the head, then down to the floor.
          y: headY + fallY * (1.9 * u ** 2 - 0.9 * u),
        });
      }
      return { frames, reactAtS: hit.tS, bonk: true };
    }
  }

  const frames = path.map((p) => toFrame(p, (inside) => levelOff(inside, SHORT_LIMIT)));
  for (const f of frames) f.y = Math.min(f.y, restY);
  return { frames, reactAtS: frames.find((f) => f.y >= railY)?.tS ?? endS, bonk: false };
}
