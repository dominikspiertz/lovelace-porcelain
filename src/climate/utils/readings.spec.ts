import { describe, expect, it } from 'bun:test'
import { hoursToMilliseconds } from 'date-fns'
import { createSlots } from '../../shared/utils/slots'
import { SlotUnit } from '../../shared/utils/slots.types'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { findHoursAbove, readSlots } from './readings'

describe('readings', () => {
  const hourMs = hoursToMilliseconds(1)
  // Four hours, the first one begins at zero.
  const slots = createSlots(createTestHass(), SlotUnit.Hour, 4, 4 * hourMs)

  describe('readSlots', () => {
    it('keeps a gap apart from a reading', () => {
      const rows = [
        { end: hourMs, max: 21, mean: 20, min: 19, start: 0 },
        { end: 2 * hourMs, max: null, mean: null, min: null, start: hourMs },
        { end: 3 * hourMs, max: 23, mean: 22, min: 21, start: 2 * hourMs },
      ]

      const result = readSlots(rows, slots)

      expect(result).toEqual([
        { high: 21, low: 19, mean: 20 },
        undefined,
        { high: 23, low: 21, mean: 22 },
        undefined,
      ])
    })
  })

  describe('findHoursAbove', () => {
    it('counts the hours and finds the most humid of them', () => {
      const rows = [
        { end: hourMs, mean: 60, start: 0 },
        { end: 2 * hourMs, mean: 65, start: hourMs },
        { end: 3 * hourMs, mean: 75, start: 2 * hourMs },
        { end: 4 * hourMs, mean: 50, start: 3 * hourMs },
      ]

      const result = findHoursAbove(rows, slots, 60)

      expect(result).toEqual({ count: 2, peak: 75 })
    })

    it('leaves out the time before the chart', () => {
      const { count } = findHoursAbove([{ end: 0, mean: 80, start: -hourMs }], slots, 60)
      expect(count).toBe(0)
    })
  })
})
