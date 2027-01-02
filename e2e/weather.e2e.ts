import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { weather } from './home-assistant/devices'

const home = 'custom:porcelain-home'
const type = 'custom:porcelain-weather'

for (const { isAbove, name, viewport } of [
  { isAbove: false, name: 'desktop', viewport: { height: 900, width: 1280 } },
  { isAbove: true, name: 'phone', viewport: { height: 844, width: 390 } },
]) {
  test.describe(`on a ${name}`, () => {
    test.use({ viewport })

    test('shows the weather once, at its place', async ({ dashboard, page }) => {
      await dashboard.openHome()

      const panel = page.getByRole('button', { exact: true, name: weather.name })
      const favorites = page.getByRole('heading', { exact: true, name: 'Favorites' })
      await expect(panel).toHaveCount(1)
      const panelBox = await panel.boundingBox()
      const favoritesBox = await favorites.boundingBox()

      expect((panelBox?.y ?? 0) < (favoritesBox?.y ?? 0)).toBe(isAbove)
    })
  })
}

test.describe('with a 12-hour clock on a narrow card', () => {
  test.use({ locale: 'en-US', viewport: { height: 800, width: 320 } })

  test('keeps the hours on one line, beside each other', async ({ dashboard, page }) => {
    await dashboard.openCards({ entity: weather.entity, type })

    const labels = page.locator('porcelain-hours').getByText(/^\s*(?:Now|\d{1,2} [AP]M)\s*$/u)
    await expect(labels.first()).toBeVisible()
    const boxes = await Promise.all((await labels.all()).map(label => label.boundingBox()))
    // Those that are only read out take no room.
    const shown = boxes.filter(box => box !== null).filter(({ width }) => width > 1)
    const [now] = shown
    const wrapped = shown.filter(({ height }) => height > (now?.height ?? 0))
    const overlapping = shown.filter((box, index) => {
      const before = shown[index - 1]

      return before !== undefined && box.x < before.x + before.width
    })

    expect(shown.length).toBeGreaterThan(2)
    expect({ overlapping, wrapped }).toEqual({ overlapping: [], wrapped: [] })
  })
})

test('says until when it rains', async ({ dashboard, page }) => {
  await dashboard.openCards({ entity: weather.entity, type })

  await expect(page.getByText(/^Rain until .+, then mostly dry$/u)).toBeVisible()
})

test('shows the days of the week', async ({ dashboard, page }) => {
  await dashboard.openCards({ entity: weather.entity, type, view: 'week' })

  await expect(page.getByText('13.4 mm')).toBeVisible()
})

test('opens the details of Home Assistant with a tap', async ({ dashboard, page }) => {
  await dashboard.openCards({ entity: weather.entity, type })

  await page.getByRole('button', { exact: true, name: weather.name }).click()

  await expect(page.getByRole('dialog', { name: weather.name })).toBeVisible()
})

test('shows only a badge at the top of Home', async ({ dashboard, page }) => {
  await dashboard.openHome({ weather_view: 'badge' })

  await expect(page.getByRole('button', { name: 'Home, Rainy, 8.7 °C' })).toBeVisible()
  await expect(page.getByRole('heading', { exact: true, name: 'Weather' })).toHaveCount(0)
})

test('shows the week on Home after it was chosen', { tag: engineIndependent }, async ({
  dashboard,
  homeOptions,
  page,
}) => {
  await dashboard.openHome()
  await homeOptions.open()

  await page.getByRole('button', { name: /^Weather Automatic/u }).click()
  await page.getByRole('menuitem', { exact: true, name: 'Week' }).click()
  await homeOptions.save()

  await expect.poll(() => dashboard.readHomeOptions()).toEqual({ type: home, weather_view: 'week' })
  await page.reload()
  await expect(page.getByText('13.4 mm').filter({ visible: true })).toBeVisible()
})

test('offers both views in the card picker', { tag: engineIndependent }, async ({
  cardPicker,
  dashboard,
}) => {
  await dashboard.openCards()
  await dashboard.startEditing()
  await cardPicker.open()

  await cardPicker.chooseEntity({ listed: weather.name, name: weather.entity })

  await expect(cardPicker.findSuggestion('Porcelain Weather - Today')).toBeVisible()
  await expect(cardPicker.findSuggestion('Porcelain Weather - Week')).toBeVisible()
  await expect(cardPicker.suggestions).toHaveCount(2)
})

test('keeps the view chosen in its editor', { tag: engineIndependent }, async ({
  cardEditor,
  dashboard,
}) => {
  await dashboard.openCards({ entity: weather.entity, type })
  await dashboard.startEditing()
  await cardEditor.open()

  await cardEditor.chooseView('Week')
  await cardEditor.save()

  await expect
    .poll(() => dashboard.readCards())
    .toEqual([{ entity: weather.entity, type, view: 'week' }])
})
