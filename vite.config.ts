import { defineConfig } from 'vitest/config';
import { REPO_NAME } from './repo.config.ts';

export default defineConfig(({ command, isPreview }) => ({
  // `vite preview` serves the built files, so it needs the same base as the build.
  base: command === 'build' || isPreview === true ? `/${REPO_NAME}/` : '/',
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: ['src/physics/**/*.ts'],
      thresholds: { lines: 95 },
    },
  },
}));
