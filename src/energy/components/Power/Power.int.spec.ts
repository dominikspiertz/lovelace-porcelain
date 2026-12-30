import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { fireEvent } from 'custom-card-helpers'
import { millisecondsToSeconds } from 'date-fns'
import { screen } from 'shadow-dom-testing-library'
import { isBusy } from '../../../shared/utils/testing/busy'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Power } from './Power'

describe('<porcelain-power>', () => {
  const power = createTestEntity({
    attributes: { unit_of_measurement: 'W' },
    entity_id: 'sensor.power',
    state: '250',
  })

  const config = { entity: 'sensor.power' }
  const states = { 'sensor.power': power }

  // 100 W for three hours, then 300 W for three hours.
  const history = {
    'sensor.power': [
      { lu: millisecondsToSeconds(Date.parse('2026-12-29T07:30:00Z')), s: '100' },
      { lu: millisecondsToSeconds(Date.parse('2026-12-29T10:30:00Z')), s: '300' },
    ],
  }

  beforeEach(() => {
    setSystemTime(new Date('2026-12-29T13:30:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  it('shows the power that is used now', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(history)

    await renderCard(new Power(), config, hass)
    const figure = screen.getByShadowRole('status')

    expect(figure).toHaveTextContent('250W')
  })

  it('adds up several meters and says how many', async () => {
    const other = createTestEntity({
      attributes: { unit_of_measurement: 'kW' },
      entity_id: 'sensor.other',
      state: '1',
    })
    const hass = createTestHass({ states: { ...states, 'sensor.other': other } })
    spyOn(hass, 'callWS').mockResolvedValueOnce(history)

    await renderCard(new Power(), { meters: ['sensor.power', 'sensor.other'] }, hass)
    const figure = screen.getByShadowRole('status')

    expect(figure).toHaveTextContent('1250.0W')
    expect(screen.getByShadowText(/^2 meters/u)).toBeInTheDocument()
  })

  it.each([
    ['lowest', '100 W'],
    ['average', '200 W'],
    ['highest', '300 W'],
  ])('shows the %s power of the last hours', async (_, reading) => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(history)

    await renderCard(new Power(), config, hass)
    const stat = await screen.findByShadowText(reading)

    expect(stat).toBeInTheDocument()
  })

  it('leads where the card says', async () => {
    const user = userEvent.setup()
    const push = spyOn(globalThis.history, 'pushState')
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({})

    await renderCard(new Power(), { ...config, navigation_path: '/porcelain/energy' }, hass)
    await user.click(screen.getByShadowRole('button'))

    expect(push.mock.lastCall?.[2]).toBe('/porcelain/energy')
  })

  it('asks for as many hours as chosen', async () => {
    const hass = createTestHass({ states })
    const callWs = spyOn(hass, 'callWS').mockResolvedValueOnce(history)

    await renderCard(new Power(), { ...config, hours_to_show: 2 }, hass)

    expect(callWs).toHaveBeenNthCalledWith(1, {
      end_time: '2026-12-29T13:30:00.000Z',
      entity_ids: ['sensor.power'],
      minimal_response: true,
      no_attributes: true,
      start_time: '2026-12-29T11:30:00.000Z',
      type: 'history/history_during_period',
    })
  })

  it('says since when there are readings when they began later', async () => {
    const hass = createTestHass({ states })
    const [, later] = history['sensor.power']
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.power': [later] })

    await renderCard(new Power(), config, hass)
    const note = await screen.findByShadowText('since 11:30')

    expect(note).toBeInTheDocument()
  })

  it.each([
    ['there are no readings', 'No data for this time', '250', {}],
    ['the sensor is not reachable', 'Unavailable', 'unavailable', history],
  ])('says that %s', async (_, message, state, answer) => {
    const hass = createTestHass({ states: { 'sensor.power': { ...power, state } } })
    spyOn(hass, 'callWS').mockResolvedValueOnce(answer)

    await renderCard(new Power(), config, hass)
    const note = await screen.findByShadowText(message)

    expect(note).toBeInTheDocument()
  })

  it('says that the sensor is missing', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockResolvedValueOnce({})

    await renderCard(new Power(), config, hass)
    const note = await screen.findByShadowText('Entity not found')

    expect(note).toBeInTheDocument()
  })

  it('shows a dash instead of a value while the sensor is not reachable', async () => {
    const hass = createTestHass({ states: { 'sensor.power': { ...power, state: 'unavailable' } } })
    spyOn(hass, 'callWS').mockResolvedValueOnce(history)

    await renderCard(new Power(), config, hass)
    const figure = screen.getByShadowRole('status')

    expect(figure).toHaveTextContent('–')
  })

  it('says that the history could not be loaded', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValueOnce(new Error('Connection lost'))

    await renderCard(new Power(), config, hass)
    const note = await screen.findByShadowText('Unable to load history')

    expect(note).toBeInTheDocument()
  })

  it('shows the history although another entity changes while it loads', async () => {
    const powerCard = new Power()
    const lamp = createTestEntity({ entity_id: 'light.desk', state: 'on' })
    const home = { ...states, 'light.desk': lamp }
    const hass = createTestHass({ states: home })
    const { promise, resolve } = Promise.withResolvers<typeof history>()
    spyOn(hass, 'callWS').mockReturnValueOnce(promise)
    await renderCard(powerCard, config, hass)

    resolve(history)
    powerCard.hass = { ...hass, states: { ...home, 'light.desk': { ...lamp, state: 'off' } } }
    const average = await screen.findByShadowText('200 W')

    expect(average).toBeInTheDocument()
  })

  it('stops asking after it has left the page', async () => {
    const powerCard = new Power()
    const hass = createTestHass({ states })
    const callWs = spyOn(hass, 'callWS').mockResolvedValueOnce(history)
    await renderCard(powerCard, config, hass)
    callWs.mockClear()

    powerCard.remove()
    fireEvent(globalThis.window, 'connection-status', 'connected')

    expect(callWs).not.toHaveBeenCalled()
  })

  it('asks again when it returns to the page', async () => {
    const powerCard = new Power()
    const hass = createTestHass({ states })

    const callWs = spyOn(hass, 'callWS')
      .mockResolvedValueOnce(history)
      .mockResolvedValueOnce(history)

    await renderCard(powerCard, config, hass)
    powerCard.remove()
    setSystemTime(new Date('2026-12-29T14:30:00Z'))

    document.body.append(powerCard)

    expect(callWs).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ end_time: '2026-12-29T14:30:00.000Z' })
    )
  })

  it('opens the details of the sensor', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce(history)
    await renderCard(new Power(), config, hass)

    await user.click(screen.getByShadowRole('button'))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.power' } })
    )
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Power(), config, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Power()

    await renderCard(card, config, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
