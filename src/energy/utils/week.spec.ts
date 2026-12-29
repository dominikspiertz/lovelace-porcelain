import { describe, expect, it } from 'bun:test'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { createTestMeterRows } from '../../shared/utils/testing/statistics.fixtures'
import { toWeekUsage } from './week'

describe('week', () => {
  const hass = createTestHass()

  // Tuesday, 14:30 in Berlin.
  const now = Date.parse('2026-12-29T13:30:00Z')

  const newestHour = '2026-12-29T12:00:00Z'

  const completeRows = createTestMeterRows('2026-12-13T23:00:00Z', newestHour)

  const rowsSinceWednesday = createTestMeterRows('2026-12-23T09:00:00Z', newestHour)

  describe('toWeekUsage', () => {
    it('compares this week with the same hours of last week', () => {
      const result = toWeekUsage(hass, completeRows, now)

      expect(result).toMatchObject({
        lastWeekByThen: 38,
        lastWeekTotal: 168,
        thisWeekTotal: 38,
        today: 14,
        until: Date.parse('2026-12-29T13:00:00Z'),
        yesterday: 24,
      })
    })

    it('has no total for a week that began before the first reading', () => {
      const result = toWeekUsage(hass, rowsSinceWednesday, now)
      expect(result).toMatchObject({ lastWeekByThen: undefined, lastWeekTotal: undefined })
    })

    it('leaves the days before the first complete one empty', () => {
      const { days } = toWeekUsage(hass, rowsSinceWednesday, now)
      const lastWeek = days.map(day => day.lastWeek)

      expect(lastWeek).toEqual([undefined, undefined, undefined, 24, 24, 24, 24])
    })

    it('leaves the days to come empty', () => {
      const { days } = toWeekUsage(hass, completeRows, now)
      const thisWeek = days.map(day => day.thisWeek)

      expect(thisWeek).toEqual([24, 14, undefined, undefined, undefined, undefined, undefined])
    })

    it('has nothing to say without readings', () => {
      const result = toWeekUsage(hass, [], now)
      expect(result).toMatchObject({ thisWeekTotal: undefined, today: undefined, until: undefined })
    })
  })
})
