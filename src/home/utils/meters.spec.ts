import { describe, expect, it } from 'bun:test'
import type { EnergyPreferences } from '../../shared/utils/energy-preferences.types'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import type { Meters } from './home.types'
import { findMeters } from './meters'

describe('meters', () => {
  describe('findMeters', () => {
    const energy = { device_class: 'energy' }
    const power = { device_class: 'power' }

    const hass = createTestHass({
      entities: {
        'sensor.energy': { device_id: 'meter', entity_id: 'sensor.energy' },
        'sensor.power': { device_id: 'meter', entity_id: 'sensor.power' },
      },
      states: {
        'sensor.energy': createTestEntity({
          attributes: energy,
          entity_id: 'sensor.energy',
          state: '100',
        }),
        'sensor.home_energy': createTestEntity({
          attributes: energy,
          entity_id: 'sensor.home_energy',
          state: '200',
        }),
        'sensor.home_power': createTestEntity({
          attributes: power,
          entity_id: 'sensor.home_power',
          state: '300',
        }),
        'sensor.power': createTestEntity({
          attributes: power,
          entity_id: 'sensor.power',
          state: '50',
        }),
      },
    })

    const grid = { stat_energy_from: 'sensor.energy', type: 'grid' }

    const home = {
      stat_energy_to: 'sensor.home_energy',
      stat_rate: 'sensor.home_power',
      type: 'home',
    }

    const gone = { stat_energy_from: 'sensor.gone', stat_rate: 'sensor.gone', type: 'grid' }

    it.each<[string, EnergyPreferences['energy_sources'], Meters]>([
      [
        'takes the only grid meter and the power sensor of the same device',
        [grid],
        { energy: ['sensor.energy'], power: ['sensor.power'] },
      ],
      [
        'prefers the meter for the whole home',
        [grid, home],
        { energy: ['sensor.home_energy'], power: ['sensor.home_power'] },
      ],
      ['leaves out a meter that has no state', [gone], {}],
      [
        'takes every grid meter to add them up',
        [grid, grid],
        { energy: ['sensor.energy', 'sensor.energy'], power: ['sensor.power', 'sensor.power'] },
      ],
      ['leaves out the sum of which a part is missing', [grid, gone], {}],
      ['finds none without settings', undefined, {}],
    ])('%s', (_, sources, expected) => {
      const result = findMeters(hass, { energy_sources: sources })
      expect(result).toEqual(expected)
    })
  })
})
