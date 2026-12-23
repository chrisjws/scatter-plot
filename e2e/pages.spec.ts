import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const status = (page: Page) => page.locator('#odds-status');
const percent = (page: Page, strategy: string) =>
  page.locator(`[data-strategy="${strategy}"] .percent`);
const DONE = /simulated drops per strategy\. Give or take \d+ points\./;

async function noSidewaysScroll(page: Page): Promise<void> {
  const { content, view } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(content).toBeLessThanOrEqual(view);
}

test('odds: finishes with sensible numbers and a margin of error', async ({ page }) => {
  await page.goto('./#/odds?t=2&g=24');
  await expect(status(page)).toHaveText(DONE, { timeout: 15_000 });
  const read = async (s: string) => Number.parseInt((await percent(page, s).textContent()) ?? '');
  // Golden odds are 58, 52 and 81. Loose here, since a slow machine may run fewer trials.
  expect(Math.abs((await read('random')) - 58)).toBeLessThan(8);
  expect(Math.abs((await read('live')) - 52)).toBeLessThan(8);
  expect(Math.abs((await read('wait')) - 81)).toBeLessThan(8);
  await expect(page.locator('[data-strategy="wait"] .range')).toHaveText(
    /^\d+% if the gust holds together, \d+% if it breaks up$/,
  );
});

test('odds: a new scenario cancels the old run and never shows its results', async ({ page }) => {
  // Count workers from inside the page: every one started must be terminated or finished.
  await page.addInitScript(() => {
    const live = new Set<Worker>();
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        live.add(this);
      }
      override terminate() {
        live.delete(this);
        super.terminate();
      }
    };
    (window as unknown as { liveWorkers: () => number }).liveWorkers = () => live.size;
  });
  const liveWorkers = () =>
    page.evaluate(() => (window as unknown as { liveWorkers: () => number }).liveWorkers());

  await page.goto('./#/odds?t=3');
  await expect(percent(page, 'random')).toHaveText(/9\d%/);
  await page.locator('#view-odds').getByRole('button', { name: '10 floors' }).click();
  // From this moment on, a figure near the 3rd floor's 98% would be stale.
  const seen = await page.evaluate(async () => {
    const out = new Set<string>();
    const end = performance.now() + 1500;
    while (performance.now() < end) {
      out.add(document.querySelector('[data-strategy="random"] .percent')?.textContent ?? '');
      await new Promise((r) => requestAnimationFrame(r));
    }
    return [...out];
  });
  for (const text of seen) expect(text).toMatch(/^(\.\.\.|under 1%|[0-3]%)$/);
  await expect(status(page)).toHaveText(DONE, { timeout: 15_000 });
  expect(await liveWorkers()).toBe(0);

  await page.locator('#view-odds').getByRole('button', { name: '2nd' }).click();
  await page.locator('#view-odds').getByRole('link', { name: 'Play' }).click();
  await expect(page.locator('#view-play')).toBeVisible();
  expect(await liveWorkers()).toBe(0);
});

test('odds: says so when no wind works', async ({ page }) => {
  await page.goto('./#/odds?t=2&g=3');
  await expect(status(page)).toHaveText(
    'No steady wind can reach the 2nd floor with this log and gap.',
  );
  await expect(page.locator('#odds-bars')).toBeHidden();
});

test('odds: the table matches the golden winds and follows the gap', async ({ page }) => {
  await page.goto('./#/odds?g=24');
  const rows = page.locator('#odds-table tr');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText('23.2 to 44.6');
  await expect(rows.nth(1)).toContainText('17.2 to 20.0');
  await expect(rows.nth(3)).toContainText('about 3.1');
  await page.locator('#odds-gap').fill('3');
  await expect(rows.nth(1)).toHaveText('2ndnonenonenonenone');
  await expect(page).toHaveURL(/#\/odds\?.*g=3&/);
});

test('the scenario follows you between pages', async ({ page }) => {
  await page.goto('./#/?t=1&mode=gust&o=vertical&g=26&seed=77');
  const link = (view: string, name: string) =>
    page.locator(`#view-${view}`).getByRole('link', { name, exact: true });
  await link('play', 'Odds').click();
  await expect(page).toHaveTitle('Odds | Balcony Drop');
  await expect(page.locator('#odds-gap-out')).toHaveText('26 in');
  await expect(page.locator('#odds-orientation')).toHaveValue('vertical');
  await expect(page.locator('#view-odds h1')).toBeFocused();
  await link('odds', 'Math').click();
  await expect(page.locator('[data-v="setup"]')).toHaveText('1st floor, vertical log, 26 in gap');
  await page.goBack();
  await expect(page.locator('#view-odds')).toBeVisible();
  await link('odds', 'Play').click();
  await expect(page.locator('#gap-out')).toHaveText('26 in');
  expect(page.url()).toContain('seed=77');
  await page.reload();
  await expect(page.locator('#gust-panel')).toBeVisible();
});

test('math: every number is filled in, with no math library', async ({ page }) => {
  const scripts: string[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('.js')) scripts.push(r.url());
  });
  await page.goto('./#/math');
  await expect(page.locator('#math-body h2')).toHaveText([
    'The question',
    'The log',
    'Forces and drag',
    'Humidity and elevation',
    'The meter, and why gusts arrive changed',
    'Proof: a small gap only reaches the next balcony',
    'Known limits',
    'Sources',
  ]);
  const values = await page.locator('[data-v]').allTextContents();
  expect(values.length).toBeGreaterThan(30);
  expect(values.filter((v) => v.trim() === '')).toEqual([]);
  expect(await page.locator('math').count()).toBeGreaterThan(50);
  await expect(page.locator('#math-body section').nth(6).locator('li')).toHaveCount(5);
  expect(scripts.filter((s) => /katex/i.test(s))).toEqual([]);
});

for (const route of ['odds?t=2', 'math', 'paper', 'about']) {
  test(`${route}: fits 390 and 320 px without scrolling sideways`, async ({ page }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`./#/${route}`);
      await expect(
        page.locator(route.startsWith('odds') ? '#odds-table tr' : `#${route}-body h2`).first(),
      ).toBeVisible();
      await noSidewaysScroll(page);
      if (width === 390) {
        // Equations may scroll in their own box on tiny screens, but should fit a normal phone.
        const clipped = await page.evaluate(async () => {
          await document.fonts.ready;
          return [...document.querySelectorAll('.equation')]
            .filter((e) => e.scrollWidth > e.clientWidth)
            .map((e) => e.textContent);
        });
        expect(clipped).toEqual([]);
      }
    }
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${route}: no accessibility violations, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(`./#/${route}`);
      if (!route.startsWith('odds'))
        await expect(page.locator(`#${route}-body h2`).first()).toBeVisible();
      else await expect(status(page)).toHaveText(DONE, { timeout: 15_000 });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.impact ?? ''}: ${v.id} ${v.nodes[0]?.html ?? ''}`)).toEqual(
        [],
      );
    });
  }
}

test('no page asks for anything outside the site or logs an error', async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL ?? '')) problems.push(r.url());
  });
  await page.goto('./#/odds');
  await expect(status(page)).toHaveText(DONE, { timeout: 15_000 });
  await page.locator('#view-odds').getByRole('link', { name: 'Math' }).click();
  await expect(page.locator('#math-body h2').first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('paper: numbers and figures are filled in, and follow the units', async ({ page }) => {
  await page.goto('./#/paper');
  await expect(page.locator('#paper-body figure svg')).toHaveCount(2);
  const values = await page.locator('#paper-body [data-v]').allTextContents();
  expect(values.filter((v) => v.trim() === '')).toEqual([]);
  await expect(page.locator('[data-v="s-base"]').first()).toHaveText('15.3 to 19.0');
  await page.locator('#units [value="metric"]').click();
  await expect(page.locator('[data-v="s-base"]').first()).toHaveText('24.6 to 30.6');
  await expect(page.locator('[data-figure="floors"]')).toContainText('Wind, km/h');
});

test('paper: prints without the site around it', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      document.title = 'printed';
    };
  });
  await page.goto('./#/paper');
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  await expect(page).toHaveTitle('printed');
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  await expect(page.locator('.thesis-title')).toBeVisible();
  await expect(page.locator('footer')).toBeHidden();
  await expect(page.locator('#view-paper nav')).toBeHidden();
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('about: tells the story, with the disclaimer and a described comic', async ({ page }) => {
  await page.goto('./#/?t=1&g=26&w=11.5');
  await page.locator('#view-play').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveTitle('About | Balcony Drop');
  await expect(page.locator('.disclaimer')).toHaveText(
    'Disclaimer: No shits were taken off the balcony that night.',
  );
  const panels = page.locator('.comic').getByRole('img');
  await expect(panels).toHaveCount(6);
  await expect(panels.last()).toHaveAccessibleName(/LOGGED!/);
  await page.locator('#about-body').getByRole('link', { name: 'Play it' }).click();
  await expect(page.locator('#gap-out')).toHaveText('26 in');
});
