import { defineConfig, devices } from '@playwright/test'

const signedInState = 'e2e/.auth/demo.json'
const baseUrl = process.env.HOME_ASSISTANT_URL ?? 'http://127.0.0.1:8124'

/**
 * The tests in e2e/ against the Home Assistant of docker-compose.yml.
 */
export default defineConfig({
  expect: { timeout: 15_000 },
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
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], storageState: signedInState },
    },
    {
      dependencies: ['sign-in'],
      name: 'webkit',
      use: { ...devices['Desktop Safari'], storageState: signedInState },
    },
    {
      dependencies: ['sign-in'],
      name: 'iphone',
      use: { ...devices['iPhone 17'], storageState: signedInState },
    },
  ],
  reporter: [['list'], ['html', { open: 'never' }]],
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  // The editors of Home Assistant load slowly in WebKit.
  timeout: 60_000,
  use: { baseURL: baseUrl, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  // All tests share one Home Assistant, more at a time only makes each of them slower.
  workers: process.env.CI ? 1 : 3,
})
