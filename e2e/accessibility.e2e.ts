import { expect } from '@playwright/test'
import { test } from './fixtures/test'
import { devices, weather } from './home-assistant/devices'

const { colorLamp, plug, unavailableLamp, whiteLamp } = devices
const type = 'custom:porcelain-tile'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`has no known fault in ${colorScheme}`, () => {
    test.use({ colorScheme })

    test('on Home', async ({ dashboard, findFaults, page }) => {
      await dashboard.openHome({
        device_views: [
          { entity: colorLamp.entity, view: 'dial' },
          { entity: whiteLamp.entity, view: 'slider' },
        ],
      })
      // Stands at the end of the page and is drawn last.
      await page.getByRole('table').waitFor()

      expect(await findFaults()).toEqual([])
    })

    test('on the Energy view', async ({ dashboard, findFaults, page }) => {
      await dashboard.openHome()
      await page.goto(`/${dashboard.path}/energy`)
      // The week before, which always has readings.
      await page.getByRole('button', { exact: true, name: 'Earlier period' }).click()
      // Come last, with the statistics.
      await page.getByText('Cost a year', { exact: true }).waitFor()
      await page.locator('porcelain-ranking').getByText('Not measured').waitFor()

      expect(await findFaults()).toEqual([])
    })

    test('in every view of a device', async ({ dashboard, findFaults, page }) => {
      await dashboard.openCards(
        { entity: plug.entity, type, view: 'switch' },
        { entity: whiteLamp.entity, type, view: 'slider' },
        { entity: whiteLamp.entity, type, view: 'dial' },
        { entity: colorLamp.entity, type, view: 'dial' },
        { entity: unavailableLamp.entity, type },
        { entity: unavailableLamp.entity, type, view: 'dial' }
      )
      await page.getByRole('slider', { name: 'Color' }).waitFor()
      await page.getByRole('slider', { name: 'Brightness' }).waitFor()

      expect(await findFaults()).toEqual([])
    })

    test('in every view of the weather', async ({ dashboard, findFaults, page }) => {
      await dashboard.openCards(
        { entity: weather.entity, type: 'custom:porcelain-weather', view: 'today' },
        { entity: weather.entity, type: 'custom:porcelain-weather', view: 'week' }
      )
      // Come last, with the forecasts.
      await page.locator('porcelain-hours').getByText('Now', { exact: true }).waitFor()
      await page.getByText('Today', { exact: true }).nth(1).waitFor()

      expect(await findFaults()).toEqual([])
    })

    test('in the editor of a card', async ({ cardEditor, dashboard, findFaults }) => {
      await dashboard.openCards({ entity: whiteLamp.entity, type, view: 'slider' })
      await dashboard.startEditing()
      await cardEditor.open()

      expect(await findFaults('hui-dialog-edit-card')).toEqual([])
    })

    test('in the options of Home', async ({ dashboard, findFaults, homeOptions }) => {
      await dashboard.openHome({ device_views: [{ entity: plug.entity, view: 'dial' }] })
      await homeOptions.open()

      expect(await findFaults('dialog-dashboard-strategy-editor')).toEqual([])
    })
  })
}
