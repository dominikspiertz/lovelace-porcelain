import { describe, expect, it, mock } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen, within } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Attention } from './Attention'

describe('<porcelain-attention>', () => {
  const attributes = { device_class: 'battery', unit_of_measurement: '%' }
  const remoteBattery = createTestEntity({ attributes, entity_id: 'sensor.remote', state: '5' })

  const remoteHome = {
    areas: { office: { area_id: 'office', name: 'Office' } },
    devices: { remote: { area_id: 'office', id: 'remote', name: 'Remote' } },
    entities: { 'sensor.remote': { device_id: 'remote', entity_id: 'sensor.remote' } },
    states: { 'sensor.remote': remoteBattery },
  }

  // Four devices with an almost empty battery, one more than the card shows at first.
  const fullHome = {
    devices: {
      bell: { id: 'bell', name: 'Bell' },
      contact: { id: 'contact', name: 'Contact' },
      remote: { id: 'remote', name: 'Remote' },
      valve: { id: 'valve', name: 'Valve' },
    },
    entities: {
      'sensor.bell': { device_id: 'bell', entity_id: 'sensor.bell' },
      'sensor.contact': { device_id: 'contact', entity_id: 'sensor.contact' },
      'sensor.remote': { device_id: 'remote', entity_id: 'sensor.remote' },
      'sensor.valve': { device_id: 'valve', entity_id: 'sensor.valve' },
    },
    states: {
      'sensor.bell': createTestEntity({ attributes, entity_id: 'sensor.bell', state: '5' }),
      'sensor.contact': createTestEntity({ attributes, entity_id: 'sensor.contact', state: '5' }),
      'sensor.remote': remoteBattery,
      'sensor.valve': createTestEntity({ attributes, entity_id: 'sensor.valve', state: '5' }),
    },
  }

  it('names the device, its room and its battery', async () => {
    await renderCard(new Attention(), {}, createTestHass(remoteHome))
    const entry = screen.getByShadowRole('button')

    expect(entry).toHaveAccessibleName('Remote Office Battery 5%')
  })

  it('opens the details of the battery', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    await renderCard(new Attention(), {}, createTestHass(remoteHome))

    await user.click(screen.getByShadowRole('button', { name: /Remote/u }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.remote' } })
    )
  })

  it('takes no room while everything is fine', async () => {
    const attention = new Attention()
    const states = { 'sensor.remote': { ...remoteBattery, state: '90' } }

    await renderCard(attention, {}, createTestHass({ ...remoteHome, states }))

    expect(attention).not.toBeVisible()
  })

  it('says that everything is fine while the dashboard is edited', async () => {
    const attention = new Attention()
    attention.preview = true

    await renderCard(attention, {}, createTestHass())
    const message = screen.getByShadowText('Nothing needs attention')

    expect(message).toBeVisible()
  })

  it('leaves a hidden device out', async () => {
    const attention = new Attention()

    await renderCard(attention, { hidden_devices: ['remote'] }, createTestHass(remoteHome))

    expect(attention).not.toBeVisible()
  })

  // Its battery is no control, so the second sensor gives the remote its kind.
  const sensorHome = {
    ...remoteHome,
    entities: {
      ...remoteHome.entities,
      'sensor.signal': { device_id: 'remote', entity_id: 'sensor.signal' },
    },
    states: {
      ...remoteHome.states,
      'sensor.signal': createTestEntity({ entity_id: 'sensor.signal', state: '-60' }),
    },
  }

  it.each([
    ['an ignored device', { ignored_devices: ['remote'] }],
    ['a device of an ignored kind', { ignored_domains: ['sensor'] }],
  ])('leaves %s out', async (_, config) => {
    const attention = new Attention()

    await renderCard(attention, config, createTestHass(sensorHome))

    expect(attention).not.toBeVisible()
  })

  it('takes the kind of a device from its main control', async () => {
    const hass = createTestHass({
      ...sensorHome,
      entities: {
        ...sensorHome.entities,
        'switch.remote': { device_id: 'remote', entity_id: 'switch.remote' },
      },
      states: {
        ...sensorHome.states,
        'switch.remote': createTestEntity({ entity_id: 'switch.remote', state: 'off' }),
      },
    })

    const attention = new Attention()

    await renderCard(attention, { ignored_domains: ['sensor'] }, hass)

    expect(attention).toBeVisible()
  })

  it('counts only what is not ignored', async () => {
    await renderCard(new Attention(), { ignored_devices: ['bell'] }, createTestHass(fullHome))
    const list = within(screen.getByShadowRole('list'))
    const names = list.getAllByShadowRole('strong').map(({ textContent }) => textContent)

    expect(names).toEqual(['Contact', 'Remote', 'Valve'])
  })

  it('still sounds the alarm of an ignored device and kind', async () => {
    const hass = createTestHass({
      devices: { smoke: { id: 'smoke', name: 'Smoke' } },
      entities: { 'binary_sensor.smoke': { device_id: 'smoke', entity_id: 'binary_sensor.smoke' } },
      states: {
        'binary_sensor.smoke': createTestEntity({
          attributes: { device_class: 'smoke', friendly_name: 'Smoke' },
          entity_id: 'binary_sensor.smoke',
          state: 'on',
        }),
      },
    })

    const config = { ignored_devices: ['smoke'], ignored_domains: ['binary_sensor'] }

    await renderCard(new Attention(), config, hass)
    const alarm = screen.getByShadowText('Smoke')

    expect(alarm).toBeVisible()
  })

  it('leaves the page when the battery was changed', async () => {
    const attention = new Attention()
    const hass = createTestHass(remoteHome)
    await renderCard(attention, {}, hass)

    attention.hass = { ...hass, states: { 'sensor.remote': { ...remoteBattery, state: '100' } } }
    await attention.updateComplete

    expect(attention).not.toBeVisible()
  })

  it('names a leak and a humid room as soon as they appear', async () => {
    const attention = new Attention()

    const leak = createTestEntity({
      attributes: { device_class: 'moisture', friendly_name: 'Leak' },
      entity_id: 'binary_sensor.leak',
      state: 'off',
    })

    const humidity = createTestEntity({
      attributes: { device_class: 'humidity', unit_of_measurement: '%' },
      entity_id: 'sensor.bath',
      state: '50',
    })

    const hass = createTestHass({
      areas: { bath: { area_id: 'bath', humidity_entity_id: 'sensor.bath', name: 'Bath' } },
      entities: { 'binary_sensor.leak': { area_id: 'bath', entity_id: 'binary_sensor.leak' } },
      states: { 'binary_sensor.leak': leak, 'sensor.bath': humidity },
    })

    await renderCard(attention, {}, hass)

    const states = {
      'binary_sensor.leak': { ...leak, state: 'on' },
      'sensor.bath': { ...humidity, state: '85' },
    }

    attention.hass = { ...hass, states }
    const entries = await screen.findAllByShadowRole('strong')
    const names = entries.map(({ textContent }) => textContent)

    expect(names).toEqual(['Leak', 'Bath'])
  })

  it('tells the dashboard that it left the page', async () => {
    const onVisibilityChanged = mock()
    document.body.addEventListener('card-visibility-changed', onVisibilityChanged, { once: true })

    await renderCard(new Attention(), {}, createTestHass())

    expect(onVisibilityChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { value: false } })
    )
  })

  it('lists three things at first', async () => {
    await renderCard(new Attention(), {}, createTestHass(fullHome))
    const list = within(screen.getByShadowRole('list'))
    const names = list.getAllByShadowRole('strong').map(({ textContent }) => textContent)

    expect(names).toEqual(['Bell', 'Contact', 'Remote'])
  })

  it('lists the others on request', async () => {
    const user = userEvent.setup()
    await renderCard(new Attention(), {}, createTestHass(fullHome))

    await user.click(screen.getByShadowRole('button', { name: 'Show all 4' }))
    const fourth = await screen.findByShadowText('Valve')

    expect(fourth).toBeVisible()
  })

  it('can be shortened again', async () => {
    const user = userEvent.setup()
    await renderCard(new Attention(), {}, createTestHass(fullHome))
    await user.click(screen.getByShadowRole('button', { name: 'Show all 4' }))

    await user.click(screen.getByShadowRole('button', { name: 'Show less' }))
    const showAll = screen.getByShadowRole('button', { name: 'Show all 4' })

    expect(showAll).toHaveAttribute('aria-expanded', 'false')
  })
})
