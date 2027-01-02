import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { dimLamp, plainLamp, plug, sensor, unavailableLamp } = devices
const type = 'custom:porcelain-tile'

for (const { device, tag } of [
  { device: plug, tag: undefined },
  { device: plainLamp, tag: engineIndependent },
]) {
  test(`switches the ${device.name}`, { lock: device.entity, tag }, async ({
    dashboard,
    homeAssistant,
    page,
  }) => {
    await homeAssistant.turnOff(device.entity)
    await dashboard.openCards({ entity: device.entity, type })
    const control = page.getByRole('switch', { name: device.name })
    await expect(control).not.toBeChecked()

    await control.click()

    await expect(control).toBeChecked()
    await expect.poll(() => homeAssistant.readState(device.entity)).toMatchObject({ state: 'on' })
  })
}

test('dims a lamp with the slider', { lock: dimLamp.entity }, async ({
  dashboard,
  homeAssistant,
  page,
}) => {
  await homeAssistant.turnOn(dimLamp.entity, { brightness_pct: 40 })
  await dashboard.openCards({ entity: dimLamp.entity, type, view: 'slider' })
  const slider = page.getByRole('slider', { name: 'Brightness' })
  await expect(slider).toHaveAttribute('aria-valuenow', '40')

  // The middle of the slider.
  await slider.click()

  await expect(slider).toHaveAttribute('aria-valuenow', /^5[01]$/u)
  await expect
    .poll(async () => (await homeAssistant.readState(dimLamp.entity)).brightness)
    .toBeCloseTo(128, -1)
})

test('shows a reading without anything to switch', async ({ dashboard, page }) => {
  await dashboard.openCards({ entity: sensor.entity, type })

  await expect(page.getByRole('button', { name: sensor.name })).toContainText(/\d\s°C/u)
  await expect(page.getByRole('switch')).toHaveCount(0)
})

test('says that a lamp is unavailable and offers no switch', { tag: engineIndependent }, async ({
  dashboard,
  page,
}) => {
  await dashboard.openCards({ entity: unavailableLamp.entity, type })

  await expect(page.getByRole('button', { name: unavailableLamp.name })).toContainText(
    'Unavailable'
  )
  await expect(page.getByRole('switch')).toHaveCount(0)
})
