import { expect } from '@playwright/test'
import { languages } from '../src/shared/i18n/i18n'
import { findMissingCharacters } from './fixtures/find-missing-characters'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices, weather } from './home-assistant/devices'

const { colorLamp, plainLamp, plug, whiteLamp } = devices

/**
 * Every view beside each other.
 */
const deviceViews = [
  { entity: whiteLamp.entity, view: 'dial' },
  { entity: colorLamp.entity, view: 'dial' },
  { entity: plainLamp.entity, view: 'switch' },
  { entity: plug.entity, view: 'switch' },
]

const cards = [
  { type: 'custom:porcelain-attention' },
  { type: 'custom:porcelain-climate' },
  { type: 'custom:porcelain-consumers' },
  { type: 'custom:porcelain-devices' },
  { entity: 'sensor.home_energy', type: 'custom:porcelain-energy' },
  { entity: 'sensor.home_energy', type: 'custom:porcelain-energy-history' },
  { type: 'custom:porcelain-greeting' },
  { entity: 'sensor.home_power', type: 'custom:porcelain-power' },
  { by: 'room', type: 'custom:porcelain-ranking' },
  { by: 'device', type: 'custom:porcelain-ranking' },
  { type: 'custom:porcelain-rooms' },
  { type: 'custom:porcelain-standby' },
  { type: 'custom:porcelain-usage' },
  { entity: weather.entity, type: 'custom:porcelain-weather', view: 'today' },
  { entity: weather.entity, type: 'custom:porcelain-weather', view: 'week' },
]

for (const [code, texts] of Object.entries(languages)) {
  test.describe(`in ${code}`, () => {
    test.use({ locale: code })

    test('fits Home', async ({ dashboard, findMisfits, page }) => {
      await dashboard.openHome({ device_views: deviceViews })
      await expect(page.getByRole('heading', { exact: true, name: texts.attention })).toBeVisible()
      await expect(page.getByRole('slider', { name: texts.warmth })).toBeVisible()
      await expect(page.getByText(texts.yesterday, { exact: true })).toBeVisible()

      expect(await findMisfits()).toEqual([])
    })

    test('fits the energy page', async ({ dashboard, findMisfits, page }) => {
      await dashboard.openHome()
      await page.goto(`/${dashboard.path}/energy`)
      // The week before, which always has readings.
      await page.getByRole('button', { exact: true, name: texts.previousPeriod }).click()
      await expect(page.getByText(texts.costYear, { exact: true })).toBeVisible()
      await expect(page.locator('porcelain-ranking').getByText(texts.notMeasured)).toBeVisible()
      // The prices per meter and the way to the settings are only there once opened.
      await page.getByRole('button', { name: texts.price }).click()
      await expect(page.getByRole('button', { name: texts.changeSettings })).toBeVisible()

      expect(await findMisfits()).toEqual([])
    })

    test('fits the climate page', async ({ dashboard, findMisfits, page }) => {
      await dashboard.openHome()
      await page.goto(`/${dashboard.path}/climate`)
      await expect(page.getByRole('button', { exact: true, name: texts.month })).toBeVisible()
      await expect(page.getByText(texts.lowestHighest, { exact: true }).first()).toBeVisible()

      expect(await findMisfits()).toEqual([])
    })

    test('fits every card', async ({ dashboard, findMisfits, page }) => {
      await dashboard.openCards(...cards)
      await expect(page.getByText(texts.lowestHighest, { exact: true }).first()).toBeVisible()
      await expect(page.getByText(texts.yesterday, { exact: true })).toBeVisible()
      await expect(page.getByText(texts.powerNow, { exact: true })).toBeVisible()
      // Other cards say "now" as well, so the one of the hours is found by its element.
      await expect(
        page.locator('porcelain-hours').getByText(texts.nowShort, { exact: true })
      ).toBeVisible()
      await expect(page.getByText(texts.nowAndNextDays, { exact: true })).toBeVisible()

      expect(await findMisfits()).toEqual([])
    })

    test('fits the options of Home', async ({ dashboard, findMisfits, homeOptions }) => {
      await dashboard.openHome({ device_views: [{ entity: whiteLamp.entity, view: 'dial' }] })

      await homeOptions.open()

      await expect(homeOptions.findRow(whiteLamp.name)).toContainText(texts.viewDial)
      expect(await findMisfits()).toEqual([])
    })

    test('changes the view of all lamps', { tag: engineIndependent }, async ({
      dashboard,
      homeOptions,
      page,
    }) => {
      await dashboard.openHome()
      await homeOptions.open()

      await homeOptions.chooseLightView(texts.viewDial)
      await homeOptions.save()

      await expect.poll(() => dashboard.readHomeOptions()).toMatchObject({ light_view: 'dial' })
      await page.reload()
      await expect(
        dashboard.findRoom(whiteLamp.room).getByRole('slider', { name: texts.warmth })
      ).toBeVisible()
    })

    test('switches a device', { lock: plug.entity, tag: engineIndependent }, async ({
      dashboard,
      homeAssistant,
      page,
    }) => {
      await homeAssistant.turnOff(plug.entity)
      await dashboard.openHome({ device_views: deviceViews })

      await page.getByRole('switch', { name: plug.name }).click()

      await expect.poll(() => homeAssistant.readState(plug.entity)).toMatchObject({ state: 'on' })
    })

    test('has every character in its font', async ({ dashboard, page }) => {
      await dashboard.openHome()
      await expect(page.getByRole('heading', { exact: true, name: texts.attention })).toBeVisible()

      expect(await findMissingCharacters(page, Object.values(texts).join(''))).toEqual([])
    })
  })
}
