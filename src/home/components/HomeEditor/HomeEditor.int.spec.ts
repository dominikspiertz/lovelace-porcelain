import { describe, expect, it, mock } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { HomeEditor } from './HomeEditor'
import '../../../shared/utils/testing/ha-form'

describe('<porcelain-home-editor>', () => {
  it('shows the options of the dashboard', async () => {
    const editor = new HomeEditor()
    editor.hass = createTestHass()
    editor.setConfig({ lamp: 'light.desk' })

    document.body.append(editor)
    const lamp = await screen.findByShadowRole('textbox', { name: 'Lamp with the dial' })

    expect(lamp).toHaveValue('light.desk')
  })

  it.each([
    'Favorites',
    'Lamp with the dial',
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
      await screen.findByShadowRole('textbox', { name: 'Lamp with the dial' }),
      'light.desk{Enter}'
    )

    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config: { battery_level: 15, lamp: 'light.desk' } } })
    )
  })

  it.each([
    ['Lamp with the dial', { battery_level: 15, lamp: 'light.desk' }],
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
