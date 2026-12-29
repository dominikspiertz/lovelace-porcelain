import { addDays, addHours, addWeeks, subDays, subWeeks } from 'date-fns'
import { daysInWeek } from 'date-fns/constants'
import { range } from 'es-toolkit'
import { toZonedDate } from '../../shared/utils/dates'
import type { Zone } from '../../shared/utils/hass.types'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import { findPeriod, sumUsage } from './usage'
import { Period } from './usage.types'
import type { WeekUsage } from './week.types'

/**
 * Sorts hourly use into this week and the one before. A period that began before the first reading
 * stays without a total, because a part of it would look like the whole.
 */
export const toWeekUsage = (hass: Zone, rows: StatisticRow[], time = Date.now()): WeekUsage => {
  const readings = rows.filter(({ change }) => typeof change === 'number')
  const firstStart = readings[0]?.start ?? Number.POSITIVE_INFINITY
  const newestStart = toZonedDate(hass, readings.at(-1)?.start ?? 0)

  const sumFrom = (from: Date, to: Date): number | undefined =>
    firstStart < Number(addHours(from, 1)) ? sumUsage(readings, [from, to]) : undefined

  const sumDay = (day: Date): number | undefined => sumFrom(day, addDays(day, 1))
  const [today] = findPeriod(hass, Period.Today, time)
  const [lastWeek, thisWeek] = findPeriod(hass, Period.LastWeek, time)
  const thisWeekTotal = sumFrom(thisWeek, addWeeks(thisWeek, 1))

  return {
    days: range(daysInWeek).map(index => ({
      date: addDays(thisWeek, index),
      lastWeek: sumDay(addDays(lastWeek, index)),
      thisWeek: sumDay(addDays(thisWeek, index)),
    })),
    // A week without use so far can be compared.
    lastWeekByThen:
      thisWeekTotal === undefined
        ? undefined
        : sumFrom(lastWeek, addHours(subWeeks(newestStart, 1), 1)),
    lastWeekTotal: sumFrom(lastWeek, thisWeek),
    thisWeekTotal,
    today: sumDay(today),
    until: rows.at(-1)?.end,
    yesterday: sumDay(subDays(today, 1)),
  }
}
