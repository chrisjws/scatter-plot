import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const result = (page: Page) => page.locator('#result');
const speech = (page: Page) => page.getByTestId('speech');
const drop = (page: Page) => page.getByRole('button', { name: 'Drop it' });

async function open(page: Page, hash = ''): Promise<void> {
  await page.goto(`./${hash}`);
  await expect(page.locator('#wind-out')).not.toBeEmpty();
}

test('loads cleanly from the base path with no third-party requests', async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()}: ${r.url()}`);
  });
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL ?? '')) problems.push(`outside base path: ${r.url()}`);
  });
  await open(page);
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('15px "Patrick Hand"');
    }),
  ).toBe(true);
  expect(problems).toEqual([]);
});

test.describe('results, with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const [name, line, says] of [
    ['3rd', 'Hit! 3rd floor.', 'HEY!'],
    ['2nd', 'Hit! 2nd floor.', 'HEY!'],
    ['1st', 'Hit! 1st floor.', 'HEY!'],
    ['10 floors', 'Hit! 1st floor.', 'Destiny.'],
  ] as const) {
    test(`${name} then Drop hits at the default gap`, async ({ page }) => {
      await open(page);
      await page.getByRole('button', { name, exact: true }).click();
      await drop(page).click();
      await expect(result(page)).toHaveText(line);
      await expect(speech(page)).toHaveText(says);
      await expect(page.locator('.trail')).toHaveAttribute('points', /\d/);
    });
  }

  for (const [wind, line] of [
    ['40', 'Hit! 3rd floor.'],
    ['50', 'Own goal: your own rail.'],
    ['17.1', 'Wrong neighbor: 2nd floor.'],
    ['0', 'Sidewalk.'],
  ] as const) {
    test(`${wind} mph at 24 in: ${line}`, async ({ page }) => {
      await open(page);
      await page.locator('#wind').fill(wind);
      await expect(page.locator('#wind-out')).toHaveText(`${Number(wind).toFixed(1)} mph`);
      await drop(page).click();
      await expect(result(page)).toHaveText(line);
    });
  }

  test('a copied URL reproduces the scenario and the drop in a new browser', async ({
    page,
    browser,
    baseURL,
  }) => {
    await open(page);
    await page.getByRole('button', { name: '10 floors' }).click();
    await drop(page).click();
    const url = page.url();
    expect(url).toContain('t=10');

    const other = await browser.newPage({ reducedMotion: 'reduce', baseURL: baseURL ?? '' });
    await other.goto(url);
    await expect(other.locator('#wind-out')).toHaveText('about 3.1 mph');
    await drop(other).click();
    await expect(result(other)).toHaveText('Hit! 1st floor.');
    await other.close();
  });

  test('hostile links are inert', async ({ page }) => {
    let dialogs = 0;
    page.on('dialog', (d) => {
      dialogs++;
      void d.dismiss();
    });
    await open(page, '#/?t=<img src=x onerror=alert(1)>&o="><script>alert(1)</script>&g=1e99');
    await expect(page.locator('#gap-out')).toHaveText('30 in');
    await expect(page.locator('main img, main script')).toHaveCount(0);
    expect(dialogs).toBe(0);
  });

  test('an unreachable target explains itself and offers a gap that works', async ({ page }) => {
    await open(page, '#/?t=2&g=3&w=6');
    await expect(result(page)).toHaveText(
      'No steady wind can reach the 2nd floor with this log and gap.',
    );
    await expect(page.getByRole('button', { name: 'Aim for me' })).toBeDisabled();
    await page.getByRole('button', { name: /^Use a \d+ in gap$/ }).click();
    await expect(result(page)).toHaveText('');
    await expect(drop(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(result(page)).toHaveText('Hit! 2nd floor.');
  });

  test('pointing extends the slider to 120 mph', async ({ page }) => {
    await open(page);
    await page.getByText('Conditions', { exact: true }).click();
    await page.getByLabel('Log', { exact: true }).selectOption('pointing');
    await expect(page.locator('#wind')).toHaveAttribute('max', '120');
    await page.getByRole('button', { name: 'Aim for me' }).click();
    await drop(page).click();
    await expect(result(page)).toHaveText('Hit! 3rd floor.');
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const query of ['t=3', 't=10', 't=2&mode=gust&seed=2', 't=10&mode=gust&seed=2']) {
    test(`${query}: Drop and the whole scene stay on screen during a drop`, async ({ page }) => {
      await open(page, `#/?${query}`);
      await drop(page).click();
      await expect(drop(page)).toHaveAttribute('aria-disabled', 'true');
      await expect(page.locator('.trail')).toHaveAttribute('points', /\d/);
      await expect(drop(page)).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#scene')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      const height = await page.locator('#scene').evaluate((e) => e.getBoundingClientRect().height);
      expect(height).toBeGreaterThan(400);
      // Nothing sideways either.
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
    });
  }

  for (const mode of ['steady', 'gust'])
    test(`touch targets are at least 44 px tall, ${mode}`, async ({ page }) => {
      await open(page, `#/?t=2&g=3&mode=${mode}`);
      await expect(page.locator('#suggest')).toBeVisible();
      await page.getByText('Conditions', { exact: true }).click();
      const small = await page
        .locator('button, select, summary, input[type=range], label.check')
        .filter({ visible: true })
        .evaluateAll((els) =>
          els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.outerHTML),
        );
      expect(small).toEqual([]);
    });
});

test('the real speed toggle shortens the replay', async ({ page }) => {
  const time = async () => {
    const start = Date.now();
    await drop(page).click();
    await expect(result(page)).toHaveText('Hit! 3rd floor.', { timeout: 10_000 });
    return Date.now() - start;
  };
  await open(page);
  const slow = await time();
  await page.getByLabel('Real speed').check();
  const real = await time();
  expect(slow).toBeGreaterThan(real * 1.6);
});

test('the neighbor reacts before the log settles', async ({ page }) => {
  await open(page, '#/?t=3&w=44');
  await drop(page).click();
  await expect(speech(page)).toHaveText('HEY!');
  expect(await result(page).textContent()).toBe('');
  await expect(result(page)).toHaveText('Hit! 3rd floor.');
});

test('a long line stays off the back wall', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '#/?t=2&w=21');
  await drop(page).click();
  await expect(speech(page)).toHaveText('...what was that?');
  const left = await speech(page).evaluate((e) => (e as unknown as SVGTextElement).getBBox().x);
  expect(left).toBeGreaterThan(42);
});

test('holding Enter drops once, and changing the wind cancels a drop', async ({ page }) => {
  await open(page);
  await page.getByLabel('Real speed').check();
  await drop(page).focus();
  await page.keyboard.down('Enter');
  await expect(result(page)).toHaveText('Hit! 3rd floor.');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await expect(result(page)).toHaveText('Hit! 3rd floor.');
  await page.keyboard.up('Enter');

  await page.keyboard.press('Enter');
  await expect(result(page)).toHaveText('');
  await page.locator('#wind').fill('10');
  await expect(drop(page)).not.toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.trail')).toHaveAttribute('points', '');
});

test('two columns on wide screens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  const scene = await page.locator('#scene').boundingBox();
  const button = await drop(page).boundingBox();
  expect((scene?.x ?? 0) + (scene?.width ?? 0)).toBeLessThanOrEqual(button?.x ?? 0);
  await expect(page.locator('#scene')).toBeInViewport({ ratio: 1 });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no accessibility violations, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const hash of [
      '#/',
      '#/?t=10',
      '#/?t=2&g=3',
      '#/?t=2&mode=gust',
      '#/?t=2&g=3&mode=gust',
    ]) {
      await open(page, hash);
      if (hash.includes('g=3')) await expect(page.locator('#suggest')).toBeVisible();
      await page.locator('details').evaluate((d) => {
        d.setAttribute('open', '');
      });
      if (await drop(page).isEnabled()) await drop(page).click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.impact ?? ''}: ${v.id} ${v.nodes[0]?.html ?? ''}`)).toEqual(
        [],
      );
    }
  });
}
