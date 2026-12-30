import { describe, expect, it, mock } from 'bun:test'
import { within } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { HomeEditor } from './HomeEditor'
import '../../../shared/utils/testing/ha-form'

describe('<porcelain-home-editor>', () => {
  const lamps = () =>
    createTestHass({
      states: {
        'light.desk': createTestEntity({
          attributes: { friendly_name: 'Desk lamp', supported_color_modes: ['color_temp'] },
          entity_id: 'light.desk',
          state: 'on',
        }),
        'light.hall': createTestEntity({
          attributes: { friendly_name: 'Hall light', supported_color_modes: ['onoff'] },
          entity_id: 'light.hall',
          state: 'on',
        }),
      },
    })

  it('shows the older lamp option as a device with a dial', async () => {
    const editor = new HomeEditor()
    editor.hass = createTestHass()
    editor.setConfig({ lamp: 'light.desk' })

    document.body.append(editor)
    const list = await screen.findByShadowRole('textbox', { name: 'Devices with another view' })

    expect(list).toHaveValue('[{"entity":"light.desk","view":"dial"}]')
  })

  it('starts with the automatic view for all lights', async () => {
    const editor = new HomeEditor()
    editor.hass = createTestHass()

    document.body.append(editor)
    const field = await screen.findByShadowRole('combobox', { name: 'View for all lights' })

    expect(field).toHaveValue('auto')
  })

  it.each([
    [
      'keeps the lamp option while another device is added',
      '[{"entity":"light.desk","view":"dial"},{"entity":"light.hall","view":"switch"}]',
      { device_views: [{ entity: 'light.hall', view: 'switch' }], lamp: 'light.desk' },
    ],
    [
      'drops the lamp option once its row has another view',
      '[{"entity":"light.desk","view":"slider"}]',
      { device_views: [{ entity: 'light.desk', view: 'slider' }] },
    ],
    ['drops the lamp option once its row is removed', '[]', {}],
  ])('%s', async (_, rows, config) => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new HomeEditor()
    editor.hass = lamps()
    editor.setConfig({ lamp: 'light.desk' })
    document.body.append(editor)

    const list = await screen.findByShadowRole('textbox', { name: 'Devices with another view' })
    await user.tripleClick(list)
    await user.keyboard('{Backspace}')
    // Braces and brackets name keys unless they are doubled.
    await user.type(list, `${rows.replaceAll('{', '{{').replaceAll('[', '[[')}{Enter}`)
    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config } })
    )
  })

  it('drops the older lamp option together with its row in the list', async () => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new HomeEditor()
    editor.hass = lamps()
    editor.setConfig({
      device_views: [{ entity: 'light.desk', view: 'slider' }],
      lamp: 'light.desk',
    })
    document.body.append(editor)

    const list = await screen.findByShadowRole('textbox', { name: 'Devices with another view' })
    await user.tripleClick(list)
    await user.keyboard('{Backspace}')
    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config: {} } })
    )
  })

  it('names the devices that cannot show their view', async () => {
    const editor = new HomeEditor()
    editor.hass = lamps()
    editor.setConfig({ device_views: [{ entity: 'light.hall', view: 'dial' }] })

    document.body.append(editor)
    const hint = await screen.findByShadowText(
      'Stays Automatic, because the device cannot show that view: Hall light'
    )

    expect(hint).toBeVisible()
  })

  it('says nothing about an automatic view in the config', async () => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new HomeEditor()
    editor.hass = createTestHass()
    editor.setConfig({ light_view: 'slider' })
    document.body.append(editor)

    const field = await screen.findByShadowRole('combobox', { name: 'View for all lights' })

    await user.selectOptions(field, within(field).getByRole('option', { name: 'Automatic' }))

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config: {} } })
    )
  })

  it('starts with the automatic weather', async () => {
    const editor = new HomeEditor()
    editor.hass = createTestHass()

    document.body.append(editor)
    const field = await screen.findByShadowRole('combobox', { name: 'Weather' })

    expect(field).toHaveValue('auto')
  })

  it.each([
    ['Week', { weather_view: 'week' }],
    ['Badge', { weather_view: 'badge' }],
    ['Automatic', {}],
  ])('keeps the weather view %s in the config', async (name, config) => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new HomeEditor()
    editor.hass = createTestHass()
    editor.setConfig({ weather_view: 'off' })
    document.body.append(editor)
    const field = await screen.findByShadowRole('combobox', { name: 'Weather' })

    await user.selectOptions(field, within(field).getByRole('option', { name }))

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config } })
    )
  })

  it.each([
    'Weather entity',
    'Favorites',
    'Devices with another view',
    'Hidden rooms',
    'Hidden devices',
    'Power sensor of the home',
    'Energy sensor of the home',
    'Low battery from',
    'Humidity limits per room',
    'Show Needs attention',
    'Kinds not in Needs attention',
    'Devices not in Needs attention',
  ])('offers the option %s', async name => {
    const editor = new HomeEditor()
    editor.hass = createTestHass()

    document.body.append(editor)
    const field = await screen.findByShadowRole('textbox', { name })

    expect(field).toBeEnabled()
  })

  it('hands a change to Home Assistant with the other options', async () => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new HomeEditor()
    editor.hass = createTestHass()
    editor.setConfig({ battery_level: 15 })
    document.body.append(editor)

    await user.type(
      await screen.findByShadowRole('textbox', { name: 'Power sensor of the home' }),
      'sensor.power{Enter}'
    )

    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        detail: { config: { battery_level: 15, power_entity: 'sensor.power' } },
      })
    )
  })

  it.each([
    ['Power sensor of the home', { battery_level: 15, power_entity: 'sensor.power' }],
    ['Favorites', { battery_level: 15, favorites: ['light.desk'] }],
  ])('goes back to what Home finds by itself when %s is emptied', async (name, config) => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new HomeEditor()
    editor.hass = createTestHass()
    editor.setConfig(config)
    document.body.append(editor)

    await user.tripleClick(await screen.findByShadowRole('textbox', { name }))
    await user.keyboard('{Backspace}')
    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config: { battery_level: 15 } } })
    )
  })
})
