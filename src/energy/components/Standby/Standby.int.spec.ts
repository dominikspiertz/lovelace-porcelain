import { afterEach, beforeEach, describe, expect, it, setSystemTime, spyOn } from 'bun:test'
import { screen } from 'shadow-dom-testing-library'
import { isBusy } from '../../../shared/utils/testing/busy'
import { answerEnergy, createTestRows } from '../../../shared/utils/testing/energy.fixtures'
import { createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Standby } from './Standby'

describe('<porcelain-standby>', () => {
  beforeEach(() => {
    setSystemTime(new Date('2026-12-31T11:00:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  const preferences = {
    energy_sources: [{ number_energy_price: 0.5, stat_energy_from: 'sensor.grid', type: 'grid' }],
  }
  const info = { cost_sensors: { 'sensor.grid': 'sensor.cost' } }
  const from = '2026-12-01T00:00:00Z'
  const to = '2026-12-31T00:00:00Z'
  const statistics = {
    'sensor.cost': createTestRows(from, to, 0.1),
    'sensor.grid': createTestRows(from, to, 0.2),
  }

  const show = async (data = statistics) => {
    const hass = createTestHass()
    answerEnergy(hass, preferences, info, data)
    await renderCard(new Standby(), {}, hass)
  }

  it('estimates the power that always runs', async () => {
    await show()

    const result = await screen.findByShadowText(/200/u)

    expect(result).toHaveTextContent('≈ 200W')
  })

  it('says what that costs in a year', async () => {
    await show()

    const result = await screen.findByShadowText(/€/u)

    expect(result).toHaveTextContent('≈ €876')
  })

  it('asks for more days before it estimates', async () => {
    await show({ 'sensor.cost': [], 'sensor.grid': [] })

    const result = await screen.findByShadowText(/three full days/u)

    expect(result).toBeInTheDocument()
  })

  it('needs no options in the card picker', () => {
    const result = Standby.getStubConfig()

    expect(result).toEqual({})
  })

  it('asks the devices where no grid meter is set up', async () => {
    const hass = createTestHass()
    const devices = [{ stat_consumption: 'sensor.grid' }]
    answerEnergy(hass, { device_consumption: devices }, {}, statistics)

    await renderCard(new Standby(), {}, hass)
    const result = await screen.findByShadowText(/200/u)

    expect(result).toHaveTextContent('≈ 200W')
  })

  it('says so when Home Assistant cannot answer', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))

    await renderCard(new Standby(), {}, hass)
    const result = await screen.findByShadowText('Unable to load history')

    expect(result).toBeInTheDocument()
  })

  it('says that it is loading until the answer is there', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockImplementation(async () => await new Promise<never>(() => undefined))

    await renderCard(new Standby(), {}, hass)
    const result = isBusy()

    expect(result).toBe(true)
  })

  it('stops loading when Home Assistant cannot answer', async () => {
    const hass = createTestHass()
    spyOn(hass, 'callWS').mockRejectedValue(new Error('broken'))
    const card = new Standby()

    await renderCard(card, {}, hass)
    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
