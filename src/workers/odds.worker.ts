import { createOddsRun, ODDS_TRIALS, type Hits, type OddsQuery } from '../physics/odds.ts';

export interface OddsProgress {
  trials: number;
  hits: readonly Readonly<Hits>[];
  done: boolean;
}

/** Slow devices stop here with fewer trials, and the page shows the wider margin of error. */
const TIME_BUDGET_MS = 2500;
const BATCH = 100;

self.onmessage = (event: MessageEvent<OddsQuery>) => {
  const start = performance.now();
  const run = createOddsRun(event.data);
  for (;;) {
    run.advance(BATCH);
    const done = run.trials >= ODDS_TRIALS || performance.now() - start >= TIME_BUDGET_MS;
    const progress: OddsProgress = { trials: run.trials, hits: run.hits, done };
    self.postMessage(progress);
    if (done) return;
  }
};
