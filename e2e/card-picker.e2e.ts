import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { colorLamp, dimLamp, plainLamp, plug, sensor, unavailableLamp, whiteLamp } = devices

test.beforeEach(async ({ cardPicker, dashboard }) => {
  await dashboard.openCards()
  await dashboard.startEditing()
  await cardPicker.open()
})

for (const device of [whiteLamp, colorLamp, unavailableLamp]) {
  test(`offers every view for the ${device.name}`, { tag: engineIndependent }, async ({
    cardPicker,
  }) => {
    await cardPicker.chooseEntity(device)

    await expect(cardPicker.findSuggestion('Porcelain Tile - Switch')).toBeVisible()
    await expect(cardPicker.findSuggestion('Porcelain Tile - Slider')).toBeVisible()
    await expect(cardPicker.findSuggestion('Porcelain Tile - Dial')).toBeVisible()
    await expect(cardPicker.suggestions).toHaveCount(3)
  })
}

test('offers no dial for a lamp that can only be dimmed', { tag: engineIndependent }, async ({
  cardPicker,
}) => {
  await cardPicker.chooseEntity(dimLamp)

  await expect(cardPicker.findSuggestion('Porcelain Tile - Switch')).toBeVisible()
  await expect(cardPicker.findSuggestion('Porcelain Tile - Slider')).toBeVisible()
  await expect(cardPicker.suggestions).toHaveCount(2)
})

for (const device of [plainLamp, plug]) {
  test(`offers only the switch for the ${device.name}`, { tag: engineIndependent }, async ({
    cardPicker,
  }) => {
    await cardPicker.chooseEntity(device)

    // A single one does not say which view it is.
    await expect(cardPicker.findSuggestion('Porcelain Tile')).toBeVisible()
    await expect(cardPicker.suggestions).toHaveCount(1)
  })
}

test('offers nothing for a sensor', { tag: engineIndependent }, async ({ cardPicker }) => {
  await cardPicker.chooseEntity(sensor)

  await expect(cardPicker.suggestions).toHaveCount(0)
})

for (const { control, device, suggestion, tag, view } of [
  {
    control: { name: whiteLamp.name, role: 'switch' },
    device: whiteLamp,
    suggestion: 'Porcelain Tile - Switch',
    tag: engineIndependent,
    view: 'switch',
  },
  {
    control: { name: 'Brightness', role: 'slider' },
    device: whiteLamp,
    suggestion: 'Porcelain Tile - Slider',
    tag: engineIndependent,
    view: 'slider',
  },
  {
    control: { name: 'Warmth', role: 'slider' },
    device: whiteLamp,
    suggestion: 'Porcelain Tile - Dial',
    tag: undefined,
    view: 'dial',
  },
  {
    control: { name: plug.name, role: 'switch' },
    device: plug,
    suggestion: 'Porcelain Tile',
    tag: engineIndependent,
    view: 'switch',
  },
] as const) {
  test(`adds the ${device.name} as ${view}`, { tag }, async ({ cardPicker, dashboard, page }) => {
    await cardPicker.chooseEntity(device)

    await cardPicker.findSuggestion(suggestion).click()

    await expect
      .poll(() => dashboard.readCards())
      .toEqual([{ entity: device.entity, type: 'custom:porcelain-tile', view }])
    await dashboard.stopEditing()
    await page.reload()
    await expect(page.getByRole(control.role, { name: control.name })).toBeVisible()
  })
}
