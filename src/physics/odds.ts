/** Landing odds under three strategies, by Monte Carlo. PHYSICS.md section 8. */
import { fall, type FallScenario } from './fall.ts';
import { averagingFactor, createRandom, gustTones, survival, travelTimeS } from './wind.ts';

export interface OddsQuery {
  scenario: FallScenario;
  /** The balcony that counts as a hit. */
  floorsDown: number;
  /** Average wind, which is also the wind the dropper waits to see on the meter. */
  meanMps: number;
  /** Each gust decay to try, on the same gusts. */
  gustDecays: readonly number[];
  seed: number;
}

export interface Hits {
  random: number;
  live: number;
  wait: number;
}

export interface OddsRun {
  /** Runs more trials. */
  advance: (trials: number) => void;
  readonly trials: number;
  /** Hits so far, one entry per gust decay. */
  readonly hits: readonly Readonly<Hits>[];
}

export const ODDS_TRIALS = 6000;

const COMPONENTS = 70;
/** The dropper watches a 3 s trailing average, which lags the wind by half its length. */
const WATCH_S = 3;
const REACTION_SD_S = 0.3;
/** A 3 s average has nothing in it fast enough to need finer steps than this. */
const WATCH_STEP_S = 0.25;
const MAX_WATCH_S = 7200;
/** The fastest gusts (4 Hz) carry almost no energy, so 25 wind samples a second joined by lines is plenty. */
const WIND_STEP_S = 0.04;

/**
 * A sum of cosines stepped along a fixed time grid. Each tone is a point turning around a circle,
 * so a step costs a few multiplications instead of a cosine.
 */
class ToneSum {
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private readonly turnRe: Float64Array;
  private readonly turnIm: Float64Array;

  constructor(omegas: readonly number[], stepS: number) {
    this.re = new Float64Array(omegas.length);
    this.im = new Float64Array(omegas.length);
    this.turnRe = Float64Array.from(omegas, (w) => Math.cos(w * stepS));
    this.turnIm = Float64Array.from(omegas, (w) => Math.sin(w * stepS));
  }

  setTone(k: number, re: number, im: number): void {
    this.re[k] = re;
    this.im[k] = im;
  }

  /** The sum now. Then moves one step forward. */
  next(): number {
    const { re, im, turnRe, turnIm } = this;
    const count = re.length;
    let sum = 0;
    for (let k = 0; k < count; k++) {
      // Every index is in range; the assertions only spare the inner loop four checks.
      const a = re[k] as number;
      const b = im[k] as number;
      const c = turnRe[k] as number;
      const d = turnIm[k] as number;
      sum += a;
      re[k] = a * c - b * d;
      im[k] = a * d + b * c;
    }
    return sum;
  }
}

export function createOddsRun(query: OddsQuery): OddsRun {
  const { scenario, floorsDown, meanMps, gustDecays, seed } = query;
  if (!(meanMps > 0) || !Number.isFinite(meanMps)) {
    throw new RangeError('meanMps must be positive and finite');
  }
  const random = createRandom(seed);
  const travelS = travelTimeS(meanMps);
  const tones = gustTones(meanMps, COMPONENTS);
  const omegas = tones.map((t) => t.omega);
  const watched = new ToneSum(omegas, WATCH_STEP_S);
  const arriving = new ToneSum(omegas, WIND_STEP_S);
  const watchAmps = tones.map((t) => t.amp * averagingFactor(t.hz, WATCH_S));
  const survivals = gustDecays.map((a) => tones.map((t) => survival(t.hz, meanMps, a)));

  const meterPhases = new Float64Array(COMPONENTS);
  const freshPhases = new Float64Array(COMPONENTS);
  const hits: Hits[] = gustDecays.map(() => ({ random: 0, live: 0, wait: 0 }));
  let trials = 0;

  /** When the trailing average first crosses the target wind, starting from time 0. */
  function watchForTarget(): number {
    tones.forEach(({ omega }, k) => {
      const phase = (meterPhases[k] ?? 0) - (omega * WATCH_S) / 2;
      const amp = watchAmps[k] ?? 0;
      watched.setTone(k, amp * Math.cos(phase), amp * Math.sin(phase));
    });
    let before = watched.next();
    for (let tS = WATCH_STEP_S; tS < MAX_WATCH_S; tS += WATCH_STEP_S) {
      const now = watched.next();
      if (before < 0 !== now < 0) return tS - (WATCH_STEP_S * now) / (now - before);
      before = now;
    }
    return MAX_WATCH_S;
  }

  function lands(survives: readonly number[], dropS: number): boolean {
    tones.forEach(({ omega, amp }, k) => {
      const c = survives[k] ?? 0;
      const old = (meterPhases[k] ?? 0) + omega * (dropS - travelS);
      const fresh = (freshPhases[k] ?? 0) + omega * dropS;
      const keep = amp * c;
      const add = amp * Math.sqrt(1 - c * c);
      arriving.setTone(
        k,
        keep * Math.cos(old) + add * Math.cos(fresh),
        keep * Math.sin(old) + add * Math.sin(fresh),
      );
    });
    let index = 0;
    let from = Math.max(0, meanMps + arriving.next());
    let to = Math.max(0, meanMps + arriving.next());
    const wind = (tS: number): number => {
      const at = tS / WIND_STEP_S;
      while (at >= index + 1) {
        index++;
        from = to;
        to = Math.max(0, meanMps + arriving.next());
      }
      return from + (to - from) * (at - index);
    };
    const { outcome } = fall(scenario, wind, { recordPath: false });
    return outcome.kind === 'land' && outcome.floorsDown === floorsDown;
  }

  function gaussian(): number {
    return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  }

  return {
    get trials() {
      return trials;
    },
    hits,
    advance(count) {
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < COMPONENTS; k++) {
          meterPhases[k] = 2 * Math.PI * random();
          freshPhases[k] = 2 * Math.PI * random();
        }
        // Every phase is random, so time 0 is as random as any other. How gusts travel does not
        // change what the wind at the building looks like on its own, so one drop serves all decays.
        const randomHit = lands(survivals[0] ?? [], 0);
        const triggerS = watchForTarget();
        const waitS = triggerS - WATCH_S / 2 + travelS + REACTION_SD_S * gaussian();
        survivals.forEach((survives, j) => {
          const tally = hits[j];
          if (!tally) return;
          if (randomHit) tally.random++;
          if (lands(survives, triggerS)) tally.live++;
          if (lands(survives, waitS)) tally.wait++;
        });
        trials++;
      }
    },
  };
}
