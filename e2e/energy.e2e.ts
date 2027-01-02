import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { plug } = devices

test.beforeEach(async ({ dashboard }) => {
  await dashboard.openHome()
})

test('leads from the power on Home to the Energy view', { tag: engineIndependent }, async ({
  dashboard,
  page,
}) => {
  await page.getByRole('button', { name: /Power now/u }).click()

  await expect(page).toHaveURL(new RegExp(`/${dashboard.path}/energy$`, 'u'))
})

test.describe('the Energy view', () => {
  test.beforeEach(async ({ dashboard, page }) => {
    await page.goto(`/${dashboard.path}/energy`)
    // The running week has no complete hour just after midnight on its first day, the one before
    // always has all of them.
    await page.getByRole('button', { exact: true, name: 'Earlier period' }).click()
  })

  test('shows what the week used and cost, from the statistics', async ({ page }) => {
    // A cost that Home Assistant has not recorded would be left out.
    await expect(
      page
        .locator('porcelain-usage')
        .getByText(/€\s?\d|\d\s?€/u)
        .first()
    ).toBeVisible()
  })

  test('names the same period above every ranking', { tag: engineIndependent }, async ({
    page,
  }) => {
    await expect(page.getByRole('button', { name: /kWh/u }).first()).toBeVisible()

    await page.getByRole('button', { exact: true, name: 'Month' }).click()

    // A heading has no role for the period beside it, so it is found by its element.
    await expect(page.locator('porcelain-heading').getByText('This month')).toHaveCount(2)
  })

  test('opens the details of a device in the ranking', { tag: engineIndependent }, async ({
    page,
  }) => {
    await page
      .locator('porcelain-ranking')
      .getByRole('button', { name: new RegExp(plug.name, 'u') })
      .click()

    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('estimates what always runs', { tag: engineIndependent }, async ({ page }) => {
    await expect(page.getByText('Cost a year', { exact: true })).toBeVisible()
  })

  test('leads to the energy settings to change the price', { tag: engineIndependent }, async ({
    page,
  }) => {
    await page.getByRole('button', { name: /Price/u }).click()
    await page.getByRole('button', { name: /Change/u }).click()

    await expect(page).toHaveURL(/\/config\/energy\/electricity/u)
  })

  for (const { name, viewport } of [
    { name: 'a phone', viewport: { height: 844, width: 390 } },
    { name: 'a desktop', viewport: { height: 900, width: 1280 } },
  ]) {
    test.describe(`on ${name}`, () => {
      test.use({ viewport })

      test('does not scroll sideways', async ({ page }) => {
        await expect(page.getByText('Cost a year', { exact: true })).toBeVisible()

        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
          )
          .toBe(0)
      })
    })
  }
})
