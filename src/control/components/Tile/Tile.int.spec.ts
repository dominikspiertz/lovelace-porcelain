import { describe, expect, it, mock, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { createTestCardHelpers } from '../../../shared/utils/testing/card-helpers'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Tile } from './Tile'

describe('<porcelain-tile>', () => {
  const canStartAndReturn = 8208

  const lamp = createTestEntity({
    attributes: { friendly_name: 'Desk lamp' },
    entity_id: 'light.desk',
    state: 'on',
  })

  it('shows the name and the state', async () => {
    const hass = createTestHass({ states: { 'light.desk': lamp } })

    await renderCard(new Tile(), { entity: 'light.desk' }, hass)
    const details = screen.getByShadowRole('button', { name: 'Desk lamp On' })

    expect(details).toBeEnabled()
  })

  it('shows a chosen name as text and never as markup', async () => {
    const hass = createTestHass({ states: { 'light.desk': lamp } })

    await renderCard(new Tile(), { entity: 'light.desk', name: '<b>Desk</b>' }, hass)
    const name = screen.getByShadowText('<b>Desk</b>')

    expect(name).toBeInTheDocument()
  })

  it('writes the state anew once Home Assistant has loaded another language', async () => {
    const tile = new Tile()
    const hass = createTestHass({ states: { 'light.desk': lamp } })
    await renderCard(tile, { entity: 'light.desk' }, hass)

    tile.hass = { ...hass, formatEntityState: () => 'An' }
    const details = await screen.findByShadowRole('button', { name: 'Desk lamp An' })

    expect(details).toBeEnabled()
  })

  it('says that an entity is missing', async () => {
    await renderCard(new Tile(), { entity: 'switch.gone' }, createTestHass())
    const details = screen.getByShadowRole('button', { name: 'switch.gone Entity not found' })

    expect(details).toBeDisabled()
  })

  it('refuses an entity id that is none', () => {
    const chooseEntity = () => new Tile().setConfig({ entity: 'desk' })
    expect(chooseEntity).toThrow('Not a matching entity id')
  })

  it('says in words that a room is humid', async () => {
    const humidity = createTestEntity({
      attributes: { device_class: 'humidity', friendly_name: 'Bath', unit_of_measurement: '%' },
      entity_id: 'sensor.bath',
      state: '75',
    })

    const hass = createTestHass({ states: { 'sensor.bath': humidity } })

    await renderCard(new Tile(), { entity: 'sensor.bath', humidity_limit: 70 }, hass)
    const level = screen.getByShadowText(', Humid')

    expect(level).toBeInTheDocument()
  })

  it('opens the details of the entity', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    const hass = createTestHass({ states: { 'light.desk': lamp } })
    await renderCard(new Tile(), { entity: 'light.desk' }, hass)

    await user.click(screen.getByShadowRole('button', { name: 'Desk lamp On' }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'light.desk' } })
    )
  })

  describe('the switch', () => {
    it.each([
      ['a lamp off', 'light.desk', 'on', 'turn_off'],
      ['a socket on', 'switch.kettle', 'off', 'turn_on'],
      ['a robot home', 'vacuum.robi', 'cleaning', 'return_to_base'],
      ['a robot to work', 'vacuum.robi', 'docked', 'start'],
    ])('sends %s', async (_, id, state, service) => {
      const user = userEvent.setup()
      const attributes = { supported_features: canStartAndReturn }
      const entity = createTestEntity({ attributes, entity_id: id, state })
      const hass = createTestHass({ states: { [id]: entity } })
      const callService = spyOn(hass, 'callService')
      await renderCard(new Tile(), { entity: id }, hass)

      await user.click(screen.getByShadowRole('switch'))

      expect(callService).toHaveBeenNthCalledWith(1, id.split('.')[0], service, { entity_id: id })
    })

    it('answers to the keyboard', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      const callService = spyOn(hass, 'callService')
      await renderCard(new Tile(), { entity: 'light.desk' }, hass)
      screen.getByShadowRole('switch', { name: 'Desk lamp' }).focus()

      await user.keyboard(' ')

      expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_off', {
        entity_id: 'light.desk',
      })
    })

    it('stays as reported when the lamp does not obey', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      spyOn(hass, 'callService').mockRejectedValueOnce(new Error('No connection to the lamp'))
      await renderCard(new Tile(), { entity: 'light.desk' }, hass)

      await user.click(screen.getByShadowRole('switch'))
      const lampSwitch = screen.getByShadowRole('switch')

      expect(lampSwitch).toBeChecked()
    })

    it('follows the state that Home Assistant reports', async () => {
      const tile = new Tile()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      await renderCard(tile, { entity: 'light.desk' }, hass)

      tile.hass = { ...hass, states: { 'light.desk': { ...lamp, state: 'off' } } }
      const lampSwitch = await screen.findByShadowRole('switch', { checked: false })

      expect(lampSwitch).toBeInTheDocument()
    })

    it.each([
      ['a sensor', 'sensor.desk', '20'],
      ['a lamp that is not reachable', 'light.desk', 'unavailable'],
      ['a robot that cannot be sent home', 'vacuum.robi', 'docked'],
    ])('is missing for %s', async (_, id, state) => {
      const entity = createTestEntity({ entity_id: id, state })
      const hass = createTestHass({ states: { [id]: entity } })

      await renderCard(new Tile(), { entity: id }, hass)
      const missingSwitch = screen.queryByShadowRole('switch')

      expect(missingSwitch).not.toBeInTheDocument()
    })
  })

  it('does not draw again for the state of another entity', async () => {
    const tile = new Tile()
    const heater = createTestEntity({ entity_id: 'switch.heater', state: 'on' })
    const states = { 'light.desk': lamp, 'switch.heater': heater }
    const hass = createTestHass({ states })
    await renderCard(tile, { entity: 'light.desk' }, hass)
    const formatEntityState = spyOn(hass, 'formatEntityState')

    tile.hass = { ...hass, states: { ...states, 'switch.heater': { ...heater, state: 'off' } } }
    await tile.updateComplete

    expect(formatEntityState).not.toHaveBeenCalled()
  })

  const dimmable = createTestEntity({
    attributes: { friendly_name: 'Desk lamp', supported_color_modes: ['color_temp'] },
    entity_id: 'light.desk',
    state: 'on',
  })

  it('shows the dial of a lamp in the dial view', async () => {
    const hass = createTestHass({ states: { 'light.desk': dimmable } })

    await renderCard(new Tile(), { entity: 'light.desk', view: 'dial' }, hass)
    const dial = await screen.findByShadowRole('slider', { name: 'Warmth' })

    expect(dial).toBeEnabled()
  })

  it.each<[string, GridOptions, number]>([
    ['dial', { columns: 12, min_columns: 9, rows: 'auto' }, 9],
    ['slider', { columns: 6, min_columns: 6, rows: 2 }, 3],
    ['switch', { columns: 6, min_columns: 4, rows: 'auto' }, 3],
  ])('asks for the room of the %s view', async (view, options, size) => {
    const tile = new Tile()
    const hass = createTestHass({ states: { 'light.desk': dimmable } })
    await renderCard(tile, { entity: 'light.desk', view }, hass)

    const result = [tile.getGridOptions(), tile.getCardSize()]

    expect(result).toEqual([options, size])
  })

  it("shows Home Assistant's tile with its brightness in the slider view", async () => {
    globalThis.loadCardHelpers = createTestCardHelpers
    const hass = createTestHass({ states: { 'light.desk': dimmable } })

    await renderCard(new Tile(), { entity: 'light.desk', name: 'Desk', view: 'slider' }, hass)
    const card = await screen.findByShadowRole('region', { name: 'Home Assistant tile card' })
    globalThis.loadCardHelpers = undefined

    expect(JSON.parse(card.textContent ?? '')).toMatchObject({
      entity: 'light.desk',
      features: [{ type: 'light-brightness' }],
      name: 'Desk',
    })
  })

  it('stays a switch tile for a view that the lamp cannot show', async () => {
    const hass = createTestHass({ states: { 'light.desk': lamp } })

    await renderCard(new Tile(), { entity: 'light.desk', view: 'dial' }, hass)
    const toggle = screen.getByShadowRole('switch', { name: 'Desk lamp' })

    expect(toggle).toBeChecked()
  })

  it('refuses a view that does not exist', () => {
    const chooseView = () => new Tile().setConfig({ entity: 'light.desk', view: 'knob' })

    expect(chooseView).toThrow('view')
  })

  it('has a visual editor of its own', () => {
    const editor = Tile.getConfigElement()

    expect(editor.localName).toBe('porcelain-tile-editor')
  })
})
