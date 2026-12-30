import { describe, expect, it } from 'bun:test'
import { formatMoney, formatPercent, formatPrice, formatWholeMoney } from './numbers'
import { createTestHass } from './testing/hass.fixtures'

describe('numbers', () => {
  const create = (numberFormat: 'comma_decimal' | 'decimal_comma' | 'language' | 'none') =>
    createTestHass({ locale: { language: 'en', number_format: numberFormat } })

  describe('formatMoney', () => {
    it.each([
      ['comma_decimal' as const, '€1,234.50'],
      ['decimal_comma' as const, '1.234,50\u00a0€'],
      ['language' as const, '€1,234.50'],
      ['none' as const, '€1234.50'],
    ])('follows the number format %s of the profile', (numberFormat, expected) => {
      const result = formatMoney(create(numberFormat), 1234.5)

      expect(result).toBe(expected)
    })

    it('follows the browser when the profile says so', () => {
      const hass = createTestHass({ locale: { language: 'de', number_format: 'system' } })

      const result = formatMoney(hass, 1)

      expect(result).toContain('€')
    })
  })

  describe('formatWholeMoney', () => {
    it('rounds to whole units', () => {
      const result = formatWholeMoney(create('decimal_comma'), 603.6)

      expect(result).toBe('604\u00a0€')
    })
  })

  describe('formatPrice', () => {
    it('writes up to four decimals per kWh', () => {
      const result = formatPrice(create('decimal_comma'), 0.3253)

      expect(result).toBe('0,3253\u00a0€/kWh')
    })
  })

  describe('formatPercent', () => {
    it('writes a percent as the language does', () => {
      const result = formatPercent(create('decimal_comma'), 8)

      expect(result).toBe('8\u00a0%')
    })
  })
})
