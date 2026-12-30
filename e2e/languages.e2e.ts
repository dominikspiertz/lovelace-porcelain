import { expect } from '@playwright/test'
import { test } from './fixtures/test'

/**
 * Home Assistant takes the language from the browser, as long as nobody has chosen one in the
 * profile. So every test can have its own, also beside others.
 */
for (const { heading, locale } of [
  { heading: 'Needs attention', locale: 'en-GB' },
  { heading: 'Braucht Aufmerksamkeit', locale: 'de-DE' },
]) {
  test.describe(`with a browser in ${locale}`, () => {
    test.use({ locale })

    test('shows Home in that language', async ({ dashboard, page }) => {
      await dashboard.openHome()

      await expect(page.getByRole('heading', { exact: true, name: heading })).toBeVisible()
    })
  })
}
