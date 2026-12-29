import { expect, test } from '@playwright/test'

/**
 * The test home lets a local browser in without a password. The other projects start with what the
 * browser has kept from here.
 */
test('signs in', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Favorites' })).toBeVisible()
  await page.context().storageState({ path: 'e2e/.auth/demo.json' })
})
