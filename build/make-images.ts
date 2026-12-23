/**
 * Redraws the link preview, the home screen icon and the README screenshot from the built site.
 * Run with `npm run images` after a change to the artwork, and commit the results.
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const root = new URL('../', import.meta.url);
const out = (path: string) => new URL(path, root).pathname;
const font = readFileSync(new URL('public/fonts/patrick-hand-latin.woff2', root), 'base64');

const server = await preview({ preview: { port: 4199, strictPort: true } });
const site = server.resolvedUrls?.local[0];
if (!site) throw new Error('No preview server');
const browser = await chromium.launch();

// Reduced motion shows the finished drop at once.
const app = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
await app.goto(`${site}#/?t=3&g=24&w=36`);
await app.locator('#drop').click();
await app.getByText('Hit! 3rd floor.').waitFor();
await app.evaluate(() => document.fonts.ready);
await app.screenshot({ path: out('docs/screenshot.png') });
const scene = await app.locator('#scene').innerHTML();
const css = readFileSync(new URL('src/style.css', root), 'utf8').replace(
  /@font-face \{[^}]+\}/,
  '',
);

const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(`<style>${css}
  @font-face { font-family: 'Patrick Hand'; src: url(data:font/woff2;base64,${font}); }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; }
  h1, .tag { position: absolute; left: 70px; font-family: 'Patrick Hand'; }
  h1 { top: 190px; font-size: 104px; line-height: 0.95; }
  .tag { top: 410px; width: 420px; font-size: 38px; line-height: 1.15; color: var(--muted); }
  #scene { position: absolute; inset: 46px 10px auto auto; width: 690px; height: 538px; }
</style>
<h1>Balcony<br>Drop</h1><p class="tag">You supply the log. The wind handles delivery.</p>
<svg id="scene" viewBox="30 0 318 248">${scene}</svg>`);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: out('public/social.png') });

// iOS rounds the corners and dislikes transparency, so the icon gets a plain background.
const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
await icon.setContent(
  `<style>body { margin: 0; background: #fff }</style>${readFileSync(new URL('public/favicon.svg', root), 'utf8').replace('<svg', '<svg width="180" height="180"')}`,
);
await icon.screenshot({ path: out('public/apple-touch-icon.png') });

await browser.close();
await server.close();
