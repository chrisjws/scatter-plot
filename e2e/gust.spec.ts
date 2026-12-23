import { expect, test, type Page } from '@playwright/test';

const HINT = 'Drop when the blue line is in the green band at the orange marker.';
const result = (page: Page) => page.locator('#result');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const line = (page: Page) => page.locator('#meter-line');

test.describe('with a controlled clock and reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await page.goto('./#/?t=2&mode=gust&seed=2');
    await page.clock.pauseAt(60_000);
  });

  test('a known drop time gives a known result, score and streak', async ({ page }) => {
    await expect(result(page)).toHaveText(HINT);
    await button(page, 'Drop it').click();
    await expect(result(page)).toHaveText(
      'Hit the 3rd floor rail. Wind averaged 22.2 mph on the way down.',
    );
    await expect(page.locator('#score')).toHaveText('Hits 0/1. Best streak 0');

    await button(page, 'Start wind').click();
    await page.clock.runFor(6000);
    await button(page, 'Pause wind').click();
    await button(page, 'Drop it').click();
    await expect(result(page)).toHaveText(
      /^Hit! 2nd floor\. Wind averaged 1[67]\.\d mph on the way down\.$/,
    );
    await expect(page.locator('#score')).toHaveText('Hits 1/2. Best streak 1');

    await page.reload();
    await expect(page.locator('#score')).toHaveText('Hits 1/2. Best streak 1');
    await expect(result(page)).toHaveText('');
    await button(page, '3rd').click();
    await expect(page.locator('#score')).toHaveText('');
  });

  test('the wind waits for Start, runs, and pauses', async ({ page }) => {
    const before = (await line(page).getAttribute('points')) ?? '';
    await page.clock.runFor(2000);
    await expect(line(page)).toHaveAttribute('points', before);
    await button(page, 'Start wind').click();
    await page.clock.runFor(2000);
    await expect(line(page)).not.toHaveAttribute('points', before);
    await button(page, 'Pause wind').click();
    const paused = (await line(page).getAttribute('points')) ?? '';
    await page.clock.runFor(2000);
    await expect(line(page)).toHaveAttribute('points', paused);
  });

  test('New wind changes the wind and the link', async ({ page }) => {
    const before = (await line(page).getAttribute('points')) ?? '';
    await button(page, 'New wind').click();
    await page.clock.runFor(1000);
    await expect(line(page)).not.toHaveAttribute('points', before);
    expect(page.url()).toMatch(/mode=gust.*seed=\d+/);
    expect(page.url()).not.toMatch(/seed=2$/);
  });
});

test('the wind holds still during a replay, then carries on', async ({ page }) => {
  await page.goto('./#/?t=2&mode=gust&seed=2');
  await button(page, 'Drop it').click();
  const held = (await line(page).getAttribute('points')) ?? '';
  await page.waitForTimeout(500);
  await expect(line(page)).toHaveAttribute('points', held);
  await expect(result(page)).toHaveText(/Wind averaged/, { timeout: 10_000 });
  await expect(line(page)).not.toHaveAttribute('points', held);
});

test('the scene does not jump when a result appears', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/?t=2&mode=gust&seed=2');
  const box = () => page.locator('#scene').boundingBox();
  await button(page, 'Drop it').click();
  await expect(result(page)).toHaveText(/Wind averaged/);
  const after = await box();
  await button(page, 'New wind').click();
  await expect(result(page)).toHaveText('');
  expect(await box()).toEqual(after);
});

test('switching modes swaps the controls and keeps the slider wind', async ({ page }) => {
  await page.goto('./#/?t=2&w=12.3');
  await button(page, 'Time the gust').click();
  await expect(page.locator('#wind')).toBeHidden();
  await expect(page.locator('#meter')).toBeVisible();
  await expect(button(page, 'Aim for me')).toBeHidden();
  await button(page, 'Steady wind').click();
  await expect(page.locator('#wind-out')).toHaveText('12.3 mph');
  await expect(button(page, 'Pause wind')).toBeHidden();
});

test('no window: Drop is off until the gap is fixed', async ({ page }) => {
  await page.goto('./#/?t=2&g=3&mode=gust');
  await expect(result(page)).toHaveText(
    'No steady wind can reach the 2nd floor with this log and gap.',
  );
  await expect(button(page, 'Drop it')).toBeDisabled();
  await page.getByRole('button', { name: /^Use a \d+ in gap$/ }).click();
  await expect(button(page, 'Drop it')).toBeEnabled();
  await expect(line(page)).toHaveAttribute('points', /\d/);
});

test('the 10-floor gust takes its time', async ({ page }) => {
  await page.goto('./#/?t=10&mode=gust');
  await expect(page.locator('#meter-travel')).toHaveText(
    'Gusts take 66 s to get here. Get comfortable.',
  );
});

test('works with storage blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/?t=2&mode=gust&seed=2');
  await button(page, 'Drop it').click();
  await expect(page.locator('#score')).toHaveText('Hits 0/1. Best streak 0');
});
