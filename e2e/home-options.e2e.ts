import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { colorLamp, dimLamp, plug, whiteLamp } = devices
const type = 'custom:porcelain-home'

test('shows all lamps in the chosen view', { tag: engineIndependent }, async ({
  dashboard,
  homeOptions,
  page,
}) => {
  await dashboard.openHome()
  await homeOptions.open()

  await homeOptions.chooseLightView('Slider')
  await homeOptions.save()

  await expect.poll(() => dashboard.readHomeOptions()).toEqual({ light_view: 'slider', type })
  await page.reload()
  await expect(
    dashboard.findRoom(whiteLamp.room).getByRole('slider', { name: 'Brightness' })
  ).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Warmth' })).toHaveCount(0)
})

test('forgets the view of all lamps with Automatic', { tag: engineIndependent }, async ({
  dashboard,
  homeOptions,
}) => {
  await dashboard.openHome({ light_view: 'slider' })
  await homeOptions.open()

  await homeOptions.chooseLightView('Automatic')
  await homeOptions.save()

  await expect.poll(() => dashboard.readHomeOptions()).toEqual({ type })
})

test('adds a device with a view of its own', async ({ dashboard, homeOptions, page }) => {
  await dashboard.openHome()
  await homeOptions.open()

  await homeOptions.addRow({ device: colorLamp, view: 'Dial' })
  await homeOptions.save()

  await expect
    .poll(() => dashboard.readHomeOptions())
    .toEqual({ device_views: [{ entity: colorLamp.entity, view: 'dial' }], type })
  await page.reload()
  await expect(
    dashboard.findRoom(colorLamp.room).getByRole('slider', { name: 'Color' })
  ).toBeVisible()
})

test('changes the view of a device', { tag: engineIndependent }, async ({
  dashboard,
  homeOptions,
  page,
}) => {
  await dashboard.openHome({ device_views: [{ entity: colorLamp.entity, view: 'dial' }] })
  await homeOptions.open()

  await homeOptions.changeRow({ device: colorLamp, view: 'Slider' })
  await homeOptions.save()

  await expect
    .poll(() => dashboard.readHomeOptions())
    .toEqual({ device_views: [{ entity: colorLamp.entity, view: 'slider' }], type })
  await page.reload()
  // A lamp beside it can be as high and have a slider of its own, so this one is found by its name.
  await expect(
    dashboard
      .findRoom(colorLamp.room)
      .getByRole('group', { name: colorLamp.name })
      .getByRole('slider', { name: 'Brightness' })
  ).toBeVisible()
})

test('deletes the view of a device', { tag: engineIndependent }, async ({
  dashboard,
  homeOptions,
  page,
}) => {
  await dashboard.openHome({ device_views: [{ entity: colorLamp.entity, view: 'dial' }] })
  await homeOptions.open()

  await homeOptions.deleteRow(colorLamp.name)
  await homeOptions.save()

  await expect.poll(() => dashboard.readHomeOptions()).toEqual({ type })
  await page.reload()
  await expect(dashboard.findRoom(colorLamp.room)).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Color' })).toHaveCount(0)
})

test('names the devices that cannot show their view', { tag: engineIndependent }, async ({
  dashboard,
  homeOptions,
  page,
}) => {
  await dashboard.openHome({ device_views: [{ entity: dimLamp.entity, view: 'slider' }] })
  await homeOptions.open()
  const note = page.getByText(/^Stays Automatic, because the device cannot show that view/u)
  await expect(note).toHaveCount(0)

  await homeOptions.addRow({ device: plug, view: 'Dial' })

  await expect(note).toContainText(`: ${plug.name}`)
})

test.describe('with the older option for the dial', { tag: engineIndependent }, () => {
  test.beforeEach(async ({ dashboard }) => {
    await dashboard.openHome({ lamp: dimLamp.entity })
  })

  test('shows that lamp as the only dial', async ({ dashboard, page }) => {
    await expect(
      dashboard.findRoom(dimLamp.room).getByRole('slider', { name: 'Glow' })
    ).toBeVisible()
    await expect(page.getByRole('slider', { name: 'Warmth' })).toHaveCount(0)
  })

  test('keeps the option when something else changes', async ({ dashboard, homeOptions }) => {
    await homeOptions.open()
    await expect(homeOptions.findRow(dimLamp.name)).toBeVisible()

    await homeOptions.addRow({ device: plug, view: 'Switch' })
    await homeOptions.save()

    await expect
      .poll(() => dashboard.readHomeOptions())
      .toEqual({
        device_views: [{ entity: plug.entity, view: 'switch' }],
        lamp: dimLamp.entity,
        type,
      })
  })

  test('drops the option with its row', async ({ dashboard, homeOptions }) => {
    await homeOptions.open()

    await homeOptions.deleteRow(dimLamp.name)
    await homeOptions.save()

    await expect.poll(() => dashboard.readHomeOptions()).toEqual({ type })
  })
})
