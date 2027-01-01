import { describe, expect, it, mock } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen, within } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Rooms } from './Rooms'

describe('<porcelain-rooms>', () => {
  const temperature = createTestEntity({
    attributes: { device_class: 'temperature', unit_of_measurement: '°C' },
    entity_id: 'sensor.bath_temperature',
    state: '21.5',
  })

  const humidity = createTestEntity({
    attributes: { device_class: 'humidity', unit_of_measurement: '%' },
    entity_id: 'sensor.bath_humidity',
    state: '55',
  })

  const states = {
    'sensor.bath_humidity': humidity,
    'sensor.bath_temperature': temperature,
  }

  const bath = {
    area_id: 'bath',
    humidity_entity_id: 'sensor.bath_humidity',
    name: 'Bath',
    temperature_entity_id: 'sensor.bath_temperature',
  }

  it('shows the temperature of a room', async () => {
    await renderCard(new Rooms(), {}, createTestHass({ areas: { bath }, states }))
    const room = screen.getByShadowRole('row', { name: /^Bath/u })
    const reading = within(room).getByShadowText('21.5 °C')

    expect(reading).toHaveTextContent('21.5 °C')
  })

  it.each([
    ['65', 'Humid'],
    ['85', 'Too humid'],
    ['35', 'Dry'],
    ['25', 'Too dry'],
  ])('describes a humidity of %s percent as %s', async (state, description) => {
    const hass = createTestHass({
      areas: { bath },
      states: { ...states, 'sensor.bath_humidity': { ...humidity, state } },
    })

    await renderCard(new Rooms(), {}, hass)
    const level = screen.getByShadowText(`, ${description}`)

    expect(level).toBeInTheDocument()
  })

  it('takes a humidity below the limit of the room as normal', async () => {
    const hass = createTestHass({
      areas: { bath },
      states: { ...states, 'sensor.bath_humidity': { ...humidity, state: '65' } },
    })

    await renderCard(new Rooms(), { humidity_limits: [{ area: 'bath', limit: 70 }] }, hass)
    const level = screen.queryByShadowText(', Humid')

    expect(level).not.toBeInTheDocument()
  })

  it('shows a dash for a sensor that is not reachable, and says why', async () => {
    const hass = createTestHass({
      areas: { bath },
      states: { ...states, 'sensor.bath_temperature': { ...temperature, state: 'unavailable' } },
    })

    await renderCard(new Rooms(), {}, hass)
    const reading = screen.getByShadowRole('button', { name: '– Unavailable' })

    expect(reading).toBeEnabled()
  })

  it('offers no details of a sensor that is gone', async () => {
    const hass = createTestHass({
      areas: { bath },
      states: { 'sensor.bath_humidity': humidity },
    })

    await renderCard(new Rooms(), {}, hass)
    const reading = screen.getByShadowRole('button', { name: '– Entity not found' })

    expect(reading).toBeDisabled()
  })

  const hall = { area_id: 'hall', name: 'Hall', temperature_entity_id: 'sensor.bath_temperature' }
  const cellar = { area_id: 'cellar', humidity_entity_id: 'sensor.bath_humidity', name: 'Cellar' }

  it.each([
    ['humidity', 'Hall', hall, 1],
    ['temperature', 'Cellar', cellar, 0],
  ])(
    'shows a dash in the %s column of a room without that sensor',
    async (_, name, room, column) => {
      const hass = createTestHass({ areas: { bath, [room.area_id]: room }, states })

      await renderCard(new Rooms(), {}, hass)
      const row = screen.getByShadowRole('row', { name: new RegExp(`^${name}`, 'u') })
      const cell = within(row).getAllByShadowRole('cell')[column]

      expect(cell).toHaveTextContent('–No sensor')
    }
  )

  it.each([
    ['Humidity', hall],
    ['Temperature', cellar],
  ])('has no %s column when no room has such a sensor', async (title, room) => {
    const hass = createTestHass({ areas: { [room.area_id]: room }, states })

    await renderCard(new Rooms(), {}, hass)
    const column = screen.queryByShadowRole('columnheader', { name: title })

    expect(column).not.toBeInTheDocument()
  })

  it('opens the details of a sensor', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    await renderCard(new Rooms(), {}, createTestHass({ areas: { bath }, states }))
    const [temperatureCell] = screen.getAllByShadowRole('button')

    await user.click(temperatureCell ?? document.body)

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.bath_temperature' } })
    )
  })

  it('shows only the chosen rooms, in their order', async () => {
    const hass = createTestHass({
      areas: {
        attic: { ...bath, area_id: 'attic', name: 'Attic' },
        bath,
        hall: { ...bath, area_id: 'hall', name: 'Hall' },
      },
      states,
    })

    await renderCard(new Rooms(), { areas: ['hall', 'attic'] }, hass)
    const names = screen
      .getAllByShadowRole('rowheader')
      .map(({ textContent }) => textContent?.trim())

    expect(names).toEqual(['Hall', 'Attic'])
  })

  it('says how a room gets here when none has a sensor', async () => {
    await renderCard(new Rooms(), {}, createTestHass())
    const message = screen.getByShadowText(/^Choose a temperature or humidity sensor/u)

    expect(message).toBeInTheDocument()
  })

  it('shows a new reading at once', async () => {
    const rooms = new Rooms()
    const hass = createTestHass({ areas: { bath }, states })
    await renderCard(rooms, {}, hass)

    const warmer = { ...temperature, state: '23' }
    rooms.hass = { ...hass, states: { ...states, 'sensor.bath_temperature': warmer } }
    const reading = await screen.findByShadowText('23 °C')

    expect(reading).toHaveTextContent('23 °C')
  })
})
