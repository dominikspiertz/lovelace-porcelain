import { add, startOfDay, startOfHour, startOfMonth, subHours } from 'date-fns'
import { range } from 'es-toolkit'
import { formatDate, toZonedDate } from './dates'
import type { Zone } from './hass.types'
import type { Slots } from './slots.types'
import { SlotUnit } from './slots.types'

const formats: Record<SlotUnit, Intl.DateTimeFormatOptions> = {
  [SlotUnit.Day]: { day: 'numeric', month: 'short', weekday: 'short' },
  [SlotUnit.Hour]: { hour: 'numeric', minute: '2-digit', weekday: 'short' },
  [SlotUnit.Month]: { month: 'short', year: 'numeric' },
}

const startOf = {
  [SlotUnit.Day]: startOfDay,
  [SlotUnit.Hour]: startOfHour,
  [SlotUnit.Month]: startOfMonth,
}

export const createSlots = (
  hass: Zone,
  unit: SlotUnit,
  count: number,
  time = Date.now()
): Slots => {
  const now = toZonedDate(hass, time)
  // The running hour has no reading yet, the running day and month do.
  const newest = startOf[unit](unit === SlotUnit.Hour ? subHours(now, 1) : now)

  const [start = newest, ...starts] = range(-count, 1).map(offset =>
    add(newest, { [`${unit}s`]: offset })
  )

  const times = starts.map(Number)

  return {
    count,
    // The middle, because the server may begin a day or month in another time zone.
    findSlot: row => times.findLastIndex(slot => slot <= (row.start + row.end) / 2),
    formatSlot: index => formatDate(hass, times[index] ?? now, formats[unit]),
    start,
    unit,
  }
}
