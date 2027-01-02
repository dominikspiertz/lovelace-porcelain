import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { colorLamp, plug, whiteLamp } = devices

const manyDials = {
  device_views: [
    { entity: 'light.bedroom_lamp', view: 'dial' },
    { entity: colorLamp.entity, view: 'dial' },
    { entity: whiteLamp.entity, view: 'dial' },
  ],
}

const dialRooms = [colorLamp.room, whiteLamp.room]

test('gives one lamp the dial by itself', { tag: engineIndependent }, async ({
  dashboard,
  page,
}) => {
  await dashboard.openHome()

  await expect(page.getByRole('slider', { name: 'Warmth' })).toHaveCount(1)
})

test('draws its icons for the cards of Home Assistant', async ({ dashboard, page }) => {
  await dashboard.openHome()

  // An icon has no role and no name, so the card around it is found by its element.
  const icon = page.locator('hui-tile-card', { hasText: plug.name }).locator('ha-tile-icon path')
  await expect(icon).toHaveAttribute('d', /^M[\d.]+ [\d.]+m/u)
})

test('shows its text in its own font', async ({ dashboard, page }) => {
  await dashboard.openHome()

  const countLoaded = () =>
    page.evaluate(
      () =>
        [...document.fonts].filter(
          ({ family, status }) => family.includes('Porcelain Geist') && status === 'loaded'
        ).length
    )

  await expect.poll(countLoaded).toBeGreaterThan(0)
})

for (const { isBeside, name, viewport } of [
  { isBeside: true, name: 'desktop', viewport: { height: 900, width: 1280 } },
  { isBeside: true, name: 'tablet', viewport: { height: 1180, width: 820 } },
  { isBeside: false, name: 'phone', viewport: { height: 844, width: 390 } },
]) {
  test.describe(`on a ${name}`, () => {
    test.use({ viewport })

    test('leaves no gap in rooms with dials', async ({ dashboard }) => {
      await dashboard.openHome(manyDials)

      for (const room of dialRooms) {
        await expect.poll(() => dashboard.measureFill(room)).toBeCloseTo(1, 2)
      }
    })

    test(`sets two dials ${isBeside ? 'beside' : 'below'} each other`, async ({ dashboard }) => {
      await dashboard.openHome(manyDials)
      const room = dashboard.findRoom(colorLamp.room)
      const findTop = async (lamp: string) =>
        (await room.getByRole('heading', { exact: true, name: lamp }).boundingBox())?.y

      const strip = room.getByRole('heading', { exact: true, name: colorLamp.name })
      await expect(strip).toBeVisible()

      await expect
        .poll(async () => (await findTop('Bedside lamp')) === (await findTop(colorLamp.name)))
        .toBe(isBeside)
    })
  })
}

test.describe('between phone and desktop', () => {
  test.use({ viewport: { height: 1000, width: 800 } })

  test('leaves no gap beside the climate of the rooms', async ({ dashboard, page }) => {
    await dashboard.openHome()

    // Half of the page would be less than 400.
    await expect
      .poll(async () => (await page.getByRole('table').boundingBox())?.width)
      .toBeGreaterThan(600)
  })
})
