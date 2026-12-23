import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { REPO_NAME } from './repo.config.ts';

const PORT = 4173;
const baseURL = `http://localhost:${PORT}/${REPO_NAME}/`;

// macOS may block an unknown Firefox build from writing to ~/Library, which stops it launching.
// Give it a throwaway home folder inside node_modules instead.
const firefoxHome = fileURLToPath(new URL('./node_modules/.cache/firefox-home', import.meta.url));
mkdirSync(firefoxHome, { recursive: true });

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        launchOptions: {
          env: { ...process.env, HOME: firefoxHome, CFFIXED_USER_HOME: firefoxHome },
        },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // Safari's engine with an iPhone's screen, touch and user agent. Not a real iPhone.
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: baseURL,
  },
});
