import { describe, expect, it } from 'bun:test'
import { screen, within } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Devices } from './Devices'

describe('<porcelain-devices>', () => {
  const lamp = createTestEntity({ entity_id: 'light.desk', state: 'on' })

  const battery = createTestEntity({
    attributes: { device_class: 'battery', unit_of_measurement: '%' },
    entity_id: 'sensor.remote',
    state: '14',
  })

  const home = {
    areas: {
      hall: { area_id: 'hall', name: 'Hall' },
      office: { area_id: 'office', name: 'Office' },
    },
    devices: {
      lamp: { area_id: 'office', id: 'lamp', name: 'Desk lamp' },
      remote: { id: 'remote', name: 'Remote' },
    },
    entities: {
      'light.desk': { device_id: 'lamp', entity_id: 'light.desk' },
      'sensor.remote': { device_id: 'remote', entity_id: 'sensor.remote' },
    },
    states: { 'light.desk': lamp, 'sensor.remote': battery },
  }

  it('counts the devices', async () => {
    await renderCard(new Devices(), {}, createTestHass(home))
    const count = screen.getByShadowText('2 devices')

    expect(count).toBeInTheDocument()
  })

  it('lists the devices by room, those without one last', async () => {
    await renderCard(new Devices(), {}, createTestHass(home))
    const headings = screen.getAllByShadowRole('heading', { level: 2 })
    const rooms = headings.map(({ textContent }) => textContent)

    expect(rooms).toEqual(['Office', 'No room'])
  })

  it('says how many need attention', async () => {
    await renderCard(new Devices(), {}, createTestHass(home))
    const title = screen.getByShadowRole('heading', { level: 1 })

    expect(title).toHaveTextContent('1 needs attention')
  })

  it('lists first what is most urgent, with its room', async () => {
    const states = { ...home.states, 'light.desk': { ...lamp, state: 'unavailable' } }

    await renderCard(new Devices(), { battery_level: 10 }, createTestHass({ ...home, states }))
    const [urgent] = screen.getAllByShadowRole('list')

    const names = within(urgent ?? document.body)
      .getAllByShadowRole('button')
      .map(({ textContent }) => textContent?.replaceAll(/\s+/gu, ' ').trim())

    expect(names).toEqual(['Desk lamp Office Unavailable'])
  })

  it('says that nothing needs attention', async () => {
    const hass = createTestHass(home)

    await renderCard(new Devices(), { hidden_devices: ['remote'] }, hass)
    const title = screen.getByShadowRole('heading', { level: 1 })

    expect(title).toHaveTextContent('Nothing needs attention')
  })

  it('says that a home has no devices yet', async () => {
    await renderCard(new Devices(), {}, createTestHass())
    const message = screen.getByShadowText('No devices yet')

    expect(message).toBeInTheDocument()
  })

  it('moves a device up as soon as it stops to answer', async () => {
    const devices = new Devices()
    const hass = createTestHass(home)
    await renderCard(devices, {}, hass)

    const silent = { ...lamp, state: 'unavailable' }
    devices.hass = { ...hass, states: { ...home.states, 'light.desk': silent } }
    const title = await screen.findByShadowRole('heading', { name: '2 need attention' })

    expect(title).toBeInTheDocument()
  })

  it('shows a device that was added later', async () => {
    const devices = new Devices()
    const { lamp: lampDevice, ...others } = home.devices
    const hass = createTestHass({ ...home, devices: others })
    await renderCard(devices, {}, hass)

    devices.hass = { ...hass, devices: { ...others, lamp: lampDevice } }
    await devices.updateComplete
    const name = screen.getByShadowText('Desk lamp')

    expect(name).toBeInTheDocument()
  })
})
