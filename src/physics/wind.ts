/** Gusty wind and the upwind meter, PHYSICS.md section 7. */

const METER_DISTANCE_M = 91.44;
const TURBULENCE_INTENSITY = 0.15;
const LENGTH_SCALE_M = 68;
const MIN_HZ = 0.001;
const MAX_HZ = 4;

/** How fast gusts lose their shape on the way over. From a lidar fit; 3 is a pessimistic bound. */
export const DEFAULT_GUST_DECAY = 0.83;
export const CHOPPY_GUST_DECAY = 3;
export const PLAY_COMPONENTS = 50;

export const travelTimeS = (meanMps: number): number => METER_DISTANCE_M / meanMps;

/** One cosine of the meter signal. */
export interface Tone {
  hz: number;
  omega: number;
  amp: number;
}

/** Kaimal spectrum cut into log-spaced tones. */
export function gustTones(meanMps: number, components: number): Tone[] {
  const sigma = TURBULENCE_INTENSITY * meanMps;
  const dLnF = Math.log(MAX_HZ / MIN_HZ) / components;
  return Array.from({ length: components }, (_, k) => {
    const hz = MIN_HZ * Math.exp((k + 0.5) * dLnF);
    const n = (hz * LENGTH_SCALE_M) / meanMps;
    const amp = Math.sqrt(((2 * sigma ** 2 * 4 * n) / (1 + 6 * n) ** (5 / 3)) * dLnF);
    return { hz, omega: 2 * Math.PI * hz, amp };
  });
}

/** `c_k`: how much of a gust at this frequency is left when it reaches the building. */
export const survival = (hz: number, meanMps: number, gustDecay: number): number =>
  Math.sqrt(Math.exp((-gustDecay * hz * METER_DISTANCE_M) / meanMps));

/** Shrinks a tone the way a running average `spanS` long does. */
export const averagingFactor = (hz: number, spanS: number): number =>
  Math.sin(Math.PI * hz * spanS) / (Math.PI * hz * spanS);

/** Seeded random numbers from 0 up to 1 (mulberry32). The same seed always gives the same list. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WindSettings {
  meanMps: number;
  random: () => number;
  /** `a` in PHYSICS.md. 0 means every gust arrives exactly as measured. */
  gustDecay?: number;
  components?: number;
}

export interface GustyWind {
  /** Time for wind at the meter to reach the building. */
  travelS: number;
  /** Standard deviation of the meter signal. */
  sigmaMps: number;
  /** Wind at the meter. */
  meterMps: (tS: number) => number;
  /** What the meter shows: a 1 s average. */
  readingMps: (tS: number) => number;
  /** Wind at the building, never below 0. */
  buildingMps: (tS: number) => number;
}

interface Component {
  omega: number;
  meterPhase: number;
  meterAmp: number;
  readingAmp: number;
  /** The part of the gust that survives the trip. */
  arrivingAmp: number;
  arrivingPhase: number;
  /** The part that is new by the time it arrives. */
  freshAmp: number;
  freshPhase: number;
}

export function createWind({
  meanMps,
  random,
  gustDecay = DEFAULT_GUST_DECAY,
  components = PLAY_COMPONENTS,
}: WindSettings): GustyWind {
  if (!(meanMps > 0) || !Number.isFinite(meanMps)) {
    throw new RangeError('meanMps must be positive and finite');
  }
  const travelS = travelTimeS(meanMps);
  const parts: Component[] = [];
  let variance = 0;
  for (const { hz, omega, amp } of gustTones(meanMps, components)) {
    const survives = survival(hz, meanMps, gustDecay);
    const meterPhase = 2 * Math.PI * random();
    const freshPhase = 2 * Math.PI * random();
    variance += amp ** 2 / 2;
    parts.push({
      omega,
      meterPhase,
      meterAmp: amp,
      readingAmp: amp * averagingFactor(hz, 1),
      arrivingAmp: amp * survives,
      arrivingPhase: meterPhase - omega * travelS,
      freshAmp: amp * Math.sqrt(1 - survives ** 2),
      freshPhase,
    });
  }

  return {
    travelS,
    sigmaMps: Math.sqrt(variance),
    meterMps(tS) {
      let v = meanMps;
      for (const c of parts) v += c.meterAmp * Math.cos(c.omega * tS + c.meterPhase);
      return v;
    },
    readingMps(tS) {
      let v = meanMps;
      for (const c of parts) v += c.readingAmp * Math.cos(c.omega * tS + c.meterPhase);
      return v;
    },
    buildingMps(tS) {
      let v = meanMps;
      for (const c of parts) {
        v += c.arrivingAmp * Math.cos(c.omega * tS + c.arrivingPhase);
        v += c.freshAmp * Math.cos(c.omega * tS + c.freshPhase);
      }
      return Math.max(0, v);
    },
  };
}
