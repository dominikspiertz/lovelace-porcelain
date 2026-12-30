import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

/**
 * Compares pictures. They depend on the fonts and the graphics of the computer that draws them, so
 * the browser always runs in the pinned container of docker-compose.yml, on every machine.
 */
export default defineConfig({
  ...base,
  // The same browser on the same system draws the same picture, so hardly any tolerance is needed. The
  // default one overlooks another radius of a white card on a light page.
  expect: { ...base.expect, toHaveScreenshot: { threshold: 0.02 } },
  projects: [
    { name: 'sign-in', testMatch: '**/*.setup.ts', use: devices['Desktop Chrome'] },
    {
      dependencies: ['sign-in'],
      name: 'visual',
      testMatch: '**/*.visual.ts',
      use: { ...devices['Desktop Chrome'], storageState: 'e2e/.auth/demo.json' },
    },
  ],
  // The browser is the same everywhere, so the name of the computer says nothing.
  snapshotPathTemplate: '{testDir}/visual/baselines/{arg}{ext}',
  use: {
    ...base.use,
    // The test home listens on this computer only. The container reaches it through this connection.
    connectOptions: { exposeNetwork: '<loopback>', wsEndpoint: 'ws://127.0.0.1:3124/' },
  },
})
