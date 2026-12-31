import type { Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { holdAnswers } from './fixtures/answers'
import { test } from './fixtures/test'

const entity = 'sensor.home_energy'

/**
 * The cards whose size is known before their figures are. A list of devices or rooms cannot know how
 * long it will be.
 */
const cards = [
  { element: 'porcelain-energy', entity },
  { element: 'porcelain-energy-history', entity },
  { element: 'porcelain-power', entity: 'sensor.home_power' },
  { element: 'porcelain-standby' },
  { element: 'porcelain-usage' },
]

const questions = ['history/history_during_period', 'recorder/statistics_during_period']

/**
 * A card has no role, so it is found by its element.
 */
const findCard = (page: Page, element: string): Locator => page.locator(`${element} ha-card`)

const measure = async (card: Locator): Promise<number | undefined> => {
  const box = await card.boundingBox()

  return box?.height
}

for (const { name, viewport } of [
  { name: 'a phone', viewport: { height: 844, width: 390 } },
  { name: 'a desktop', viewport: { height: 900, width: 1280 } },
]) {
  test.describe(`on ${name}`, () => {
    test.use({ viewport })

    for (const { element, entity: id } of cards) {
      test(`${element} keeps its size when its figures arrive`, async ({ dashboard, page }) => {
        const release = await holdAnswers(page, questions)
        await dashboard.openCards({ ...(id && { entity: id }), type: `custom:${element}` })
        const card = findCard(page, element)
        await expect(card).toHaveAttribute('aria-busy', 'true')
        await page.evaluate(() => document.fonts.ready)
        const before = await measure(card)

        release()

        await expect(card).not.toHaveAttribute('aria-busy')
        await expect.poll(() => measure(card)).toBe(before)
      })
    }
  })
}

test('lets another period be chosen while the figures are on their way', async ({
  dashboard,
  page,
}) => {
  await holdAnswers(page, questions)
  await dashboard.openCards({ type: 'custom:porcelain-usage' })

  await page.getByRole('button', { exact: true, name: 'Earlier period' }).click()

  await expect(page.getByRole('strong').filter({ hasText: 'Last week' })).toBeVisible()
})
