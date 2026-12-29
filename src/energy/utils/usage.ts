import { addDays, addWeeks, startOfDay, startOfWeek, subWeeks } from 'date-fns'
import { mean, sum } from 'es-toolkit'
import { findFirstWeekday, toZonedDate } from '../../shared/utils/dates'
import { emptyValue, formatReading } from '../../shared/utils/format'
import type { Hass, Zone } from '../../shared/utils/hass.types'
import type { Slots } from '../../shared/utils/slots.types'
import { SlotUnit } from '../../shared/utils/slots.types'
import { energyUnit } from '../../shared/utils/statistics'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { UsageHistory } from './usage.types'
import { Period } from './usage.types'

/**
 * No reading is not the same as no use.
 */
const sumKnown = (uses: number[]): number | undefined => (uses.length > 0 ? sum(uses) : undefined)

/**
 * This week, the one before, and one day to see whether the readings began earlier.
 */
export const comparedDays = 15

export const formatEnergy = (hass: Hass, use: number | undefined, digits = 1): string =>
  // No use is 0 kWh, no reading is a dash.
  use === undefined ? emptyValue : formatReading(hass, use, energyUnit, digits)

/**
 * A second digit where the first one alone says little.
 */
export const findDigits = (use = 0): number => (use > 0 && use < 1 ? 2 : 1)

export const findPeriod = (hass: Zone, period: Period, time = Date.now()): [Date, Date] => {
  const now = toZonedDate(hass, time)
  const today = startOfDay(now)
  const week = startOfWeek(now, { weekStartsOn: findFirstWeekday(hass) })

  const periods: Record<Period, [Date, Date]> = {
    [Period.LastWeek]: [subWeeks(week, 1), week],
    [Period.ThisWeek]: [week, addWeeks(week, 1)],
    [Period.Today]: [today, addDays(today, 1)],
  }

  return periods[period]
}

export const sumUsage = (rows: StatisticRow[], [from, to]: [Date, Date]): number | undefined =>
  sumKnown(
    rows
      .filter(({ start }) => start >= Number(from) && start < Number(to))
      .flatMap(({ change }) => change ?? [])
  )

export const toUsageHistory = (
  rows: StatisticRow[],
  { count, findSlot, unit }: Slots
): UsageHistory => {
  const readings = rows.filter(({ change }) => typeof change === 'number')

  const uses = Array.from({ length: count }, (_, slot) =>
    sumKnown(readings.filter(row => findSlot(row) === slot).flatMap(({ change }) => change ?? []))
  )

  const firstSlot = readings[0] ? findSlot(readings[0]) : count

  const completeUses = uses
    .filter((_, slot) => unit === SlotUnit.Hour || (slot > firstSlot && slot < count - 1))
    .flatMap(use => use ?? [])

  return {
    average: completeUses.length > 0 ? mean(completeUses) : undefined,
    total: sumKnown(uses.flatMap(use => use ?? [])),
    uses,
  }
}
