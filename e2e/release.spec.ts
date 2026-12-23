import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    shared: ShareData[];
  }
}

const units = (page: Page, name: string) => page.locator('#units').getByRole('button', { name });

test('metric switches every page, is remembered, and leaves links alone', async ({ page }) => {
  await page.goto('./#/?t=2&g=24&w=17.1&e=5280');
  await expect(page.locator('#wind-out')).toHaveText('17.1 mph');
  await units(page, 'km/h').click();
  await expect(units(page, 'km/h')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#wind-out')).toHaveText('27.5 km/h');
  await expect(page.locator('#wind')).toHaveAttribute('aria-valuetext', '27.5 km/h');
  await expect(page.locator('#gap')).toHaveAttribute('aria-valuetext', '61 centimeters');
  await expect(page.locator('#strip-key')).toHaveAccessibleName(/in km\/h$/);
  expect(page.url()).toContain('g=24');
  expect(page.url()).toContain('w=17.1');

  for (const route of ['', 'odds', 'math']) {
    await page.goto(`./#/${route}?t=2&g=24&w=17.1&e=5280&mode=gust`);
    await page.reload();
    if (route === 'math') await expect(page.locator('#math-body h2').first()).toBeVisible();
    const main = page.locator('main:visible');
    // The derivation on the math page stays in feet and inches, and says so.
    await expect(main).toContainText(route === 'math' ? '61 cm gap' : 'km/h');
    if (route !== 'math') {
      expect(await main.innerText()).not.toMatch(/\bmph\b|\byards\b|\d in\b|\d ft\b/);
    } else {
      expect(await main.innerText()).not.toMatch(/\bmph\b|\byards\b/);
      await expect(main.locator('.metric-only').first()).toBeVisible();
    }
  }
  await units(page, 'mph').click();
  await page.reload();
  await expect(units(page, 'mph')).toHaveAttribute('aria-pressed', 'true');
});

test('a paused meter changes units too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/?t=2&mode=gust&seed=5');
  await expect(page.locator('#reading')).toHaveText(/mph$/);
  await units(page, 'km/h').click();
  await expect(page.locator('#reading')).toHaveText(/km\/h$/);
});

test('share opens the share sheet with the scenario link', async ({ page }) => {
  await page.addInitScript(() => {
    window.shared = [];
    navigator.share = (data) => {
      window.shared.push(data ?? {});
      return Promise.resolve();
    };
  });
  await page.goto('./#/?t=1&g=26&w=11.5');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const [data] = await page.evaluate(() => window.shared);
  expect(data?.title).toBe('Balcony Drop');
  expect(data?.url).toMatch(/#\/\?t=1&.*g=26&.*w=11\.5/);
});

test('sharing copies the link where there is no share sheet, or it breaks', async ({ page }) => {
  await page.addInitScript(() => {
    window.shared = [];
    const clipboard = {
      writeText: (url: string) => {
        window.shared.push({ url });
        return Promise.resolve();
      },
    };
    Object.defineProperty(navigator, 'clipboard', { value: clipboard });
    // First visit: no share sheet. Later visits: closed by the user, then broken.
    const kind = new URLSearchParams(location.search).get('share');
    const share = () =>
      Promise.reject(new DOMException('', kind === 'closed' ? 'AbortError' : 'NotAllowedError'));
    Object.defineProperty(navigator, 'share', { value: kind ? share : undefined });
  });
  const copied = () => page.evaluate(() => window.shared.length);

  await page.goto('./?share=#/?t=1');
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.locator('#share')).toHaveText('Copied');
  await page.goto('./?share=closed#/?t=1');
  await page.locator('#share').click();
  await expect(page.locator('#share')).toHaveText('Share');
  expect(await copied()).toBe(0);
  await page.goto('./?share=broken#/?t=1');
  await page.locator('#share').click();
  await expect(page.locator('#share')).toHaveText('Copied');
  expect(await copied()).toBe(1);
});

test('404.html sends visitors to the app and keeps the scenario', async ({ page }) => {
  await page.goto('./404.html#/odds?t=1&g=26');
  await expect(page.locator('#odds-gap-out')).toHaveText('26 in');
  expect(page.url()).not.toContain('404');
});

test('link preview tags are absolute and their image exists', async ({ page, request }) => {
  await page.goto('./');
  const content = (p: string) => page.locator(`meta[property="${p}"]`).getAttribute('content');
  const image = (await content('og:image')) ?? '';
  expect(image).toMatch(/^https:\/\/[^/]+\/[^/]+\/social\.png$/);
  expect(await content('og:url')).toMatch(/^https:/);
  const png = await (await request.get('./social.png')).body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  expect((await request.get('./apple-touch-icon.png')).headers()['content-type']).toBe('image/png');
});

test('the whole game works from the keyboard', async ({ page, browserName }) => {
  // Safari only tabs to buttons and links with Option held, unless the user changes a setting.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/?t=3&g=24&w=33.9');
  const seen: string[] = [];
  const focusOn = async (selector: string) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(tab);
      const here = await page.evaluate((s) => {
        const el = document.activeElement;
        if (!el || el === document.body) return { match: false, name: 'body', ring: true };
        const style = getComputedStyle(el);
        return {
          match: el.matches(s),
          name: el.id || el.textContent.trim(),
          ring: style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) >= 2,
        };
      }, selector);
      seen.push(here.name);
      expect(here.ring, `${here.name} shows focus`).toBe(true);
      if (here.match) return;
    }
    throw new Error(`Never reached ${selector}: ${seen.join(', ')}`);
  };
  await focusOn('.targets [value="2"]');
  await page.keyboard.press('Enter');
  await focusOn('#wind');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await focusOn('#drop');
  await page.keyboard.press('Space');
  await expect(page.locator('#result')).toHaveText('Hit! 2nd floor.');
  await focusOn('summary');
  await page.keyboard.press('Enter');
  await focusOn('#gap');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#gap-out')).toHaveText('25 in');
  await focusOn('#units [value="metric"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('#gap-out')).toHaveText('64 cm');
});

// 200% and 400% zoom on a 1280 x 800 laptop. WCAG asks for no narrower.
for (const [width, height] of [
  [640, 400],
  [320, 200],
] as const) {
  test(`zoomed in to ${width} x ${height}: nothing is cut off sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const hash of ['#/?mode=gust', '#/?t=10', '#/odds', '#/math', '#/paper', '#/about']) {
      await page.goto(`./${hash}`);
      if (/math|paper|about/.test(hash))
        await expect(page.locator('main:visible h2').first()).toBeVisible();
      const over = await page.evaluate(() => {
        const wide = document.documentElement.clientWidth;
        return [...document.querySelectorAll('main:not([hidden]) *, footer *')]
          .filter((e) => !e.closest('.equation, .katex, svg') && e.getClientRects().length > 0)
          .filter((e) => e.getBoundingClientRect().right > wide + 1)
          .map((e) => `${e.tagName}#${e.id} ${e.textContent.slice(0, 30)}`);
      });
      expect(over, hash).toEqual([]);
    }
  });
}

test('footer controls are large enough and pass axe', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('footer .dedication')).toHaveText(
    'To the prick downstairs who never failed to issue a noise complaint. Fuck you.',
  );
  for (const control of await page.locator('footer :is(a, button)').all()) {
    expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  const { violations } = await new AxeBuilder({ page }).include('footer').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});
