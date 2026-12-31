import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { isBusy } from '../../../shared/utils/testing/busy'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { createTestMeterRows } from '../../../shared/utils/testing/statistics.fixtures'
import { Consumers } from './Consumers'

describe('<porcelain-consumers>', () => {
  const kettle = createTestEntity({ entity_id: 'sensor.kettle', state: '10' })
  const heater = createTestEntity({ entity_id: 'sensor.heater', state: '900' })
  const states = { 'sensor.heater': heater, 'sensor.kettle': kettle }

  const preferences = {
    device_consumption: [
      { name: 'Kettle', stat_consumption: 'sensor.kettle' },
      { name: 'Heater', stat_consumption: 'sensor.heater' },
    ],
  }

  // The kettle runs since this noon, the heater since last week.
  const statistics = {
    'sensor.heater': createTestMeterRows('2026-12-20T00:00:00Z', '2026-12-29T12:00:00Z'),
    'sensor.kettle': createTestMeterRows('2026-12-29T11:00:00Z', '2026-12-29T12:00:00Z'),
  }

  beforeEach(() => {
    setSystemTime(new Date('2026-12-29T13:30:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  it('lists the devices of the energy dashboard, the greatest use first', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(preferences).mockResolvedValueOnce(statistics)

    await renderCard(new Consumers(), {}, hass)
    const items = await screen.findAllByShadowRole('listitem')
    const uses = items.map(({ textContent }) => textContent?.replaceAll(/\s+/gu, ' ').trim())

    expect(uses).toEqual(['Heater 14.0 kWh', 'Kettle 2.0 kWh'])
  })

  it('shows the use of last week on request', async () => {
    const user = userEvent.setup()
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(preferences).mockResolvedValueOnce(statistics)
    await renderCard(new Consumers(), {}, hass)
    await screen.findByShadowRole('list')

    await user.click(screen.getByShadowRole('button', { name: 'Last week' }))
    const items = screen.getAllByShadowRole('listitem')
    const uses = items.map(({ textContent }) => textContent?.replaceAll(/\s+/gu, ' ').trim())

    expect(uses).toEqual(['Heater 168.0 kWh'])
  })

  it('shows no more devices than chosen', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(preferences).mockResolvedValueOnce(statistics)

    await renderCard(new Consumers(), { max: 1 }, hass)
    await screen.findByShadowRole('list')
    const missing = screen.queryByShadowRole('button', { name: /^Kettle/u })

    expect(missing).not.toBeInTheDocument()
  })

  it('shows chosen sensors without the energy dashboard', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)

    await renderCard(new Consumers(), { entities: ['sensor.gone', 'sensor.kettle'] }, hass)
    const device = await screen.findByShadowRole('button', { name: /2.0 kWh$/u })

    expect(device).toHaveAccessibleName(`${kettle.attributes.friendly_name} 2.0 kWh`)
  })

  it('tells how a device gets here when nobody has set up the energy dashboard', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValueOnce({ code: 'not_found', message: 'No prefs' })

    await renderCard(new Consumers(), {}, hass)
    const message = await screen.findByShadowText(/^Add your devices/u)

    expect(message).toBeInTheDocument()
  })

  it('says that no device has a reading', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(preferences).mockResolvedValueOnce({})

    await renderCard(new Consumers(), {}, hass)
    const message = await screen.findByShadowText('No data for this time')

    expect(message).toBeInTheDocument()
  })

  it('says that the history could not be loaded', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValueOnce(new Error('Connection lost'))

    await renderCard(new Consumers(), {}, hass)
    const message = await screen.findByShadowText('Unable to load history')

    expect(message).toBeInTheDocument()
  })

  it('opens the details of a device', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(preferences).mockResolvedValueOnce(statistics)
    await renderCard(new Consumers(), {}, hass)

    await user.click(await screen.findByShadowRole('button', { name: /^Kettle/u }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.kettle' } })
    )
  })

  it('keeps the place of as many devices as the settings name', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS')
      .mockResolvedValueOnce(preferences)
      .mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Consumers(), {}, hass)
    await new Promise(resolve => setTimeout(resolve))
    const result = screen.getAllByShadowRole('listitem', { hidden: true })

    expect(result).toHaveLength(2)
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Consumers(), {}, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Consumers()

    await renderCard(card, {}, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
