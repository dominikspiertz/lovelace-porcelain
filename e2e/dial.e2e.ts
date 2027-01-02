import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { colorLamp, unavailableLamp, whiteLamp } = devices
const type = 'custom:porcelain-dial'

test.describe('of a white lamp', { lock: whiteLamp.entity }, () => {
  test.beforeEach(async ({ dashboard, homeAssistant, page }) => {
    await homeAssistant.turnOn(whiteLamp.entity, { brightness_pct: 50, color_temp_kelvin: 4000 })
    await dashboard.openCards({ entity: whiteLamp.entity, type })
    await expect(page.getByRole('slider', { name: 'Warmth' })).toHaveAttribute(
      'aria-valuetext',
      '4000 Kelvin'
    )
  })

  test('sets the warmth where the ring is dragged to', async ({ homeAssistant, page }) => {
    const ring = page.getByRole('slider', { name: 'Warmth' })
    const { height = 0, width = 0 } = (await ring.boundingBox()) ?? {}
    // The ticks stand just inside the edge.
    const edge = width * 0.04

    await ring.dragTo(ring, {
      sourcePosition: { x: width / 2, y: edge },
      steps: 10,
      targetPosition: { x: width - edge, y: height / 2 },
    })

    // A quarter turn from the middle of 4000 to 2200, over a ring that is open below.
    await expect
      .poll(() => homeAssistant.readState(whiteLamp.entity))
      .toMatchObject({ color_temp_kelvin: 2500 })
  })

  test('sets the glow with the keyboard', async ({ homeAssistant, page }) => {
    await page.getByRole('button', { exact: true, name: 'Glow' }).click()
    const dial = page.getByRole('slider', { name: 'Glow' })
    await expect(dial).toHaveAttribute('aria-valuetext', '50 Percent')

    await dial.press('End')

    await expect
      .poll(() => homeAssistant.readState(whiteLamp.entity))
      .toMatchObject({ brightness: 255 })
  })

  test('turns the lamp off', async ({ homeAssistant, page }) => {
    await page.getByRole('switch', { name: whiteLamp.name }).click()

    await expect
      .poll(() => homeAssistant.readState(whiteLamp.entity))
      .toMatchObject({ state: 'off' })
  })

  test('colors its scale from cold to warm', async ({ page }) => {
    // A tick has no role and no name, so it is found by its element.
    const ticks = page.getByRole('slider', { name: 'Warmth' }).locator('line')

    // The made-up lamps reach from 2200 to 4000 Kelvin.
    await expect(ticks.first()).toHaveCSS('stroke', 'rgb(255, 206, 166)')
    await expect(ticks.last()).toHaveCSS('stroke', 'rgb(255, 146, 39)')
  })
})

test.describe('of a lamp with color', { lock: colorLamp.entity }, () => {
  test.beforeEach(async ({ dashboard, homeAssistant, page }) => {
    await homeAssistant.turnOn(colorLamp.entity, { hs_color: [280, 100] })
    await dashboard.openCards({ entity: colorLamp.entity, type })
    await expect(page.getByRole('slider', { name: 'Color' })).toHaveAttribute(
      'aria-valuetext',
      '280°'
    )
  })

  test('sets its color', async ({ homeAssistant, page }) => {
    await page.getByRole('slider', { name: 'Color' }).press('Home')

    await expect
      .poll(() => homeAssistant.readState(colorLamp.entity))
      .toMatchObject({ hs_color: [0, 100] })
  })

  test('turns white', async ({ homeAssistant, page }) => {
    const white = page.getByRole('button', { exact: true, name: 'White' })

    await white.click()

    await expect(white).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('slider', { name: 'Color' })).toHaveAttribute(
      'aria-valuetext',
      'White'
    )
    await expect
      .poll(() => homeAssistant.readState(colorLamp.entity))
      .toMatchObject({ color_mode: 'color_temp', color_temp_kelvin: 4000 })
  })

  test('has room for the white button on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ height: 812, width: 375 })
    const white = page.getByRole('button', { exact: true, name: 'White' })
    // A tick has no role and no name, so it is found by its element.
    const ticks = page.getByRole('slider', { name: 'Color' }).locator('line')

    const button = await white.boundingBox()
    const tops = await ticks.evaluateAll(lines =>
      lines.map(line => line.getBoundingClientRect().top)
    )

    expect(button?.width).toBeGreaterThanOrEqual(44)
    expect(button?.height).toBeGreaterThanOrEqual(44)
    expect((button?.y ?? 0) + (button?.height ?? 0)).toBeLessThanOrEqual(Math.min(...tops))
  })
})

test('shows no value of an unavailable lamp', { tag: engineIndependent }, async ({
  dashboard,
  page,
}) => {
  await dashboard.openCards({ entity: unavailableLamp.entity, type })

  const dial = page.getByRole('slider', { name: 'Warmth' })
  await expect(dial).toBeDisabled()
  await expect(dial).toHaveAttribute('aria-valuetext', 'Unavailable')
})
