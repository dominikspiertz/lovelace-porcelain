import { expect } from '@playwright/test'
import { test } from '../fixtures/test'
import { devices } from '../home-assistant/devices'

const { colorLamp, plug, unavailableLamp, whiteLamp } = devices
const type = 'custom:porcelain-tile'

// Tall enough that no card lies under the header of the page.
test.use({ viewport: { height: 1500, width: 1280 } })

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, { lock: [colorLamp.entity, plug.entity, whiteLamp.entity] }, () => {
    test.use({ colorScheme })

    test('every view of a device', async ({ dashboard, homeAssistant, page }) => {
      await homeAssistant.turnOff(plug.entity)
      await homeAssistant.turnOn(colorLamp.entity, { brightness_pct: 70, hs_color: [280, 100] })

      await homeAssistant.turnOn(whiteLamp.entity, {
        brightness_pct: 70,
        color_temp_kelvin: 2700,
      })

      await dashboard.openCards(
        { entity: plug.entity, type, view: 'switch' },
        { entity: whiteLamp.entity, type, view: 'switch' },
        { entity: whiteLamp.entity, type, view: 'slider' },
        { entity: unavailableLamp.entity, type, view: 'switch' },
        { entity: whiteLamp.entity, type, view: 'dial' },
        { entity: colorLamp.entity, type, view: 'dial' }
      )

      await expect(page.getByRole('slider', { name: 'Brightness' })).toBeVisible()
      await expect(page.getByRole('slider', { name: 'Color' })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)

      // A section has no role and no name, so it is found by its element.
      await expect(page.locator('hui-section')).toHaveScreenshot(`views-${colorScheme}.png`)
    })
  })
}
