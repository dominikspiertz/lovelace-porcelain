import { afterEach, beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { isBusy } from '../../../shared/utils/testing/busy'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { createTestMeterRows } from '../../../shared/utils/testing/statistics.fixtures'
import { Energy } from './Energy'

describe('<porcelain-energy>', () => {
  const meter = createTestEntity({ entity_id: 'sensor.meter', state: '1000' })
  const config = { entity: 'sensor.meter' }
  const states = { 'sensor.meter': meter }
  // From before last Monday to the newest complete hour of this Tuesday.
  const rows = createTestMeterRows('2026-12-20T00:00:00Z', '2026-12-29T12:00:00Z')

  beforeEach(() => {
    setSystemTime(new Date('2026-12-29T13:30:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  it('shows the use of this week', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new Energy(), config, hass)
    await screen.findByShadowText('until 14:00')
    const figure = screen.getByShadowRole('status')

    expect(figure).toHaveTextContent('38.0kWh')
  })

  it.each([
    ['today', '14.0 kWh'],
    ['yesterday', '24.0 kWh'],
    ['last week', '168.0 kWh'],
  ])('shows the use of %s', async (_, use) => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new Energy(), config, hass)
    const stat = await screen.findByShadowText(use)

    expect(stat).toBeInTheDocument()
  })

  it.each([
    ['as much as last week', '± 0% vs. last week by then', 0],
    ['more than last week', '↑ 5% vs. last week by then', 2],
    ['less than last week', '↓ 1% vs. last week by then', -0.5],
  ])('says in percent when it was %s', async (_, message, difference) => {
    const hass = createTestHass({ states })
    const [newest, ...others] = rows.toReversed()
    const changed = { change: 1 + difference, end: newest?.end ?? 0, start: newest?.start ?? 0 }
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': [...others.reverse(), changed] })

    await renderCard(new Energy(), config, hass)
    const comparison = await screen.findByShadowText(/vs\. last week by then/u)

    expect(comparison).toHaveTextContent(message)
  })

  it('does not compare with a week that it knows only in part', async () => {
    const hass = createTestHass({ states })
    const recentRows = createTestMeterRows('2026-12-24T00:00:00Z', '2026-12-29T12:00:00Z')
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': recentRows })

    await renderCard(new Energy(), config, hass)
    const comparison = await screen.findByShadowText(/^No complete readings before/u)

    expect(comparison).toBeInTheDocument()
  })

  it('begins the week on the day that the profile names', async () => {
    const locale = { ...createTestHass().locale, first_weekday: 'sunday' as const }
    const hass = createTestHass({ locale, states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new Energy(), config, hass)
    await screen.findByShadowText('until 14:00')
    const [first] = screen.getAllByShadowRole('listitem')

    expect(first).toHaveTextContent('Sunday')
  })

  it('reads every day aloud, with a dash for those to come', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': rows })

    await renderCard(new Energy(), config, hass)
    const day = await screen.findByShadowText('Sunday: This week –, Last week 24.0 kWh')

    expect(day).toBeInTheDocument()
  })

  it('names the day of the newest reading when it is an old one', async () => {
    const hass = createTestHass({ states })
    const oldRows = createTestMeterRows('2026-12-20T00:00:00Z', '2026-12-27T12:00:00Z')
    spyOn(hass, 'callWS').mockResolvedValueOnce({ 'sensor.meter': oldRows })

    await renderCard(new Energy(), config, hass)
    const note = await screen.findByShadowText(/^until Dec 27.* 14:00$/u)

    expect(note).toBeInTheDocument()
  })

  it('says that there are no readings', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockResolvedValueOnce({})

    await renderCard(new Energy(), config, hass)
    const message = await screen.findByShadowText('No data for this time')

    expect(message).toBeInTheDocument()
  })

  it('says that the history could not be loaded', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValueOnce(new Error('Connection lost'))

    await renderCard(new Energy(), config, hass)
    const note = await screen.findByShadowText('Unable to load history')

    expect(note).toBeInTheDocument()
  })

  it('says that the meter is missing', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockResolvedValueOnce({})

    await renderCard(new Energy(), config, hass)
    const note = screen.getByShadowText('Entity not found')

    expect(note).toBeInTheDocument()
  })

  it('says that the meter is missing once somebody renames it', async () => {
    const card = new Energy()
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
    await renderCard(new Energy(), { ...config, name: 'Our home' }, hass)

    await user.click(screen.getByShadowRole('button', { name: 'Our home' }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'sensor.meter' } })
    )
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Energy(), config, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass({ states })
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Energy()

    await renderCard(card, config, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
