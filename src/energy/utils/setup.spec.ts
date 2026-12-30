import { describe, expect, it, spyOn } from 'bun:test'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { fetchSetup, toSetup } from './setup'

describe('setup', () => {
  describe('toSetup', () => {
    it.each([
      ['a fixed price', { number_energy_price: 0.3 }, { kind: 'fixed', value: 0.3 }],
      [
        'a price sensor',
        { entity_energy_price: 'sensor.p' },
        { entity: 'sensor.p', kind: 'sensor' },
      ],
      ['a cost sensor of its own', { stat_cost: 'sensor.c' }, { kind: 'cost' }],
      ['no price', {}, { kind: 'none' }],
    ])('reads %s', (_, source, price) => {
      const preferences = {
        energy_sources: [{ ...source, stat_energy_from: 'sensor.a', type: 'grid' }],
      }

      const result = toSetup(preferences, {}).grid[0]?.price

      expect<unknown>(result).toEqual(price)
    })

    it('takes the recorded cost of a meter with a price', () => {
      const preferences = {
        energy_sources: [
          { number_energy_price: 0.3, stat_energy_from: 'sensor.a', type: 'grid' },
          { stat_energy_to: 'sensor.b', type: 'grid' },
          { stat_energy_from: 'sensor.sun', type: 'solar' },
        ],
      }

      const result = toSetup(preferences, { cost_sensors: { 'sensor.a': 'sensor.a_cost' } })

      expect(result).toMatchObject({
        grid: [{ cost: 'sensor.a_cost', id: 'sensor.a' }],
        hasOwnSupply: true,
      })
    })
  })

  describe('fetchSetup', () => {
    it('is empty before the energy dashboard is set up', async () => {
      const hass = createTestHass()
      spyOn(hass, 'callWS').mockRejectedValue({ code: 'not_found' })

      const result = await fetchSetup(hass)

      expect(result).toEqual({ devices: [], grid: [], hasOwnSupply: false })
    })

    it('passes on any other error', async () => {
      const result = fetchSetup(createTestHass())

      await expect(result).rejects.toThrow('No answer')
    })
  })
})
