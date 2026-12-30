import { describe, expect, it } from 'bun:test'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { suggestTiles } from './suggest'

describe('suggestTiles', () => {
  const hass = createTestHass({
    states: {
      'light.desk': createTestEntity({
        attributes: { supported_color_modes: ['color_temp'] },
        entity_id: 'light.desk',
        state: 'on',
      }),
    },
  })

  const createConfig = (view: string) => ({
    entity: 'light.desk',
    type: 'custom:porcelain-tile',
    view,
  })

  it('offers every view of a lamp under its name', () => {
    const result = suggestTiles(hass, 'light.desk')

    expect(result).toEqual([
      { config: createConfig('switch'), label: 'Switch' },
      { config: createConfig('slider'), label: 'Slider' },
      { config: createConfig('dial'), label: 'Dial' },
    ])
  })

  it('offers a plug one tile without a name of its own', () => {
    const result = suggestTiles(hass, 'switch.kettle')

    expect(result).toEqual([
      { config: { entity: 'switch.kettle', type: 'custom:porcelain-tile', view: 'switch' } },
    ])
  })

  it('offers nothing for a sensor', () => {
    const result = suggestTiles(hass, 'sensor.power')

    expect(result).toBeNull()
  })
})
