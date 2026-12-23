import { defineConfig, devices } from '@playwright/test';
import { REPO_NAME } from './repo.config.ts';

const PORT = 4173;
const baseURL = `http://localhost:${PORT}/${REPO_NAME}/`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: baseURL,
  },
});
