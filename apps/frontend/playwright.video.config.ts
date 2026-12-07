import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({
  ...base,
  globalSetup: './tests/support/warm-video-routes.ts',
  testMatch: /((teleconsultation-preparation)|(video-.*))\.spec\.ts/,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    ...base.webServer,
    command: 'yarn dev --webpack --hostname 127.0.0.1 --port 3400',
  },
})
