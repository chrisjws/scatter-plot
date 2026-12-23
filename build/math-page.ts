import { readFileSync } from 'node:fs';
import katex from 'katex';
import type { Plugin } from 'vite';

/**
 * Typesets `\( inline \)` and `\[ display \]` TeX as static HTML, plus hidden MathML for screen
 * readers.
 */
export function renderMath(source: string): string {
  const render = (tex: string, displayMode: boolean) =>
    katex
      .renderToString(tex.trim(), { displayMode, output: 'htmlAndMathml', throwOnError: true })
      .replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');
  return source
    .replace(
      /\\\[([\s\S]+?)\\\]/g,
      (_, tex: string) => `<div class="equation" tabindex="0">${render(tex, true)}</div>`,
    )
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, tex: string) => render(tex, false));
}

/** Loads `.mathpage` files as HTML strings with the math already typeset, so none runs in the browser. */
export function mathPages(): Plugin {
  return {
    name: 'math-pages',
    enforce: 'pre',
    transform(code, id) {
      // Every supported browser takes woff2, so leave KaTeX's older font formats out of the build.
      if (!id.includes('katex.min.css')) return null;
      return code.replace(/,url\([^)]+\.(?:woff|ttf)\) format\("[a-z]+"\)/g, '');
    },
    load(id) {
      if (!id.endsWith('.mathpage')) return null;
      this.addWatchFile(id);
      return `export default ${JSON.stringify(renderMath(readFileSync(id, 'utf8')))};`;
    },
  };
}
