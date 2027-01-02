import { defineConfig, devices } from '@playwright/test'
import { engineIndependent } from './e2e/fixtures/tags'

const signedInState = 'e2e/.auth/demo.json'
const baseUrl = process.env.HOME_ASSISTANT_URL ?? 'http://127.0.0.1:8124'

// Only Chromium runs what cannot depend on the browser.
const onlyWhatDependsOnTheBrowser = new RegExp(engineIndependent, 'u')

// A computer and a phone are enough for the length of a text and the characters of a font.
const languages = '**/languages.e2e.ts'

/**
 * The tests in e2e/ against the Home Assistant of docker-compose.yml.
 */
export default defineConfig({
  // A CI runner is slow, above all on arm64 with two jobs at once.
  expect: { timeout: process.env.CI ? 60_000 : 15_000 },
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  projects: [
    { name: 'sign-in', testMatch: '**/*.setup.ts', use: devices['Desktop Chrome'] },
    {
      dependencies: ['sign-in'],
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: signedInState },
    },
    {
      dependencies: ['sign-in'],
      grepInvert: onlyWhatDependsOnTheBrowser,
      name: 'firefox',
      testIgnore: languages,
      use: { ...devices['Desktop Firefox'], storageState: signedInState },
    },
    {
      dependencies: ['sign-in'],
      grepInvert: onlyWhatDependsOnTheBrowser,
      name: 'webkit',
      testIgnore: languages,
      use: { ...devices['Desktop Safari'], storageState: signedInState },
    },
    {
      dependencies: ['sign-in'],
      grepInvert: onlyWhatDependsOnTheBrowser,
      name: 'iphone',
      use: { ...devices['iPhone 17'], storageState: signedInState },
    },
  ],
  reporter: [['list'], ['html', { open: 'never' }]],
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  // The editors of Home Assistant load slowly in WebKit.
  timeout: process.env.CI ? 180_000 : 60_000,
  use: { baseURL: baseUrl, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  // All tests share one Home Assistant, more at a time only makes each of them slower.
  workers: process.env.CI ? 1 : 3,
})
