import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { fireEvent } from 'custom-card-helpers'
import { hoursToMilliseconds } from 'date-fns'
import { screen } from 'shadow-dom-testing-library'
import { isBusy } from '../../../shared/utils/testing/busy'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Climate } from './Climate'

describe('<porcelain-climate>', () => {
  const home = {
    areas: {
      bath: {
        area_id: 'bath',
        humidity_entity_id: 'sensor.humidity',
        name: 'Bath',
        temperature_entity_id: 'sensor.temperature',
      },
    },
    states: {
      'sensor.humidity': createTestEntity({
        attributes: { unit_of_measurement: '%' },
        entity_id: 'sensor.humidity',
        state: '75',
      }),
      'sensor.temperature': createTestEntity({
        attributes: { unit_of_measurement: '°C' },
        entity_id: 'sensor.temperature',
        state: '21',
      }),
    },
  }

  // The two newest complete hours at half past two in Berlin.
  const noon = Date.parse('2026-12-29T11:00:00Z')
  const one = noon + hoursToMilliseconds(1)
  const two = one + hoursToMilliseconds(1)

  const statistics = {
    'sensor.humidity': [
      { end: one, max: 58, mean: 55, min: 52, start: noon },
      { end: two, max: 78, mean: 75, min: 72, start: one },
    ],
    'sensor.temperature': [
      { end: one, max: 20.4, mean: 20, min: 19.5, start: noon },
      { end: two, max: 21.5, mean: 21, min: 20.5, start: one },
    ],
  }

  beforeEach(() => {
    setSystemTime(new Date('2026-12-29T13:30:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  it('shows the lowest and highest temperature of the room', async () => {
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)

    await renderCard(new Climate(), {}, hass)
    const room = await screen.findByShadowRole('button', { name: 'Bath 19.5 – 21.5 °C' })

    expect(room).toBeEnabled()
  })

  it('says for how long the room has been humid', async () => {
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)

    await renderCard(new Climate(), {}, hass)
    const room = await screen.findByShadowRole('button', { name: /1 h above 70% in a row$/u })

    expect(room).toBeEnabled()
  })

  it('asks for the last 24 hours and the one before', async () => {
    const hass = createTestHass(home)
    const callWs = spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)

    await renderCard(new Climate(), {}, hass)

    expect(callWs).toHaveBeenNthCalledWith(1, {
      period: 'hour',
      start_time: '2026-12-28T12:00:00.000Z',
      statistic_ids: ['sensor.humidity', 'sensor.temperature'],
      type: 'recorder/statistics_during_period',
      types: ['max', 'mean', 'min'],
    })
  })

  it('asks for a month when a person chooses one', async () => {
    const user = userEvent.setup()
    const hass = createTestHass(home)

    const callWs = spyOn(hass, 'callWS')
      .mockResolvedValueOnce(statistics)
      .mockResolvedValueOnce(statistics)

    await renderCard(new Climate(), {}, hass)

    await user.click(screen.getByShadowRole('button', { name: 'Month' }))

    expect(callWs).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ start_time: '2026-11-28T23:00:00.000Z' })
    )
  })

  it('shows no old curve under a newly chosen time', async () => {
    const user = userEvent.setup()
    const hass = createTestHass(home)

    spyOn(hass, 'callWS')
      .mockResolvedValueOnce(statistics)
      .mockReturnValueOnce(new Promise(() => undefined))

    await renderCard(new Climate(), {}, hass)
    await screen.findAllByShadowRole('slider')

    await user.click(screen.getByShadowRole('button', { name: 'Week' }))
    const sliders = screen.queryAllByShadowRole('slider')

    expect(sliders).toEqual([])
  })

  it('reads the same hour in every chart when a person points at one', async () => {
    const user = userEvent.setup()
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)
    await renderCard(new Climate(), {}, hass)
    const temperature = await screen.findByShadowRole('slider', { name: 'Temperature' })
    temperature.focus()

    await user.keyboard('{ArrowLeft}')
    const humidity = screen.getByShadowRole('slider', { name: 'Humidity' })

    expect(humidity).toHaveAttribute('aria-valuetext', 'Tue 12:00: Bath 55%')
  })

  it('goes back to the whole time when a person leaves the chart', async () => {
    const user = userEvent.setup()
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)
    await renderCard(new Climate(), {}, hass)
    const temperature = await screen.findByShadowRole('slider', { name: 'Temperature' })
    temperature.focus()
    await user.keyboard('{ArrowLeft}')

    await user.keyboard('{Escape}')
    const room = screen.getByShadowRole('button', { name: 'Bath 19.5 – 21.5 °C' })

    expect(room).toBeEnabled()
  })

  it('says that a sensor recorded nothing', async () => {
    const hass = createTestHass(home)

    spyOn(hass, 'callWS').mockResolvedValueOnce({
      'sensor.humidity': statistics['sensor.humidity'],
    })

    await renderCard(new Climate(), {}, hass)
    const room = await screen.findByShadowRole('button', { name: 'Bath No data for this time' })

    expect(room).toBeEnabled()
  })

  it('says that the history could not be loaded', async () => {
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockRejectedValueOnce(new Error('Connection lost'))

    await renderCard(new Climate(), {}, hass)
    const message = await screen.findByShadowText('Unable to load history')

    expect(message).toBeInTheDocument()
  })

  it('loads the history again once Home Assistant is back', async () => {
    const hass = createTestHass(home)

    spyOn(hass, 'callWS')
      .mockRejectedValueOnce(new Error('Connection lost'))
      .mockResolvedValueOnce(statistics)

    await renderCard(new Climate(), {}, hass)
    await screen.findByShadowText('Unable to load history')

    fireEvent(globalThis.window, 'connection-status', 'connected')
    const room = await screen.findByShadowRole('button', { name: 'Bath 19.5 – 21.5 °C' })

    expect(room).toBeEnabled()
  })

  it('opens the details of the sensor behind a curve', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockResolvedValueOnce(statistics)
    await renderCard(new Climate(), {}, hass)

    await user.click(await screen.findByShadowRole('button', { name: 'Bath 19.5 – 21.5 °C' }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.temperature' } })
    )
  })

  it('says how a room gets here when none has a sensor', async () => {
    await renderCard(new Climate(), {}, createTestHass())
    const message = screen.getByShadowText(/^Choose a temperature or humidity sensor/u)

    expect(message).toBeInTheDocument()
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Climate(), {}, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass(home)
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Climate()

    await renderCard(card, {}, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
