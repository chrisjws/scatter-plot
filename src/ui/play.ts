import { drawFall } from '../scene/drawn-fall.ts';
import { createScene } from '../scene/scene.ts';
import {
  aimFor,
  allWindows,
  dropInGusts,
  dropInSteadyWind,
  gustsFor,
  meanGustMph,
  smallestWorkingGap,
  targetWindow,
  type FloorWindow,
} from '../state/model.ts';
import {
  MAX_SEED,
  maxWindMph,
  MODES,
  normalizeScenario,
  targetFloor,
  TARGETS,
  type Scenario,
} from '../state/scenario.ts';
import { MPS_PER_MPH, ORIENTATIONS, type GustyWind } from '../physics/index.ts';
import { openScoreBook } from '../state/score.ts';
import { decodeHash, encodeHash } from '../state/url.ts';
import {
  averageWindNote,
  describeOutcome,
  formatWind,
  formatWindow,
  GUST_HINT,
  noWindMessage,
  ordinal,
} from './copy.ts';
import { byId } from './dom.ts';
import { createMeter } from './meter.ts';
import { renderStrip } from './strip.ts';
import { startWindClock } from './wind-clock.ts';

const URL_DELAY_MS = 300;
const SUGGEST_DELAY_MS = 150;

const newSeed = (): number => 1 + Math.floor(Math.random() * MAX_SEED);

export function startPlay(): void {
  const sceneSvg = byId('scene', SVGSVGElement);
  const scene = createScene(sceneSvg);

  const targetButtons = [...document.querySelectorAll<HTMLButtonElement>('#targets button')];
  const modeButtons = [...document.querySelectorAll<HTMLButtonElement>('#modes button')];
  const steadyPanel = byId('steady-panel', HTMLElement);
  const gustPanel = byId('gust-panel', HTMLElement);
  const gustTarget = byId('gust-target', HTMLElement);
  const scoreOut = byId('score', HTMLElement);
  const pauseButton = byId('pause', HTMLButtonElement);
  const newWindButton = byId('new-wind', HTMLButtonElement);
  const wind = byId('wind', HTMLInputElement);
  const windOut = byId('wind-out', HTMLOutputElement);
  const stripBar = byId('strip-bar', HTMLElement);
  const stripKey = byId('strip-key', HTMLElement);
  const dropButton = byId('drop', HTMLButtonElement);
  const aimButton = byId('aim', HTMLButtonElement);
  const realSpeed = byId('real-speed', HTMLInputElement);
  const result = byId('result', HTMLElement);
  const suggest = byId('suggest', HTMLButtonElement);
  const orientation = byId('orientation', HTMLSelectElement);
  const gap = byId('gap', HTMLInputElement);
  const humidity = byId('humidity', HTMLInputElement);
  const elevation = byId('elevation', HTMLInputElement);
  const gapOut = byId('gap-out', HTMLOutputElement);
  const humidityOut = byId('humidity-out', HTMLOutputElement);
  const elevationOut = byId('elevation-out', HTMLOutputElement);
  const copyLink = byId('copy-link', HTMLButtonElement);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scores = openScoreBook(() => localStorage);
  const meter = createMeter();
  const clock = startWindClock(reducedMotion.matches, meter.draw);

  let scenario: Scenario = decodeHash(location.hash, newSeed());
  let gusts: GustyWind | null = null;
  let gustsKey = '';
  let windows: FloorWindow[] = [];
  let windowsFor = '';
  let dropping = false;
  let urlTimer = 0;
  let suggestTimer = 0;
  let copyTimer = 0;

  function announce(text: string): void {
    if (result.textContent !== text) result.textContent = text;
  }

  function writeUrl(): void {
    clearTimeout(urlTimer);
    const hash = encodeHash(scenario);
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }

  function showScore(): void {
    const { hits, tries, bestStreak } = scores.get(scenario);
    scoreOut.textContent = tries === 0 ? '' : `Hits ${hits}/${tries}. Best streak ${bestStreak}`;
  }

  function showPause(): void {
    pauseButton.textContent = clock.paused ? 'Start wind' : 'Pause wind';
  }

  /** The scene's wind arrows show the average when it is gusty. */
  function shownInScene(): Scenario {
    const target = targetWindow(scenario, windows);
    return scenario.mode === 'gust' && target
      ? { ...scenario, windMph: meanGustMph(target) }
      : scenario;
  }

  function updateSuggestion(): void {
    clearTimeout(suggestTimer);
    suggest.hidden = true;
    if (targetWindow(scenario, windows)) return;
    // Searching for a gap is slow enough to wait until the slider settles.
    suggestTimer = window.setTimeout(() => {
      const gapIn = smallestWorkingGap(scenario);
      if (gapIn === null) return;
      suggest.textContent = `Use a ${gapIn} in gap`;
      suggest.dataset.gap = String(gapIn);
      suggest.hidden = false;
    }, SUGGEST_DELAY_MS);
  }

  function render(): void {
    const s = scenario;
    dropping = false;
    dropButton.removeAttribute('aria-disabled');

    const { windMph, mode, seed, ...conditions } = s;
    const isGust = mode === 'gust';
    const conditionsKey = JSON.stringify(conditions);
    const conditionsChanged = conditionsKey !== windowsFor;
    if (conditionsChanged) {
      windows = allWindows(s);
      windowsFor = conditionsKey;
      renderStrip(stripBar, stripKey, s, windows);
    }

    const target = targetWindow(s, windows);
    const nextGustsKey = `${conditionsKey}#${seed}`;
    if (isGust && nextGustsKey !== gustsKey) {
      gustsKey = nextGustsKey;
      gusts = target ? gustsFor(s, target) : null;
      meter.setup(gusts, target);
      clock.reset();
    }
    clock.held = !isGust;

    for (const b of modeButtons) b.setAttribute('aria-pressed', String(b.value === mode));
    steadyPanel.hidden = isGust;
    gustPanel.hidden = !isGust;
    aimButton.hidden = isGust;
    pauseButton.hidden = !isGust;
    newWindButton.hidden = !isGust;
    gustTarget.textContent = target ? `Aim for ${formatWindow(target)} mph` : '';
    showScore();

    for (const b of targetButtons) {
      b.setAttribute('aria-pressed', String(b.value === String(s.target)));
    }
    wind.max = String(maxWindMph(s.orientation));
    wind.value = String(windMph);
    windOut.textContent = formatWind(windMph);
    wind.setAttribute('aria-valuetext', formatWind(windMph));

    orientation.value = s.orientation;
    gap.value = String(s.gapIn);
    humidity.value = String(s.humidityPct);
    elevation.value = String(s.elevationFt);
    gapOut.textContent = `${s.gapIn} in`;
    humidityOut.textContent = `${s.humidityPct}%`;
    elevationOut.textContent = `${s.elevationFt.toLocaleString('en-US')} ft`;
    gap.setAttribute('aria-valuetext', `${s.gapIn} inches`);
    humidity.setAttribute('aria-valuetext', `${s.humidityPct} percent`);
    elevation.setAttribute('aria-valuetext', `${s.elevationFt} feet`);

    aimButton.disabled = !target;
    pauseButton.disabled = !target;
    newWindButton.disabled = !target;
    // A steady wind can still be dropped in for the fun of missing. Gusts need a window to exist.
    dropButton.disabled = isGust && !target;
    if (!target) announce(noWindMessage(s));
    else announce(isGust && scores.isEmpty() ? GUST_HINT : '');
    if (conditionsChanged) updateSuggestion();
    scene.render(shownInScene());
    sceneSvg.setAttribute(
      'aria-label',
      `A stick figure crouches on a plank above a stack of balconies, aiming a log at the ${ordinal(targetFloor(s.target))} floor.`,
    );
  }

  function update(change: Partial<Scenario>): void {
    scenario = normalizeScenario({ ...scenario, ...change });
    render();
    clearTimeout(urlTimer);
    urlTimer = window.setTimeout(writeUrl, URL_DELAY_MS);
  }

  /** Applies a change, then picks a wind that works for the target if there is one. */
  function updateAndAim(change: Partial<Scenario>): void {
    update(change);
    const w = targetWindow(scenario, windows);
    if (w) update({ windMph: aimFor(scenario, w) });
  }

  function drop(): void {
    if (dropping) return;
    const s = scenario;
    const inGusts = s.mode === 'gust';
    if (inGusts && !gusts) return;
    writeUrl();
    scene.render(shownInScene());
    announce('');
    dropping = true;
    clock.held = true;
    dropButton.setAttribute('aria-disabled', 'true');

    const { path, outcome, averageWindMps } =
      inGusts && gusts ? dropInGusts(s, gusts, clock.nowS) : dropInSteadyWind(s);
    const { result: line, speech, hit } = describeOutcome(s, outcome);
    const drawn = drawFall(s, path, outcome);
    // Scored now, shown when it lands, so a bad drop cannot be dodged by changing something.
    if (inGusts) scores.record(s, hit);
    scene.play(drawn, {
      instant: reducedMotion.matches,
      isRealSpeed: () => realSpeed.checked,
      onReact: () => {
        if (speech) scene.say(speech.floor, speech.text, drawn.bonk);
      },
      onDone: () => {
        dropping = false;
        clock.held = !inGusts;
        dropButton.removeAttribute('aria-disabled');
        announce(inGusts ? `${line} ${averageWindNote(averageWindMps / MPS_PER_MPH)}` : line);
        showScore();
      },
    });
  }

  for (const b of modeButtons) {
    b.addEventListener('click', () => {
      const mode = MODES.find((m) => m === b.value);
      if (mode) update({ mode });
    });
  }
  pauseButton.addEventListener('click', () => {
    clock.paused = !clock.paused;
    showPause();
  });
  newWindButton.addEventListener('click', () => {
    update({ seed: newSeed() });
  });
  for (const b of targetButtons) {
    b.addEventListener('click', () => {
      const target = TARGETS.find((t) => String(t) === b.value);
      if (target !== undefined) updateAndAim({ target });
    });
  }
  wind.addEventListener('input', () => {
    update({ windMph: wind.valueAsNumber });
  });
  aimButton.addEventListener('click', () => {
    updateAndAim({});
  });
  suggest.addEventListener('click', () => {
    updateAndAim({ gapIn: Number(suggest.dataset.gap) });
    // The button is about to vanish, so do not strand keyboard users.
    dropButton.focus();
  });
  dropButton.addEventListener('click', drop);
  dropButton.addEventListener('keydown', (e) => {
    if (e.repeat && e.key === 'Enter') e.preventDefault();
  });
  orientation.addEventListener('change', () => {
    const chosen = ORIENTATIONS.find((o) => o === orientation.value);
    if (chosen) update({ orientation: chosen });
  });
  gap.addEventListener('input', () => {
    update({ gapIn: gap.valueAsNumber });
  });
  humidity.addEventListener('input', () => {
    update({ humidityPct: humidity.valueAsNumber });
  });
  elevation.addEventListener('input', () => {
    update({ elevationFt: elevation.valueAsNumber });
  });
  copyLink.addEventListener('click', () => {
    writeUrl();
    const show = (text: string) => {
      copyLink.textContent = text;
      clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyLink.textContent = 'Copy link';
      }, 2000);
    };
    navigator.clipboard.writeText(location.href).then(
      () => {
        show('Copied');
      },
      () => {
        show('Copy it from the address bar');
      },
    );
  });
  window.addEventListener('hashchange', () => {
    clearTimeout(urlTimer);
    scenario = decodeHash(location.hash, scenario.seed);
    render();
  });

  showPause();
  render();
}
