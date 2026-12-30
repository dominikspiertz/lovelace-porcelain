import { describe, expect, it } from 'bun:test'
import { findLightModes } from './light-modes'
import { LightModeId } from './light-modes.types'
import { createTestEntity } from './testing/hass.fixtures'

describe('light-modes', () => {
  describe('findLightModes', () => {
    it.each<[string, { id: string }[]]>([
      ['color_temp', [{ id: LightModeId.Warmth }, { id: LightModeId.Glow }]],
      ['brightness', [{ id: LightModeId.Glow }]],
      ['xy', [{ id: LightModeId.Color }, { id: LightModeId.Glow }]],
      ['onoff', []],
    ])('offers a lamp with %s what it can do', (mode, expected) => {
      const attributes = { supported_color_modes: [mode] }
      const lamp = createTestEntity({ attributes, entity_id: 'light.a', state: 'on' })

      const result = findLightModes(lamp)

      expect(result).toMatchObject(expected)
    })

    it('offers color instead of warmth to a lamp that has both', () => {
      const attributes = { supported_color_modes: ['color_temp', 'xy'] }
      const lamp = createTestEntity({ attributes, entity_id: 'light.a', state: 'on' })

      const result = findLightModes(lamp)

      expect(result).toMatchObject([{ id: LightModeId.Color }, { id: LightModeId.Glow }])
    })

    it.each([
      ['the hue of a lamp that shows a color', 'xy', 120],
      ['no hue for a lamp that shines white', 'color_temp', undefined],
    ])('reports %s', (_, mode, hue) => {
      const attributes = {
        color_mode: mode,
        hs_color: [120.4, 80],
        supported_color_modes: ['color_temp', 'xy'],
      }
      const lamp = createTestEntity({ attributes, entity_id: 'light.a', state: 'on' })

      const result = findLightModes(lamp)

      expect(result[0]?.value).toBe(hue)
    })

    it.each([
      ['the values of a lamp that is on', 128, 2732, [{ value: 2732 }, { value: 50 }]],
      ['at least one percent of a faint lamp', 1, 2732, [{ value: 2732 }, { value: 1 }]],
      ['no values of a lamp that is off', null, null, [{ value: undefined }, { value: undefined }]],
    ])('reads %s', (_, brightness, kelvin, expected) => {
      const lamp = createTestEntity({
        attributes: {
          brightness,
          color_temp_kelvin: kelvin,
          supported_color_modes: ['color_temp'],
        },
        entity_id: 'light.a',
        state: 'on',
      })

      const result = findLightModes(lamp)

      expect(result).toMatchObject(expected)
    })
  })
})
