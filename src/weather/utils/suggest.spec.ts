import { describe, expect, it } from 'bun:test'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { suggestWeather } from './suggest'

const createHome = (features: number) =>
  createTestHass({
    states: {
      'weather.home': createTestEntity({
        attributes: { supported_features: features },
        entity_id: 'weather.home',
        state: 'sunny',
      }),
    },
  })

describe('suggestWeather', () => {
  it('offers today and the week of an entity with days', () => {
    const result = suggestWeather(createHome(3), 'weather.home')

    expect(result?.map(({ config, label }) => [config.view, label])).toEqual([
      ['today', 'Today'],
      ['week', 'Week'],
    ])
  })

  it('offers one card without days', () => {
    const result = suggestWeather(createHome(2), 'weather.home')

    expect(result).toEqual([
      { config: { entity: 'weather.home', type: 'custom:porcelain-weather' } },
    ])
  })

  it('offers nothing for another entity', () => {
    const result = suggestWeather(createHome(3), 'light.desk')

    expect(result).toBeNull()
  })
})
