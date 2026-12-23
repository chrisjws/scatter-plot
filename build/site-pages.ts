import type { Plugin } from 'vite';
import { REPO_URL, SITE_URL } from '../repo.config.ts';

/** GitHub Pages shows this for any unknown address, at any depth, so its links include the base. */
const notFoundPage = (base: string): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta name="robots" content="noindex" />
    <title>Missed | Balcony Drop</title>
    <script>
      location.replace('${base}' + location.hash);
    </script>
    <noscript><meta http-equiv="refresh" content="0; url=${base}" /></noscript>
  </head>
  <body style="font-family: system-ui, sans-serif; text-align: center; padding: 20vh 16px">
    <h1>Missed.</h1>
    <p>There is no balcony at this address. <a href="${base}">Back to the one that exists</a>.</p>
  </body>
</html>
`;

/** Fills in the site's own addresses in index.html, and adds 404.html to the build. */
export function sitePages(): Plugin {
  let base = '/';
  return {
    name: 'site-pages',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replaceAll('%SITE_URL%', SITE_URL).replaceAll('%REPO_URL%', REPO_URL),
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '404.html', source: notFoundPage(base) });
    },
  };
}
