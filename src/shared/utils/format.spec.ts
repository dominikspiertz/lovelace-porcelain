import { describe, expect, it } from 'bun:test'
import { formatName, formatSpan, formatState } from './format'
import type { Name } from './schemas.types'
import { createTestEntity, createTestHass } from './testing/hass.fixtures'

describe('format', () => {
  describe('formatName', () => {
    it.each<[string, string, Name | undefined, string]>([
      ['a chosen text', 'en', 'Lamp', 'Lamp'],
      ['the fallback for an empty text', 'en', '', 'light.a'],
      ['the fallback without a choice', 'en', undefined, 'light.a'],
      ['the text of the language', 'de-CH', { de: 'Büro', en: 'Office' }, 'Büro'],
      ['the English text for another language', 'fr', { de: 'Büro', en: 'Office' }, 'Office'],
      ['the only text there is', 'fr', { de: 'Büro' }, 'Büro'],
    ])('writes %s', (_, language, name, expected) => {
      const result = formatName(
        createTestHass({ locale: { language } }),
        undefined,
        name,
        'light.a'
      )

      expect(result).toBe(expected)
    })

    it('leaves the name of an entity to Home Assistant', () => {
      const attributes = { friendly_name: 'Desk lamp' }
      const lamp = createTestEntity({ attributes, entity_id: 'light.a', state: 'on' })

      const result = formatName(createTestHass(), lamp, { type: 'device' })

      expect(result).toBe('Desk lamp')
    })
  })

  describe('formatState', () => {
    const humidity = createTestEntity({
      attributes: { device_class: 'humidity', unit_of_measurement: '%' },
      entity_id: 'sensor.a',
      state: '72.03',
    })

    it('writes humidity without decimals', () => {
      const result = formatState(createTestHass(), humidity)

      expect(result).toBe('72%')
    })

    it('keeps the precision chosen in Home Assistant', () => {
      const entities = { 'sensor.a': { display_precision: 2, entity_id: 'sensor.a' } }

      const result = formatState(createTestHass({ entities }), humidity)

      expect(result).toContain('72.03')
    })
  })

  describe('formatSpan', () => {
    it.each([
      ['both ends with one unit', 21.94, '19.0 – 21.9 °C'],
      ['a single reading when both read the same', 19.04, '19.0 °C'],
    ])('writes %s', (_, high, expected) => {
      const result = formatSpan(createTestHass(), { high, low: 19 }, '°C', 1)
      expect(result).toBe(expected)
    })
  })
})
