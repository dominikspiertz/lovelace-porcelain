import { expect, test } from '@playwright/test'

/**
 * The test home lets a local browser in without a password. The other projects start with what the
 * browser has kept from here.
 */
test('signs in', async ({ page }) => {
  await page.goto('/')

  // The first start of Home Assistant in CI takes longer than any later one.
  await expect(page.getByRole('heading', { name: 'Favorites' })).toBeVisible({
    timeout: process.env.CI ? 120_000 : undefined,
  })
  await page.context().storageState({ path: 'e2e/.auth/demo.json' })
})
