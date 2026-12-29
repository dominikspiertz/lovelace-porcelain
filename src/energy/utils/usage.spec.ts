import { describe, expect, it } from 'bun:test'
import { createSlots } from '../../shared/utils/slots'
import { SlotUnit } from '../../shared/utils/slots.types'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { createTestMeterRows } from '../../shared/utils/testing/statistics.fixtures'
import { findPeriod, sumUsage, toUsageHistory } from './usage'
import type { UsageHistory } from './usage.types'
import { Period } from './usage.types'

describe('usage', () => {
  const hass = createTestHass()

  // Tuesday, 14:30 in Berlin.
  const now = Date.parse('2026-12-29T13:30:00Z')

  const newestHour = '2026-12-29T12:00:00Z'

  const days = createSlots(hass, SlotUnit.Day, 5, now)

  describe('toUsageHistory', () => {
    it.each<{ expected: UsageHistory; from: string; situation: string }>([
      {
        expected: { average: 24, total: 110, uses: [24, 24, 24, 24, 14] },
        from: '2026-12-20T00:00:00Z',
        situation: 'does not let the running day pull the average down',
      },
      {
        expected: { average: 24, total: 67, uses: [undefined, 5, 24, 24, 14] },
        from: '2026-12-26T18:00:00Z',
        situation: 'leaves the day of the first reading out of the average',
      },
      {
        expected: {
          average: undefined,
          total: 5,
          uses: [undefined, undefined, undefined, undefined, 5],
        },
        from: '2026-12-29T08:00:00Z',
        situation: 'has no average without a complete day',
      },
    ])('$situation', ({ expected, from }) => {
      const result = toUsageHistory(createTestMeterRows(from, newestHour), days)
      expect(result).toEqual(expected)
    })
  })

  describe('sumUsage', () => {
    it.each<{ period: Period; use?: number }>([
      { period: Period.Today, use: 14 },
      { period: Period.ThisWeek, use: 38 },
      { period: Period.LastWeek },
    ])('adds up $period and tells no reading from no use', ({ period, use }) => {
      const rows = createTestMeterRows('2026-12-27T23:00:00Z', newestHour)

      const result = sumUsage(rows, findPeriod(hass, period, now))

      expect(result).toBe(use)
    })
  })
})
