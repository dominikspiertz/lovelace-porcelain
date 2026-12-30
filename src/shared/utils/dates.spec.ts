import { describe, expect, it } from 'bun:test'
import { findFirstWeekday, formatDate, toZonedDate } from './dates'
import { createTestHass } from './testing/hass.fixtures'

describe('dates', () => {
  describe('toZonedDate', () => {
    it.each([
      { hour: 23, time: '2026-12-28T22:30:00Z' },
      { hour: 0, time: '2026-12-28T23:00:00Z' },
      { hour: 14, time: '2026-03-29T12:00:00Z' },
    ])('reads $time as hour $hour in the time zone of the home', ({ hour, time }) => {
      const result = toZonedDate(createTestHass(), Date.parse(time))
      const zonedHour = result.getHours()

      expect(zonedHour).toBe(hour)
    })
  })

  describe('findFirstWeekday', () => {
    it.each([
      { firstWeekday: 'monday', language: 'en', weekday: 1 },
      { firstWeekday: 'saturday', language: 'en', weekday: 6 },
      { firstWeekday: 'language', language: 'en', weekday: 0 },
      { firstWeekday: 'language', language: 'de', weekday: 1 },
    ])('gives $weekday for $firstWeekday in $language', ({ firstWeekday, language, weekday }) => {
      const result = findFirstWeekday(
        createTestHass({ locale: { first_weekday: firstWeekday, language } })
      )

      expect(result).toBe(weekday)
    })
  })

  describe('formatDate', () => {
    it.each([
      { clock: '24', language: 'en', text: '00:00', time: '2026-12-28T23:00:00Z' },
      { clock: '24', language: 'es', text: '00:00', time: '2026-12-28T23:00:00Z' },
      { clock: 'language', language: 'de', text: '14:00', time: '2026-12-29T13:00:00Z' },
      { clock: '12', language: 'en', text: '2:00 PM', time: '2026-12-29T13:00:00Z' },
    ])('writes $text in $language with the clock $clock', ({ clock, language, text, time }) => {
      const hass = createTestHass({ locale: { language, time_format: clock, time_zone: 'server' } })

      const result = formatDate(hass, Date.parse(time), { hour: 'numeric', minute: '2-digit' })
      // Some engines put a narrow space before PM.
      const plain = result.replaceAll(/\s/gu, ' ')

      expect(plain).toBe(text)
    })
  })
})
