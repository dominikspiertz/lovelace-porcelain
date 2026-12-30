import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { isBusy } from '../../../shared/utils/testing/busy'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { createTestMeterRows } from '../../../shared/utils/testing/statistics.fixtures'
import { EnergyHistory } from './EnergyHistory'

describe('<porcelain-energy-history>', () => {
  const meter = createTestEntity({ entity_id: 'sensor.meter', state: '1000' })
  const config = { entity: 'sensor.meter' }
  const states = { 'sensor.meter': meter }
  const rows = createTestMeterRows('2026-11-20T00:00:00Z', '2026-12-29T12:00:00Z')

  beforeEach(() => {
    setSystemTime(new Date('2026-12-29T13:30:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  it('begins with the average day of a month and its total', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new EnergyHistory(), config, hass)

    const summary = await screen.findByShadowRole('button', {
      name: 'Average per day 24.0 kWh Total 710.0 kWh',
    })

    expect(summary).toBeEnabled()
  })

  it.each([
    ['24 h', 'hour', '2026-12-28T12:00:00.000Z'],
    ['Year', 'month', '2025-11-30T23:00:00.000Z'],
  ])('asks for the readings of %s', async (name, period, startTime) => {
    const user = userEvent.setup()
    const hass = createTestHass({ states })

    const callWs = spyOn(hass, 'callWS')
      .mockResolvedValueOnce({ 'sensor.meter': rows })
      .mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new EnergyHistory(), config, hass)

    await user.click(screen.getByShadowRole('button', { name }))

    expect(callWs).toHaveBeenNthCalledWith(2, {
      period,
      start_time: startTime,
      statistic_ids: ['sensor.meter'],
      type: 'recorder/statistics_during_period',
      types: ['change'],
      units: { energy: 'kWh' },
    })
  })

  it('marks the chosen time', async () => {
    const user = userEvent.setup()
    const hass = createTestHass({ states })

    spyOn(hass, 'callWS')
      .mockResolvedValueOnce({ 'sensor.meter': rows })
      .mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new EnergyHistory(), config, hass)

    await user.click(screen.getByShadowRole('button', { name: 'Year' }))
    const pressed = screen.getByShadowRole('button', { pressed: true })

    expect(pressed).toHaveAccessibleName('Year')
  })

  it('shows the use of the day that a person points at', async () => {
    const user = userEvent.setup()
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })
    await renderCard(new EnergyHistory(), config, hass)
    const slider = await screen.findByShadowRole('slider', { name: 'Average per day' })
    slider.focus()

    await user.keyboard('{ArrowLeft}')
    const summary = screen.getByShadowRole('button', { name: /^Mon, Dec 28 24.0 kWh/u })

    expect(summary).toBeEnabled()
  })

  it.each([
    ['the page takes over the finger to scroll', fireEvent.pointerCancel],
    ['the keyboard moves on', fireEvent.blur],
  ])('goes back to the average when %s', async (_, leave) => {
    const user = userEvent.setup()
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })
    await renderCard(new EnergyHistory(), config, hass)
    const slider = await screen.findByShadowRole('slider')
    slider.focus()
    await user.keyboard('{ArrowLeft}')

    leave(slider)
    const summary = await screen.findByShadowRole('button', { name: /^Average per day/u })

    expect(summary).toBeEnabled()
  })

  describe('a pointer on the chart', () => {
    beforeEach(() => {
      // happy-dom has no layout, so the chart gets a place on the page: 10 pixels per day.
      spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 300, 100)
      )
    })

    it('goes back to the average when the pointer leaves the chart', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states })
      spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

      await renderCard(new EnergyHistory(), config, hass)
      const slider = await screen.findByShadowRole('slider')
      await user.pointer({ coords: { clientX: 285, clientY: 50 }, target: slider })

      await user.pointer({ target: document.body })
      const summary = screen.getByShadowRole('button', { name: /^Average per day/u })

      expect(summary).toBeEnabled()
    })

    it('follows a finger along the chart', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states })
      spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

      await renderCard(new EnergyHistory(), config, hass)
      const slider = await screen.findByShadowRole('slider')

      await user.pointer({
        coords: { clientX: 285, clientY: 50 },
        keys: '[TouchA>]',
        target: slider,
      })

      expect(slider).toHaveAttribute('aria-valuetext', 'Mon, Dec 28: 24.0 kWh')
    })
  })

  it.each([
    ['there are no readings', 'No data for this time', states],
    ['the meter is missing', 'Entity not found', {}],
  ])('says that %s', async (_, text, homeStates) => {
    const hass = createTestHass({ states: homeStates })
    spyOn(hass, 'callWS').mockResolvedValueOnce({})

    await renderCard(new EnergyHistory(), config, hass)
    const message = await screen.findByShadowText(text)

    expect(message).toBeInTheDocument()
  })

  it('says that the history could not be loaded', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValueOnce(new Error('Connection lost'))

    await renderCard(new EnergyHistory(), config, hass)
    const message = await screen.findByShadowText('Unable to load history')

    expect(message).toBeInTheDocument()
  })

  it('says that the meter is missing once somebody renames it', async () => {
    const card = new EnergyHistory()
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({})
    await renderCard(card, config, hass)
    await screen.findByShadowText('No data for this time')

    card.hass = { ...hass, states: { 'sensor.renamed': meter } }
    const message = await screen.findByShadowText('Entity not found')

    expect(message).toBeInTheDocument()
  })

  it('opens the details of the meter', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })
    await renderCard(new EnergyHistory(), config, hass)

    await user.click(await screen.findByShadowRole('button', { name: /Total/u }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.meter' } })
    )
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new EnergyHistory(), config, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new EnergyHistory()

    await renderCard(card, config, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
