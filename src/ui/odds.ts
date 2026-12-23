import { ODDS_TRIALS, type Hits } from '../physics/odds.ts';
import { ORIENTATIONS } from '../physics/index.ts';
import {
  allWindows,
  oddsQueryFor,
  meanGustMph,
  targetWindow,
  windowForFloor,
} from '../state/model.ts';
import {
  DEFAULT_CONDITIONS,
  normalizeScenario,
  targetFloor,
  TARGETS,
  type Conditions,
  type Scenario,
} from '../state/scenario.ts';
import type { OddsProgress } from '../workers/odds.worker.ts';
import {
  describeLog,
  formatPercent,
  formatWindow,
  marginPoints,
  noWindMessage,
  ordinal,
} from './copy.ts';
import { byId } from './dom.ts';
import { formatElevation, formatGap, spokenGap, windNumber, windUnit } from './units.ts';

const STRATEGIES = ['random', 'live', 'wait'] as const;
/** Lets a dragged slider settle before starting a simulation. */
const START_DELAY_MS = 120;
const TABLE_FLOORS = [
  { target: 3, label: '3rd' },
  { target: 2, label: '2nd' },
  { target: 1, label: '1st' },
  { target: 10, label: '1st from 10th' },
] as const;

export interface OddsView {
  show: (s: Scenario) => void;
  hide: () => void;
}

export function createOddsView(onScenario: (s: Scenario) => void): OddsView {
  const root = byId('view-odds', HTMLElement);
  const targetButtons = [...root.querySelectorAll<HTMLButtonElement>('.targets button')];
  const orientation = byId('odds-orientation', HTMLSelectElement);
  const gap = byId('odds-gap', HTMLInputElement);
  const gapOut = byId('odds-gap-out', HTMLOutputElement);
  const setup = byId('odds-setup', HTMLElement);
  const bars = byId('odds-bars', HTMLElement);
  const progress = byId('odds-progress', HTMLProgressElement);
  const status = byId('odds-status', HTMLElement);
  const tableBody = byId('odds-table', HTMLTableSectionElement);
  const tableCaption = byId('odds-table-caption', HTMLElement);

  let scenario: Scenario | null = null;
  let worker: Worker | null = null;
  let startTimer = 0;
  /** Goes up whenever the scenario changes. Anything from an older run is dropped. */
  let runId = 0;

  function cancel(): void {
    runId++;
    clearTimeout(startTimer);
    worker?.terminate();
    worker = null;
  }

  function rowPart(strategy: string, part: string): HTMLElement {
    const el = bars.querySelector<HTMLElement>(`[data-strategy="${strategy}"] .${part}`);
    if (!el) throw new Error(`Missing ${strategy} ${part}`);
    return el;
  }

  function clearBars(): void {
    for (const strategy of STRATEGIES) {
      rowPart(strategy, 'percent').textContent = '...';
      rowPart(strategy, 'range').textContent = '';
      rowPart(strategy, 'solid').style.width = '0';
      rowPart(strategy, 'span').style.width = '0';
    }
    progress.value = 0;
  }

  function showHits(hits: readonly Readonly<Hits>[], trials: number): void {
    const [together, breaksUp] = hits;
    if (!together || !breaksUp) return;
    for (const strategy of STRATEGIES) {
      const usual = together[strategy] / trials;
      const choppy = breaksUp[strategy] / trials;
      const low = Math.min(usual, choppy);
      const high = Math.max(usual, choppy);
      rowPart(strategy, 'percent').textContent = formatPercent(usual);
      rowPart(strategy, 'solid').style.width = `${low * 100}%`;
      rowPart(strategy, 'span').style.left = `${low * 100}%`;
      rowPart(strategy, 'span').style.width = `${(high - low) * 100}%`;
      rowPart(strategy, 'range').textContent =
        strategy === 'random'
          ? 'Same either way'
          : `${formatPercent(usual)} if the gust holds together, ${formatPercent(choppy)} if it breaks up`;
    }
  }

  function start(s: Scenario): void {
    const query = oddsQueryFor(s);
    if (!query) return;
    const id = runId;
    worker = new Worker(new URL('../workers/odds.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<OddsProgress>) => {
      if (id !== runId) return;
      showHits(data.hits, data.trials);
      progress.value = data.trials / ODDS_TRIALS;
      if (!data.done) return;
      progress.value = 1;
      status.textContent = `${data.trials.toLocaleString('en-US')} simulated drops per strategy. Give or take ${marginPoints(data.trials)} points.`;
      worker?.terminate();
      worker = null;
    };
    worker.onerror = () => {
      if (id === runId) status.textContent = 'The simulation could not run in this browser.';
    };
    worker.postMessage(query);
  }

  function showTable(s: Scenario): void {
    tableCaption.textContent = `Winning winds in ${windUnit()} at a ${formatGap(s.gapIn)} gap`;
    tableBody.replaceChildren();
    for (const { target, label } of TABLE_FLOORS) {
      const row = tableBody.insertRow();
      const head = document.createElement('th');
      head.scope = 'row';
      head.textContent = label;
      row.append(head);
      for (const o of ORIENTATIONS) {
        const c: Conditions = { ...s, target, orientation: o };
        const w = windowForFloor(c, targetFloor(target));
        const cell = row.insertCell();
        cell.textContent = w ? formatWindow(w) : 'none';
        if (!w) cell.className = 'none';
        if (target === s.target && o === s.orientation) cell.classList.add('current');
      }
    }
  }

  function show(s: Scenario): void {
    cancel();
    scenario = s;
    for (const b of targetButtons) {
      b.setAttribute('aria-pressed', String(b.value === String(s.target)));
    }
    orientation.value = s.orientation;
    gap.value = String(s.gapIn);
    gapOut.textContent = formatGap(s.gapIn);
    gap.setAttribute('aria-valuetext', spokenGap(s.gapIn));

    clearBars();
    showTable(s);
    const w = targetWindow(s, allWindows(s));
    bars.hidden = !w;
    progress.hidden = !w;
    if (!w) {
      setup.textContent = '';
      status.textContent = noWindMessage(s);
      return;
    }
    const air =
      s.humidityPct === DEFAULT_CONDITIONS.humidityPct &&
      s.elevationFt === DEFAULT_CONDITIONS.elevationFt
        ? ''
        : ` Air: ${s.humidityPct}% humidity, ${formatElevation(s.elevationFt)} up.`;
    setup.textContent = `Aiming a ${describeLog(s.orientation)} at the ${ordinal(targetFloor(s.target))} floor${s.target === 10 ? ' from the 10th' : ''}. Wind averages ${windNumber(meanGustMph(w))} ${windUnit()}, the middle of the winning range, with 15% gusts.${air}`;
    status.textContent = 'Dropping a lot of logs...';
    const id = runId;
    startTimer = window.setTimeout(() => {
      if (id === runId) start(s);
    }, START_DELAY_MS);
  }

  function update(change: Partial<Scenario>): void {
    if (scenario) onScenario(normalizeScenario({ ...scenario, ...change }));
  }

  for (const b of targetButtons) {
    b.addEventListener('click', () => {
      const target = TARGETS.find((t) => String(t) === b.value);
      if (target !== undefined) update({ target });
    });
  }
  orientation.addEventListener('change', () => {
    const chosen = ORIENTATIONS.find((o) => o === orientation.value);
    if (chosen) update({ orientation: chosen });
  });
  gap.addEventListener('input', () => {
    update({ gapIn: gap.valueAsNumber });
  });

  return { show, hide: cancel };
}
