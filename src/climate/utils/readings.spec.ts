import { afterEach, beforeEach, describe, expect, it, setSystemTime } from 'bun:test'
import { hoursToMilliseconds } from 'date-fns'
import { createSlots } from '../../shared/utils/slots'
import { SlotUnit } from '../../shared/utils/slots.types'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { findRunAbove, readSlots } from './readings'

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

  describe('findRunAbove', () => {
    // Half an hour after the newest of the four hours.
    beforeEach(() => {
      setSystemTime(4.5 * hourMs)
    })

    afterEach(() => {
      setSystemTime()
    })

    it('counts only the hours since the humidity last rose, and finds their most humid', () => {
      const rows = [
        { end: hourMs, mean: 80, start: 0 },
        { end: 2 * hourMs, mean: 55, start: hourMs },
        { end: 3 * hourMs, mean: 65, start: 2 * hourMs },
        { end: 4 * hourMs, mean: 62, start: 3 * hourMs },
      ]

      const result = findRunAbove(rows, slots, 60)

      expect(result).toEqual({ count: 2, peak: 65, wasAbove: true })
    })

    it('counts nothing once the room is at the limit again', () => {
      const rows = [
        { end: 3 * hourMs, mean: 75, start: 2 * hourMs },
        { end: 4 * hourMs, mean: 60, start: 3 * hourMs },
      ]

      const result = findRunAbove(rows, slots, 60)

      expect(result).toMatchObject({ count: 0, wasAbove: true })
    })

    it.each([
      [
        'between two rows',
        [
          { end: 2 * hourMs, mean: 70, start: hourMs },
          { end: 4 * hourMs, mean: 70, start: 3 * hourMs },
        ],
        1,
      ],
      [
        'without a mean',
        [
          { end: 2 * hourMs, mean: 70, start: hourMs },
          { end: 3 * hourMs, mean: null, start: 2 * hourMs },
          { end: 4 * hourMs, mean: 70, start: 3 * hourMs },
        ],
        1,
      ],
      ['up to now', [{ end: 2 * hourMs, mean: 70, start: hourMs }], 0],
    ])('ends at an hour that is missing %s', (_, rows, expected) => {
      const { count } = findRunAbove(rows, slots, 60)
      expect(count).toBe(expected)
    })

    it('leaves out the time before the chart', () => {
      const rows = [{ end: 0, mean: 80, start: -hourMs }]
      const { wasAbove } = findRunAbove(rows, slots, 60)

      expect(wasAbove).toBe(false)
    })
  })
})
