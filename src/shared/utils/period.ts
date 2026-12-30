import { add, addDays, startOfDay, startOfMonth, startOfWeek, startOfYear } from 'date-fns'
import { t } from '../i18n/i18n'
import type { TextKey } from '../i18n/i18n.types'
import { findFirstWeekday, formatDate, toZonedDate } from './dates'
import type { Zone } from './hass.types'
import type { Interval, PeriodChoice } from './period.types'
import { PeriodUnit } from './period.types'

const steps: Record<PeriodUnit, 'days' | 'months' | 'weeks' | 'years'> = {
  [PeriodUnit.Day]: 'days',
  [PeriodUnit.Month]: 'months',
  [PeriodUnit.Week]: 'weeks',
  [PeriodUnit.Year]: 'years',
}

const titles: Record<PeriodUnit, [current: TextKey, previous: TextKey]> = {
  [PeriodUnit.Day]: ['today', 'yesterday'],
  [PeriodUnit.Month]: ['thisMonth', 'lastMonth'],
  [PeriodUnit.Week]: ['thisWeek', 'lastWeek'],
  [PeriodUnit.Year]: ['thisYear', 'lastYear'],
}

export const shiftByPeriods = (time: Date, unit: PeriodUnit, count: number): Date =>
  add(time, { [steps[unit]]: count })

export const findInterval = (
  hass: Zone,
  { offset, unit }: PeriodChoice,
  time = Date.now()
): Interval => {
  const now = toZonedDate(hass, time)

  const current: Record<PeriodUnit, () => Date> = {
    [PeriodUnit.Day]: () => startOfDay(now),
    [PeriodUnit.Month]: () => startOfMonth(now),
    [PeriodUnit.Week]: () => startOfWeek(now, { weekStartsOn: findFirstWeekday(hass) }),
    [PeriodUnit.Year]: () => startOfYear(now),
  }

  const start = shiftByPeriods(current[unit](), unit, offset)

  return { end: shiftByPeriods(start, unit, 1), start }
}

const writeRange = (hass: Zone, unit: PeriodUnit, { end, start }: Interval): string => {
  const day = { day: '2-digit', month: '2-digit' } as const

  if (unit === PeriodUnit.Week) {
    return `${formatDate(hass, start, day)} – ${formatDate(hass, addDays(end, -1), day)}`
  }

  const formats = {
    [PeriodUnit.Day]: { ...day, year: 'numeric' },
    [PeriodUnit.Month]: { month: 'long', year: 'numeric' },
    [PeriodUnit.Year]: { year: 'numeric' },
  } as const

  return formatDate(hass, start, formats[unit])
}

/**
 * A recent period has a name and its dates below, an older one only its dates.
 */
export const describePeriod = (
  hass: Zone,
  choice: PeriodChoice,
  time = Date.now()
): { range: string; title: string } => {
  const range = writeRange(hass, choice.unit, findInterval(hass, choice, time))
  const key = titles[choice.unit][-choice.offset]

  return key ? { range, title: t(key) } : { range: '', title: range }
}
