import { drawFall } from '../scene/drawn-fall.ts';
import { createScene } from '../scene/scene.ts';
import {
  aimFor,
  allWindows,
  dropInSteadyWind,
  smallestWorkingGap,
  targetWindow,
  type FloorWindow,
} from '../state/model.ts';
import {
  maxWindMph,
  normalizeScenario,
  targetFloor,
  TARGETS,
  type Scenario,
} from '../state/scenario.ts';
import { ORIENTATIONS } from '../physics/index.ts';
import { decodeHash, encodeHash } from '../state/url.ts';
import { describeOutcome, formatWind, noWindMessage, ordinal } from './copy.ts';
import { renderStrip } from './strip.ts';

const URL_DELAY_MS = 300;
const SUGGEST_DELAY_MS = 150;

function byId<T extends Element>(id: string, type: new () => T): T {
  const el = document.getElementById(id);
  if (!(el instanceof type)) throw new Error(`Missing #${id}`);
  return el;
}

export function startPlay(): void {
  const sceneSvg = byId('scene', SVGSVGElement);
  const scene = createScene(sceneSvg);

  const targetButtons = [...document.querySelectorAll<HTMLButtonElement>('#targets button')];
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

  let scenario: Scenario = decodeHash(location.hash);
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

    const { windMph, ...conditions } = s;
    const conditionsKey = JSON.stringify(conditions);
    const conditionsChanged = conditionsKey !== windowsFor;
    if (conditionsChanged) {
      windows = allWindows(s);
      windowsFor = conditionsKey;
      renderStrip(stripBar, stripKey, s, windows);
    }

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

    const reachable = targetWindow(s, windows) !== null;
    aimButton.disabled = !reachable;
    announce(reachable ? '' : noWindMessage(s));
    if (conditionsChanged) updateSuggestion();
    scene.render(s);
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
    writeUrl();
    scene.render(s);
    announce('');
    dropping = true;
    dropButton.setAttribute('aria-disabled', 'true');
    const { path, outcome } = dropInSteadyWind(s);
    const { result: line, speech } = describeOutcome(s, outcome);
    const drawn = drawFall(s, path, outcome);
    scene.play(drawn, {
      instant: matchMedia('(prefers-reduced-motion: reduce)').matches,
      isRealSpeed: () => realSpeed.checked,
      onReact: () => {
        if (speech) scene.say(speech.floor, speech.text, drawn.bonk);
      },
      onDone: () => {
        dropping = false;
        dropButton.removeAttribute('aria-disabled');
        announce(line);
      },
    });
  }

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
    scenario = decodeHash(location.hash);
    render();
  });

  render();
}
