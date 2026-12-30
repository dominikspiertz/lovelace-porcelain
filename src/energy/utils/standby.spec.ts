import { describe, expect, it } from 'bun:test'
import { createTestRows } from '../../shared/utils/testing/energy.fixtures'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { toSetup } from './setup'
import { toStandby } from './standby'

describe('toStandby', () => {
  const hass = createTestHass()
  const setup = toSetup(
    {
      energy_sources: [{ number_energy_price: 0.5, stat_energy_from: 'sensor.grid', type: 'grid' }],
    },
    { cost_sensors: { 'sensor.grid': 'sensor.cost' } }
  )
  const from = '2026-12-01T23:00:00Z'
  const to = '2026-12-05T23:00:00Z'

  it('takes the quiet hours of full days', () => {
    const statistics = {
      'sensor.cost': createTestRows(from, to, 0.125),
      'sensor.grid': createTestRows(from, to, 0.25),
    }

    const result = toStandby(hass, setup, statistics)

    expect(result).toEqual({ costPerYear: 1095, perDay: 6, perYear: 2190, watts: 250 })
  })

  it('has no cost without a recorded one', () => {
    const result = toStandby(hass, setup, { 'sensor.grid': createTestRows(from, to, 0.2) })

    expect(result?.costPerYear).toBeUndefined()
  })

  it('does not take a meter correction for a quiet hour', () => {
    const rows = (createTestRows(from, to, 0.25) ?? []).map((row, index) =>
      index % 24 === 0 ? { ...row, change: -20 } : row
    )

    const result = toStandby(hass, setup, { 'sensor.grid': rows })

    expect(result?.watts).toBe(250)
  })

  it('needs three full days', () => {
    const rows = createTestRows(from, '2026-12-03T23:00:00Z', 0.2)

    const result = toStandby(hass, setup, { 'sensor.grid': rows })

    expect(result).toBeUndefined()
  })
})
