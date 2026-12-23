import { MPS_PER_MPH, type GustyWind } from '../physics/index.ts';
import { meanGustMph, type FloorWindow } from '../state/model.ts';
import { travelLabel } from './copy.ts';
import { byId } from './dom.ts';
import { windNumber, windUnit } from './units.ts';

const WIDTH = 380;
/** "Reaching you now". The chart spans 1.5 travel times, so this is one travel time back. */
const MARKER_X = WIDTH / 3;
const TOP = 20;
const BOTTOM = 92;
const MIN_BAND = 2;
const SAMPLES = 300;

export interface Meter {
  setup: (wind: GustyWind | null, window: FloorWindow | null) => void;
  draw: (clockS: number) => void;
}

/** The scrolling chart of wind at the meter, 100 yards upwind. */
export function createMeter(): Meter {
  const band = byId('meter-band', SVGRectElement);
  const line = byId('meter-line', SVGPolylineElement);
  const dot = byId('meter-dot', SVGCircleElement);
  const travel = byId('meter-travel', SVGTextElement);
  const reading = byId('reading', HTMLElement);

  let wind: GustyWind | null = null;
  let meanMps = 1;
  /** Heights already worked out, by sample number. Sampling at fixed times stops shimmer. */
  const cache = new Map<number, number>();

  /** The chart covers half to one and a half times the mean wind. */
  const yFor = (mps: number): number => {
    const middle = (TOP + BOTTOM) / 2;
    const y = middle - (mps / meanMps - 1) * (BOTTOM - TOP);
    return Math.min(BOTTOM, Math.max(TOP, y));
  };

  return {
    setup(nextWind, window) {
      wind = nextWind;
      cache.clear();
      if (!wind || !window) {
        line.setAttribute('points', '');
        band.setAttribute('height', '0');
        dot.setAttribute('visibility', 'hidden');
        travel.textContent = '';
        reading.textContent = 'No wind works';
        return;
      }
      meanMps = meanGustMph(window) * MPS_PER_MPH;
      const top = yFor(window.hiMph * MPS_PER_MPH);
      const height = Math.max(MIN_BAND, yFor(window.loMph * MPS_PER_MPH) - top);
      band.setAttribute('y', String(top));
      band.setAttribute('height', String(height));
      dot.setAttribute('visibility', 'visible');
      travel.textContent = travelLabel(wind.travelS);
    },
    draw(clockS) {
      if (!wind) return;
      const spanS = 1.5 * wind.travelS;
      const stepS = spanS / SAMPLES;
      const startS = clockS - spanS;
      const first = Math.ceil(startS / stepS);
      const last = Math.floor(clockS / stepS);
      for (const key of cache.keys()) if (key < first) cache.delete(key);

      const points = [`0,${yFor(wind.readingMps(startS)).toFixed(1)}`];
      for (let i = first; i <= last; i++) {
        let y = cache.get(i);
        if (y === undefined) {
          y = yFor(wind.readingMps(i * stepS));
          cache.set(i, y);
        }
        points.push(`${(((i * stepS - startS) / spanS) * WIDTH).toFixed(1)},${y.toFixed(1)}`);
      }
      const now = wind.readingMps(clockS);
      points.push(`${WIDTH},${yFor(now).toFixed(1)}`);
      line.setAttribute('points', points.join(' '));
      dot.setAttribute('cx', String(MARKER_X));
      dot.setAttribute('cy', yFor(wind.readingMps(clockS - wind.travelS)).toFixed(1));
      reading.textContent = `${windNumber(Math.max(0, now / MPS_PER_MPH))} ${windUnit()}`;
    },
  };
}
