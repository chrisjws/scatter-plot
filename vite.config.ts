import { defineConfig } from 'vitest/config';
import { mathPages } from './build/math-page.ts';
import { sitePages } from './build/site-pages.ts';
import { REPO_NAME } from './repo.config.ts';

export default defineConfig(({ command, isPreview }) => ({
  // `vite preview` serves the built files, so it needs the same base as the build.
  base: command === 'build' || isPreview === true ? `/${REPO_NAME}/` : '/',
  plugins: [mathPages(), sitePages()],
  // Test reports are not part of the app, so writing them should not reload the page.
  server: {
    watch: { ignored: ['**/coverage/**', '**/test-results/**', '**/playwright-report/**'] },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: ['src/physics/**/*.ts'],
      thresholds: { lines: 95 },
    },
  },
}));
