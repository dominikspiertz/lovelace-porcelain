import { afterEach, beforeEach, describe, expect, it, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import type { Hass } from '../../../shared/utils/hass.types'
import { isBusy } from '../../../shared/utils/testing/busy'
import { answerEnergy, createTestRows } from '../../../shared/utils/testing/energy.fixtures'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Usage } from './Usage'

describe('<porcelain-usage>', () => {
  beforeEach(() => {
    setSystemTime(new Date('2026-12-31T11:00:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  const grid = { number_energy_price: 0.5, stat_energy_from: 'sensor.grid', type: 'grid' }
  const other = { number_energy_price: 0.5, stat_energy_from: 'sensor.other', type: 'grid' }
  const info = {
    cost_sensors: { 'sensor.grid': 'sensor.cost', 'sensor.other': 'sensor.other_cost' },
  }
  const from = '2025-01-01T00:00:00Z'
  const to = '2026-12-31T11:00:00Z'
  const statistics = {
    'sensor.cost': createTestRows(from, to, 0.5),
    'sensor.grid': createTestRows(from, to, 1),
    'sensor.other': createTestRows(from, to, 1),
    'sensor.other_cost': createTestRows(from, to, 0.5),
  }

  const show = async (sources = [grid], data = statistics) => {
    const hass = createTestHass()
    answerEnergy(hass, { energy_sources: sources }, info, data)
    await renderCard(new Usage(), {}, hass)
    await screen.findByShadowRole('slider')

    return hass
  }

  it('shows the energy of this week', async () => {
    await show()

    const result = screen.getByShadowRole('status')

    expect(result).toHaveTextContent('84.0kWh')
  })

  it('shows what that cost', async () => {
    await show()

    const result = screen.getByShadowText('€42.00')

    expect(result).toBeInTheDocument()
  })

  it('says since when the cost is recorded in place of a part of it', async () => {
    await show([grid], {
      ...statistics,
      'sensor.cost': createTestRows('2026-12-29T23:00:00Z', to, 0.5),
    })

    const result = screen.getByShadowText(/no total/u)

    expect(result).toHaveTextContent('Cost recorded only since Dec 30, so no total')
  })

  it('compares with the week before up to now', async () => {
    await show()

    const result = screen.getByShadowText(/vs\. last week by then/u)

    expect(result).toHaveTextContent('± 0% vs. last week by then')
  })

  it('says so when the week before has no complete readings', async () => {
    await show([grid], {
      ...statistics,
      'sensor.grid': createTestRows('2026-12-27T23:00:00Z', to, 1),
    })

    const result = screen.getByShadowText(/No complete readings before/u)

    expect(result).toBeInTheDocument()
  })

  it('says how many meters it adds up', async () => {
    await show([grid, other])

    const result = screen.getByShadowText('2 meters')

    expect(result).toBeInTheDocument()
  })

  it('names how many meters are not reachable', async () => {
    const hass = createTestHass({
      states: {
        'sensor.other': createTestEntity({ entity_id: 'sensor.other', state: 'unavailable' }),
      },
    })
    answerEnergy(hass, { energy_sources: [grid, other] }, info, statistics)

    await renderCard(new Usage(), {}, hass)
    const result = await screen.findByShadowText('1 of 2 meters')

    expect(result).toBeInTheDocument()
  })

  it('steps to an earlier period and compares it as a whole', async () => {
    const user = userEvent.setup()
    await show()

    await user.click(screen.getByShadowRole('button', { name: 'Earlier period' }))
    const result = await screen.findByShadowText(/vs\. the week before/u)

    expect(result).toBeInTheDocument()
  })

  it('comes back from an earlier period', async () => {
    const user = userEvent.setup()
    await show()

    await user.click(screen.getByShadowRole('button', { name: 'Earlier period' }))
    await user.click(screen.getByShadowRole('button', { name: 'Later period' }))
    const result = screen.getByShadowText('This week', { selector: 'strong' })

    expect(result).toBeInTheDocument()
  })

  it.each([
    ['Day', 'vs. yesterday by then'],
    ['Month', 'vs. last month by then'],
    ['Year', 'vs. last year by then'],
  ])('switches to the %s', async (period, text) => {
    const user = userEvent.setup()
    await show()

    await user.click(screen.getByShadowRole('button', { name: period }))
    const result = await screen.findByShadowText(new RegExp(text, 'u'))

    expect(result).toBeInTheDocument()
  })

  it('reads a bar of the chart with the keys', async () => {
    const user = userEvent.setup()
    await show()

    screen.getByShadowRole('slider').focus()
    await user.keyboard('{Home}')
    const result = screen.getByShadowRole('slider')

    expect(result).toHaveAttribute(
      'aria-valuetext',
      'Monday: This week 24.0 kWh, Last week 24.0 kWh'
    )
  })

  it('shows a dash without a reading', async () => {
    await show([grid], { 'sensor.grid': [] } as unknown as typeof statistics)

    const result = screen.getByShadowRole('status')

    expect(result).toHaveTextContent('–')
  })

  it('needs no options in the card picker', () => {
    const result = Usage.getStubConfig()

    expect(result).toEqual({})
  })

  it('draws again when a meter stops answering', async () => {
    const meter = createTestEntity({ entity_id: 'sensor.other', state: '1' })
    const hass = createTestHass({ states: { 'sensor.other': meter } })
    answerEnergy(hass, { energy_sources: [grid, other] }, info, statistics)
    const usage = new Usage()
    await renderCard(usage, {}, hass)
    await screen.findByShadowText('2 meters')

    usage.hass = { ...hass, states: { 'sensor.other': { ...meter, state: 'unavailable' } } }
    await usage.updateComplete
    const result = screen.getByShadowText('1 of 2 meters')

    expect(result).toBeInTheDocument()
  })

  it('says so when Home Assistant cannot answer', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))

    await renderCard(new Usage(), {}, hass)
    const result = await screen.findByShadowText('Unable to load history')

    expect(result).toBeInTheDocument()
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Usage(), {}, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Usage()

    await renderCard(card, {}, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })

  it('keeps the period switch and the stepper in use while it loads', async () => {
    const user = userEvent.setup()
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))
    await renderCard(new Usage(), {}, hass)

    await user.click(screen.getByShadowRole('button', { name: 'Earlier period' }))
    const result = screen.getByShadowText('Last week', { selector: 'strong' })

    expect(result).toBeInTheDocument()
  })

  it('shows a period it has loaded before at once', async () => {
    const user = userEvent.setup()
    await show()
    await user.click(screen.getByShadowRole('button', { name: 'Month' }))
    await screen.findByShadowText(/vs\. last month by then/u)

    await user.click(screen.getByShadowRole('button', { name: 'Week' }))
    const result = isBusy()

    expect(result).toBe(false)
  })

  it('leaves out the answer for a period that has been left', async () => {
    const user = userEvent.setup()
    const hass = createTestHass()
    const answers = answerEnergy(hass, { energy_sources: [grid] }, info, statistics)
    const answer = answers.getMockImplementation() as Hass['callWS']
    const held = Promise.withResolvers<void>()
    // The figures of the week arrive only after those of the month.
    answers.mockImplementation(async message => {
      const { start_time: start } = message as { start_time?: string }

      if (start?.startsWith('2026-12-20')) {
        await held.promise
      }

      return await answer(message)
    })
    const usage = new Usage()
    await renderCard(usage, {}, hass)
    await user.click(screen.getByShadowRole('button', { name: 'Month' }))
    await screen.findByShadowText(/vs\. last month by then/u)

    held.resolve()
    await new Promise(resolve => setTimeout(resolve))
    await usage.updateComplete
    const result = screen.getByShadowText(/by then/u)

    expect(result).toHaveTextContent('vs. last month by then')
  })
})
