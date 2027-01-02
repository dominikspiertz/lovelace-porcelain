import type { Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { z } from 'zod/mini'
import { holdAnswers } from './fixtures/answers'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { weather } from './home-assistant/devices'

const entity = 'sensor.home_energy'

const cards = [
  { type: 'custom:porcelain-consumers' },
  { entity, type: 'custom:porcelain-energy' },
  { entity, type: 'custom:porcelain-energy-history' },
  { entity: 'sensor.home_power', type: 'custom:porcelain-power' },
  { by: 'device', type: 'custom:porcelain-ranking' },
  { by: 'room', type: 'custom:porcelain-ranking' },
  { type: 'custom:porcelain-standby' },
  { type: 'custom:porcelain-usage' },
  { entity: weather.entity, type: 'custom:porcelain-weather' },
]

const questions = [
  'history/history_during_period',
  'recorder/statistics_during_period',
  'weather/subscribe_forecast',
]

const settingsSchema = z.looseObject({ energy_sources: z.array(z.looseObject({})) })

/**
 * The energy settings with another price than the one that was charged so far. The test home has that
 * by itself only at some times of the day.
 */
const changePrice = (settings: unknown): unknown => {
  const { energy_sources: sources, ...others } = settingsSchema.parse(settings)

  return {
    ...others,
    energy_sources: sources.map(source => ({ ...source, number_energy_price: 0.2 })),
  }
}

/**
 * A card has no role, so it is found by its element.
 */
const findCard = (page: Page, type: string): Locator =>
  page.locator(`${type.replace('custom:', '')} ha-card`)

const measure = async (card: Locator): Promise<number | undefined> => {
  const box = await card.boundingBox()

  return box?.height
}

/**
 * A card asks for today in the time zone of the browser, and Home Assistant has figures of a day only
 * after its first full hour. So the browser stands where it is evening now, whenever the tests run.
 */
const findEveningZone = (): string => {
  const offset = ((18 - new Date().getUTCHours() + 36) % 24) - 12

  // Firefox refuses `Etc/GMT+0`.
  if (offset === 0) {
    return 'UTC'
  }

  // In these names the sign is the other way round.
  return `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`
}

test.use({ timezoneId: findEveningZone() })

for (const { name, viewport } of [
  { name: 'a phone', viewport: { height: 844, width: 390 } },
  { name: 'a desktop', viewport: { height: 900, width: 1280 } },
]) {
  test.describe(`on ${name}`, () => {
    test.use({ viewport })

    for (const config of cards) {
      const by = config.by ? ` by ${config.by}` : ''

      test(`${config.type}${by} keeps its size when its figures arrive`, async ({
        dashboard,
        page,
      }) => {
        const { release, wasAsked } = await holdAnswers(page, questions)
        await dashboard.openCards(config)
        const card = findCard(page, config.type)
        await expect(card).toHaveAttribute('aria-busy', 'true')
        await wasAsked
        await page.evaluate(() => document.fonts.ready)
        const before = await measure(card)

        release()

        await expect(card).not.toHaveAttribute('aria-busy')
        await expect.poll(() => measure(card)).toBe(before)
      })
    }

    for (const period of ['Day', 'Week', 'Month', 'Year']) {
      test(`keeps its size for the ${period} after the price has changed`, async ({
        dashboard,
        page,
      }) => {
        const { release, wasAsked } = await holdAnswers(page, questions, {
          'energy/get_prefs': changePrice,
        })
        await dashboard.openCards({ type: 'custom:porcelain-usage' })
        const card = findCard(page, 'custom:porcelain-usage')
        await page.getByRole('button', { exact: true, name: period }).click()
        await expect(card).toHaveAttribute('aria-busy', 'true')
        await wasAsked
        await page.evaluate(() => document.fonts.ready)
        const before = await measure(card)

        release()

        await expect(page.getByText('Price now', { exact: true })).toBeVisible()
        await expect.poll(() => measure(card)).toBe(before)
      })
    }
  })
}

test('lets another period be chosen while the figures are on their way', {
  tag: engineIndependent,
}, async ({ dashboard, page }) => {
  await holdAnswers(page, questions)
  await dashboard.openCards({ type: 'custom:porcelain-usage' })

  await page.getByRole('button', { exact: true, name: 'Earlier period' }).click()

  await expect(page.getByRole('strong').filter({ hasText: 'Last week' })).toBeVisible()
})
