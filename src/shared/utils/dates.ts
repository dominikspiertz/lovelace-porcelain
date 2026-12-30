import { TZDate } from '@date-fns/tz'
import type { Day } from 'date-fns'
import { daysInWeek } from 'date-fns/constants'
import type { HassLocale, Zone } from './hass.types'

const weekdays: Record<Exclude<HassLocale['first_weekday'], 'language' | undefined>, Day> = {
  friday: 5,
  monday: 1,
  saturday: 6,
  sunday: 0,
  thursday: 4,
  tuesday: 2,
  wednesday: 3,
}

const hourCycles: Record<string, Intl.DateTimeFormatOptions['hourCycle']> = { 12: 'h12', 24: 'h23' }

const findTimeZone = ({ config, locale }: Zone): string =>
  locale.time_zone === 'server'
    ? config.time_zone
    : new Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * A date that date-fns reads in the time zone the person chose.
 */
export const toZonedDate = (hass: Zone, time: Date | number): TZDate =>
  new TZDate(Number(time), findTimeZone(hass))

export const findFirstWeekday = ({ locale }: Zone): Day => {
  const { first_weekday: weekday = 'language', language } = locale

  if (weekday !== 'language') {
    return weekdays[weekday]
  }

  // Intl counts Sunday as 7, date-fns as 0.
  const firstDay = new Intl.Locale(language).getWeekInfo().firstDay % daysInWeek

  return Object.values(weekdays).find(day => day === firstDay) ?? weekdays.monday
}

export const formatDate = (
  hass: Zone,
  time: Date | number,
  options: Intl.DateTimeFormatOptions
): string => {
  const { language, time_format: format } = hass.locale
  // Not hour12: with it, some browsers call midnight 24:00.
  const hourCycle = hourCycles[format ?? '']

  const locales = format === 'system' ? undefined : language

  // Some browsers write 0:00 for a numeric hour. Around the clock a time has two digits.
  const isAroundTheClock =
    options.hour &&
    options.minute &&
    !new Intl.DateTimeFormat(locales, { hour: 'numeric', hourCycle }).resolvedOptions().hour12

  return new Intl.DateTimeFormat(locales, {
    ...options,
    ...(options.hour && { hourCycle }),
    ...(isAroundTheClock && { hour: '2-digit' }),
    timeZone: findTimeZone(hass),
  }).format(Number(time))
}
