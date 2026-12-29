import { describe, expect, it } from 'bun:test'
import { hoursToMilliseconds } from 'date-fns'
import { createSlots } from './slots'
import { SlotUnit } from './slots.types'
import { createTestHass } from './testing/hass.fixtures'

describe('slots', () => {
  const hass = createTestHass()

  // Tuesday, 14:30 in Berlin.
  const now = Date.parse('2026-12-29T13:30:00Z')

  describe('createSlots', () => {
    it.each<{ count: number; slot: number; time: string; unit: SlotUnit }>([
      { count: 24, slot: 0, time: '2026-12-28T13:00:00Z', unit: SlotUnit.Hour },
      { count: 24, slot: 23, time: '2026-12-29T12:00:00Z', unit: SlotUnit.Hour },
      { count: 30, slot: 28, time: '2026-12-28T22:00:00Z', unit: SlotUnit.Day },
      { count: 30, slot: 29, time: '2026-12-28T23:00:00Z', unit: SlotUnit.Day },
      { count: 12, slot: -1, time: '2025-12-20T00:00:00Z', unit: SlotUnit.Month },
    ])('puts $time into slot $slot of $count by the $unit', ({ count, slot, time, unit }) => {
      const start = Date.parse(time)
      const { findSlot } = createSlots(hass, unit, count, now)

      const result = findSlot({ end: start + hoursToMilliseconds(1), start })

      expect(result).toBe(slot)
    })

    it.each<{ count: number; slot: number; text: string; unit: SlotUnit }>([
      { count: 30, slot: 29, text: 'Tue, Dec 29', unit: SlotUnit.Day },
      { count: 12, slot: 0, text: 'Jan 2026', unit: SlotUnit.Month },
    ])('names slot $slot by the $unit $text', ({ count, slot, text, unit }) => {
      const name = createSlots(hass, unit, count, now).formatSlot(slot)
      expect(name).toBe(text)
    })
  })
})
