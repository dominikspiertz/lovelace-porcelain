import { describe, expect, it, mock } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { TileEditor } from './TileEditor'
import '../../../shared/utils/testing/ha-form'

describe('<porcelain-tile-editor>', () => {
  const createHome = () =>
    createTestHass({
      states: {
        'light.desk': createTestEntity({
          attributes: { supported_color_modes: ['color_temp'] },
          entity_id: 'light.desk',
          state: 'on',
        }),
        'light.hall': createTestEntity({
          attributes: { supported_color_modes: ['onoff'] },
          entity_id: 'light.hall',
          state: 'on',
        }),
        'sensor.power': createTestEntity({ entity_id: 'sensor.power', state: '250' }),
      },
    })

  it.each([
    ['light.desk', ['Automatic', 'Switch', 'Slider', 'Dial']],
    ['light.hall', ['Automatic', 'Switch']],
    ['switch.kettle', ['Automatic', 'Switch']],
  ])('offers %s the views %p', async (entity, views) => {
    const editor = new TileEditor()
    editor.hass = createHome()
    editor.setConfig({ entity })

    document.body.append(editor)
    await screen.findByShadowRole('combobox', { name: 'View' })
    const options = screen
      .getAllByShadowRole('option')
      .map(({ textContent }) => textContent?.trim())

    expect(options).toEqual(views)
  })

  it('has no view to choose for a sensor', async () => {
    const editor = new TileEditor()
    editor.hass = createHome()
    editor.setConfig({ entity: 'sensor.power' })

    document.body.append(editor)
    await screen.findByShadowRole('textbox', { name: 'entity' })
    const view = screen.queryByShadowRole('combobox', { name: 'View' })

    expect(view).not.toBeInTheDocument()
  })

  it('has no icon to choose for a dial', async () => {
    const editor = new TileEditor()
    editor.hass = createHome()
    editor.setConfig({ entity: 'light.desk', view: 'dial' })

    document.body.append(editor)
    await screen.findByShadowRole('combobox', { name: 'View' })
    const icon = screen.queryByShadowRole('textbox', { name: 'icon' })

    expect(icon).not.toBeInTheDocument()
  })

  it.each([
    ['Dial', { entity: 'light.desk', view: 'dial' }],
    ['Automatic', { entity: 'light.desk' }],
  ])('hands the choice of %s to Home Assistant', async (view, config) => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new TileEditor()
    editor.hass = createHome()
    editor.setConfig({ entity: 'light.desk', view: 'slider' })
    document.body.append(editor)

    await user.selectOptions(
      await screen.findByShadowRole('combobox', { name: 'View' }),
      screen.getByShadowRole('option', { name: view })
    )

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config } })
    )
  })

  it('drops a view that the new entity cannot show', async () => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new TileEditor()
    editor.hass = createHome()
    editor.setConfig({ entity: 'light.desk', view: 'dial' })
    document.body.append(editor)
    const entity = await screen.findByShadowRole('textbox', { name: 'entity' })

    await user.tripleClick(entity)
    await user.keyboard('{Backspace}')
    await user.type(entity, 'light.hall{Enter}')
    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { config: { entity: 'light.hall' } } })
    )
  })

  it('keeps the view of a lamp that is not there yet', async () => {
    const user = userEvent.setup()
    const onConfigChanged = mock()
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    const editor = new TileEditor()
    editor.hass = createHome()
    editor.setConfig({ entity: 'light.new', view: 'dial' })
    document.body.append(editor)

    await user.type(await screen.findByShadowRole('textbox', { name: 'name' }), 'Desk{Enter}')
    await user.tab()

    expect(onConfigChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        detail: { config: { entity: 'light.new', name: 'Desk', view: 'dial' } },
      })
    )
  })

  it('stays usable after the entity is cleared', async () => {
    const user = userEvent.setup()
    const editor = new TileEditor()
    // Home Assistant hands every change back to the editor.
    const onConfigChanged = mock(({ detail }) => editor.setConfig(detail.config))
    document.body.addEventListener('config-changed', onConfigChanged, { once: true })
    editor.hass = createHome()
    editor.setConfig({ entity: 'light.desk', name: 'Desk' })
    document.body.append(editor)
    const entity = await screen.findByShadowRole('textbox', { name: 'entity' })

    await user.tripleClick(entity)
    await user.keyboard('{Backspace}')
    await user.tab()
    await editor.updateComplete
    const view = screen.queryByShadowRole('combobox', { name: 'View' })

    expect(view).not.toBeInTheDocument()
  })

  it('leaves one name per language to the YAML editor', () => {
    const editor = new TileEditor()

    const openForm = () => editor.setConfig({ entity: 'light.desk', name: { de: 'Büro' } })

    expect(openForm).toThrow('name holds one text per language')
  })
})
