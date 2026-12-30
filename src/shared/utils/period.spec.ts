import { describe, expect, it } from 'bun:test'
import { describePeriod, findInterval } from './period'
import { PeriodUnit } from './period.types'
import { createTestHass } from './testing/hass.fixtures'

describe('period', () => {
  const hass = createTestHass()
  // A Thursday.
  const now = Date.parse('2026-12-31T12:00:00+01:00')

  describe('findInterval', () => {
    it.each([
      [PeriodUnit.Day, 0, '2026-12-30T23:00:00.000Z', '2026-12-31T23:00:00.000Z'],
      [PeriodUnit.Week, 0, '2026-12-27T23:00:00.000Z', '2027-01-03T23:00:00.000Z'],
      [PeriodUnit.Month, -1, '2026-10-31T23:00:00.000Z', '2026-11-30T23:00:00.000Z'],
      [PeriodUnit.Year, -1, '2024-12-31T23:00:00.000Z', '2025-12-31T23:00:00.000Z'],
    ])('spans the %s at %i', (unit, offset, from, to) => {
      const { end, start } = findInterval(hass, { offset, unit }, now)
      const result = [start, end].map(time => new Date(Number(time)).toISOString())

      expect(result).toEqual([from, to])
    })
  })

  describe('describePeriod', () => {
    it.each([
      [PeriodUnit.Day, 0, 'Today', '31/12/2026'],
      [PeriodUnit.Week, -1, 'Last week', '21/12 – 27/12'],
      [PeriodUnit.Month, 0, 'This month', 'December 2026'],
      [PeriodUnit.Year, -1, 'Last year', '2025'],
      [PeriodUnit.Year, -2, '2024', ''],
    ])('names the %s at %i', (unit, offset, title, range) => {
      const british = createTestHass({ locale: { ...hass.locale, language: 'en-GB' } })

      const result = describePeriod(british, { offset, unit }, now)

      expect(result).toEqual({ range, title })
    })
  })
})
