import './style.css';
import { MAX_SEED, type Scenario } from './state/scenario.ts';
import { decodeHash, encodeHash, ROUTES, routeOf, type Route } from './state/url.ts';
import { ARTICLES, showArticle } from './ui/article.ts';
import { byId } from './ui/dom.ts';
import { createOddsView } from './ui/odds.ts';
import { createPlayView } from './ui/play.ts';
import { savedUnits, setUnits, UNITS, type Units } from './ui/units.ts';

const TITLES: Readonly<Record<Route, string>> = {
  play: 'Balcony Drop',
  odds: 'Odds | Balcony Drop',
  math: 'The math | Balcony Drop',
  paper: 'The paper | Balcony Drop',
  about: 'About | Balcony Drop',
};
const URL_DELAY_MS = 300;

const views: Readonly<Record<Route, HTMLElement>> = {
  play: byId('view-play', HTMLElement),
  odds: byId('view-odds', HTMLElement),
  math: byId('view-math', HTMLElement),
  paper: byId('view-paper', HTMLElement),
  about: byId('view-about', HTMLElement),
};

let route = routeOf(location.hash);
let scenario = decodeHash(location.hash, 1 + Math.floor(Math.random() * MAX_SEED));
let urlTimer = 0;

function updateLinks(): void {
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-route]')) {
    const to = ROUTES.find((r) => r === a.dataset.route);
    if (!to) continue;
    a.href = encodeHash(scenario, to);
    if (to === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

/** Keeps the address bar shareable without adding a history entry for every slider step. */
function writeUrl(): void {
  clearTimeout(urlTimer);
  const hash = encodeHash(scenario, route);
  if (location.hash !== hash) history.replaceState(null, '', hash);
}

function keep(s: Scenario): void {
  scenario = s;
  updateLinks();
  clearTimeout(urlTimer);
  urlTimer = window.setTimeout(writeUrl, URL_DELAY_MS);
}

const play = createPlayView({ onScenario: keep, writeUrl });
const odds = createOddsView((s) => {
  keep(s);
  odds.show(s);
});

const unitButtons = [...document.querySelectorAll<HTMLButtonElement>('#units button')];

function showUnits(units: Units): void {
  // Fixed text in both units is switched by the style sheet.
  document.documentElement.dataset.units = units;
  for (const b of unitButtons) b.setAttribute('aria-pressed', String(b.value === units));
}

for (const b of unitButtons) {
  b.addEventListener('click', () => {
    const units = UNITS.find((u) => u === b.value);
    if (!units) return;
    setUnits(units, () => localStorage);
    showUnits(units);
    show(false);
  });
}

function show(moveFocus: boolean): void {
  for (const r of ROUTES) views[r].hidden = r !== route;
  document.title = TITLES[route];
  if (route !== 'play') play.hide();
  if (route !== 'odds') odds.hide();
  if (route === 'play') play.show(scenario);
  if (route === 'odds') odds.show(scenario);
  const article = ARTICLES.find((a) => a === route);
  if (article) void showArticle(article, scenario, () => route === article).then(updateLinks);
  updateLinks();
  if (moveFocus) {
    window.scrollTo(0, 0);
    views[route].querySelector('h1')?.focus();
  }
}

window.addEventListener('hashchange', () => {
  clearTimeout(urlTimer);
  const before = route;
  route = routeOf(location.hash);
  // A bare link such as #/math keeps the scenario you already have.
  if (location.hash.includes('?')) scenario = decodeHash(location.hash, scenario.seed);
  show(route !== before);
});

const units = savedUnits(() => localStorage);
setUnits(units);
showUnits(units);
show(false);
