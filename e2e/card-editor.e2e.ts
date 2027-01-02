import { expect } from '@playwright/test'
import { engineIndependent } from './fixtures/tags'
import { test } from './fixtures/test'
import { devices } from './home-assistant/devices'

const { dimLamp, plug, whiteLamp } = devices
const type = 'custom:porcelain-tile'

for (const { control, name, tag, view } of [
  {
    control: { name: whiteLamp.name, role: 'switch' },
    name: 'Switch',
    tag: engineIndependent,
    view: 'switch',
  },
  {
    control: { name: 'Brightness', role: 'slider' },
    name: 'Slider',
    tag: engineIndependent,
    view: 'slider',
  },
  { control: { name: 'Warmth', role: 'slider' }, name: 'Dial', tag: undefined, view: 'dial' },
] as const) {
  test(`shows a lamp as ${view} after it was chosen`, { tag }, async ({
    cardEditor,
    dashboard,
    page,
  }) => {
    await dashboard.openCards({ entity: whiteLamp.entity, type })
    await dashboard.startEditing()
    await cardEditor.open()

    await cardEditor.chooseView(name)
    await cardEditor.save()

    await expect
      .poll(() => dashboard.readCards())
      .toEqual([{ entity: whiteLamp.entity, type, view }])
    await dashboard.stopEditing()
    await page.reload()
    await expect(page.getByRole(control.role, { name: control.name })).toBeVisible()
  })
}

test('forgets the view with Automatic', { tag: engineIndependent }, async ({
  cardEditor,
  dashboard,
  page,
}) => {
  await dashboard.openCards({ entity: whiteLamp.entity, type, view: 'dial' })
  await dashboard.startEditing()
  await cardEditor.open()

  await cardEditor.chooseView('Automatic')
  await cardEditor.save()

  await expect.poll(() => dashboard.readCards()).toEqual([{ entity: whiteLamp.entity, type }])
  await expect(page.getByRole('slider')).toHaveCount(0)
})

for (const { device, view } of [
  { device: dimLamp, view: 'dial' },
  { device: plug, view: 'slider' },
]) {
  test(`shows the ${device.name} automatically instead of as ${view}`, {
    tag: engineIndependent,
  }, async ({ cardEditor, dashboard, page }) => {
    await dashboard.openCards({ entity: device.entity, type, view })

    await expect(page.getByRole('switch', { name: device.name })).toBeVisible()
    await expect(page.getByRole('slider')).toHaveCount(0)
    await dashboard.startEditing()
    await cardEditor.open()
    await expect(cardEditor.view).toHaveAccessibleName('View Automatic')
  })
}
