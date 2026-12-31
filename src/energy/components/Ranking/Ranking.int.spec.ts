import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { range } from 'es-toolkit'
import { screen } from 'shadow-dom-testing-library'
import type { Hass } from '../../../shared/utils/hass.types'
import type { Statistics } from '../../../shared/utils/statistics.types'
import { isBusy } from '../../../shared/utils/testing/busy'
import { answerEnergy, createTestRows } from '../../../shared/utils/testing/energy.fixtures'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Ranking } from './Ranking'

describe('<porcelain-ranking>', () => {
  beforeEach(() => {
    setSystemTime(new Date('2026-12-31T11:00:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  const from = '2025-01-01T00:00:00Z'
  const to = '2026-12-31T11:00:00Z'
  const ids = range(1, 8).map(index => `sensor.device_${index}`)
  const preferences = {
    device_consumption: ids.map((id, index) => ({
      name: `Device ${index + 1}`,
      stat_consumption: id,
    })),
    energy_sources: [{ stat_energy_from: 'sensor.grid', type: 'grid' }],
  }
  const statistics: Statistics = {
    ...Object.fromEntries(ids.map((id, index) => [id, createTestRows(from, to, 7 - index)])),
    'sensor.grid': createTestRows(from, to, 40),
  }
  const home = {
    areas: { office: { area_id: 'office', name: 'Office' } },
    entities: { 'sensor.device_1': { area_id: 'office', entity_id: 'sensor.device_1' } },
    states: {
      'sensor.device_1': createTestEntity({ entity_id: 'sensor.device_1', state: '1' }),
    },
  }

  const show = async (by: string, data = statistics) => {
    const hass = createTestHass(home)
    answerEnergy(hass, preferences, {}, data)
    await renderCard(new Ranking(), { by }, hass)
    await screen.findAllByShadowRole('listitem')
  }

  const readItems = (): (string | undefined)[] =>
    screen
      .getAllByShadowRole('listitem')
      .map(item => item.textContent?.replaceAll(/\s+/gu, ' ').trim())

  it('names meters by their device and tells two of one device apart', async () => {
    const hass = createTestHass({
      devices: {
        plug: { id: 'plug', name: 'Smart plug', name_by_user: 'Server rack' },
        strip: { id: 'strip', name: 'Power strip' },
      },
      entities: {
        'sensor.device_1': { device_id: 'plug', entity_id: 'sensor.device_1' },
        'sensor.device_2': { device_id: 'strip', entity_id: 'sensor.device_2' },
        'sensor.device_3': { device_id: 'strip', entity_id: 'sensor.device_3' },
      },
      formatEntityName: ({ entity_id: id }) => (id.endsWith('2') ? 'Left outlet' : 'Right outlet'),
      states: Object.fromEntries(
        ids.map(id => [id, createTestEntity({ entity_id: id, state: '1' })])
      ),
    })
    const unnamed = ids.slice(0, 3).map(id => ({ stat_consumption: id }))
    answerEnergy(hass, { ...preferences, device_consumption: unnamed }, {}, statistics)

    await renderCard(new Ranking(), {}, hass)
    await screen.findAllByShadowRole('listitem')
    const result = readItems().map(item => item?.replace(/ \d.*$/u, ''))

    expect(result).toEqual([
      'Server rack',
      'Power strip · Left outlet',
      'Power strip · Right outlet',
    ])
  })

  it('lists the five top devices first', async () => {
    await show('device')

    const result = readItems()

    expect([result.length, result[0]]).toEqual([5, 'Device 1 588.0 kWh Office ± 0%'])
  })

  it('adds nothing after the cost where there is nothing to compare with', async () => {
    await show('device', {
      ...statistics,
      'sensor.device_1': createTestRows('2026-12-31T00:00:00Z', to, 700),
    })
    const [result] = readItems()

    expect(result).toBe('Device 1 7700 kWh Office')
  })

  it('shows all on request', async () => {
    const user = userEvent.setup()
    await show('device')

    await user.click(screen.getByShadowRole('button', { name: 'Show all 7' }))
    const result = screen.getAllByShadowRole('listitem')

    expect(result).toHaveLength(7)
  })

  it('adds up rooms and keeps what nobody measured apart', async () => {
    await show('room')

    const result = readItems().map(item => item?.replace(/ kWh.*$/u, ''))

    expect(result).toEqual(['No room 1764', 'Office 588.0', 'Not measured 1008'])
  })

  it('opens the details of a device', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    await show('device')

    await user.click(screen.getByShadowRole('button', { name: /Device 1/u }))

    expect(onMoreInfo).toHaveBeenCalled()
  })

  it('says until when a device that fell behind reaches', async () => {
    await show('device', {
      ...statistics,
      'sensor.device_1': createTestRows(from, '2026-12-30T00:00:00Z', 7),
    })

    const result = readItems().find(item => item?.startsWith('Device 1'))

    expect(result).toContain('Office · until Dec 30')
  })

  it('shows fewer again on request', async () => {
    const user = userEvent.setup()
    await show('device')

    await user.click(screen.getByShadowRole('button', { name: 'Show all 7' }))
    await user.click(screen.getByShadowRole('button', { name: 'Show less' }))
    const result = screen.getAllByShadowRole('listitem')

    expect(result).toHaveLength(5)
  })

  it('marks the money of a device as estimated where the price changes', async () => {
    const hass = createTestHass(home)
    const sources = [
      { entity_energy_price: 'sensor.price', stat_energy_from: 'sensor.grid', type: 'grid' },
    ]
    answerEnergy(
      hass,
      { ...preferences, energy_sources: sources },
      { cost_sensors: { 'sensor.grid': 'sensor.cost' } },
      { ...statistics, 'sensor.cost': createTestRows(from, to, 20) }
    )

    await renderCard(new Ranking(), {}, hass)
    const result = await screen.findAllByShadowText(/≈/u)

    expect(result).toHaveLength(5)
  })

  it('needs no options in the card picker', () => {
    const result = Ranking.getStubConfig()

    expect(result).toEqual({})
  })

  it('says so without readings', async () => {
    const hass = createTestHass(home)
    answerEnergy(hass, preferences)

    await renderCard(new Ranking(), {}, hass)
    const result = await screen.findByShadowText('No data for this time')

    expect(result).toBeInTheDocument()
  })

  it('says so when Home Assistant cannot answer', async () => {
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))

    await renderCard(new Ranking(), {}, hass)
    const result = await screen.findByShadowText('Unable to load history')

    expect(result).toBeInTheDocument()
  })

  it('offers to list devices or rooms', () => {
    const result = Ranking.getConfigForm().schema.map(({ name }) => name)

    expect(result).toEqual(['by'])
  })

  it.each([
    ['devices', 'device', 5],
    // The office, those without a room, and what nobody measured.
    ['rooms', 'room', 3],
  ])('keeps the place of as many %s as the settings name', async (_, by, count) => {
    const hass = createTestHass(home)
    const answer = answerEnergy(hass, preferences).getMockImplementation() as Hass['callWS']
    spyOn(hass, 'callWS').mockImplementation(async message =>
      message.type === 'recorder/statistics_during_period'
        ? await new Promise<never>(() => undefined)
        : await answer(message)
    )

    await renderCard(new Ranking(), { by }, hass)
    await new Promise(resolve => setTimeout(resolve))
    const result = screen.getAllByShadowRole('listitem', { hidden: true })

    expect(result).toHaveLength(count)
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Ranking(), { by: 'device' }, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Ranking()

    await renderCard(card, { by: 'device' }, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
