import { expect, test } from '@playwright/test';

test('shows the live 3rd floor window with no errors or third-party requests', async ({
  page,
  baseURL,
}) => {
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

  await page.goto('./');
  await expect(page.locator('#window')).toContainText('10.1 to 15.3 mph');

  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  const response = await page.request.get(new URL(icon ?? '', page.url()).href);
  expect(response.headers()['content-type']).toContain('image/svg+xml');

  expect(problems).toEqual([]);
});
