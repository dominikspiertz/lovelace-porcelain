import { isSameDay, startOfDay } from 'date-fns'
import { hoursToMilliseconds } from 'date-fns/fp'
import { toZonedDate } from '../../shared/utils/dates'
import type { Zone } from '../../shared/utils/hass.types'
import type { Forecast } from '../../shared/utils/weather.types'
import type { Day, Hour, RainOutlook, Range } from './forecast.types'

/**
 * As many hours after now as fit beside each other on a phone.
 */
export const hoursAhead = 8

/**
 * A week.
 */
export const maxDays = 7

const oneHour = hoursToMilliseconds(1)

/**
 * Conditions in which what falls is rain. With snow or hail the sentence would claim too much.
 */
const rainConditions = new Set([
  'cloudy',
  'fog',
  'lightning',
  'lightning-rainy',
  'partlycloudy',
  'pouring',
  'rainy',
  'windy',
  'windy-variant',
])

/**
 * Conditions that say by themselves that it rains now.
 */
const rainingConditions = new Set(['lightning-rainy', 'pouring', 'rainy'])

export const readValue = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

/**
 * The forecasts from the hour that is running now, which a forecast that has grown old may no
 * longer have.
 */
const findAhead = (hourly: Forecast[], now: number): Forecast[] =>
  hourly.filter(({ datetime }) => Date.parse(datetime) + oneHour > now)

/**
 * Now with the current weather, then the hours that have not begun yet. Empty without any of them.
 */
export const findHours = (
  hourly: Forecast[],
  now: number,
  current: { condition: string; temperature?: number }
): Hour[] => {
  const later = hourly
    .filter(({ datetime }) => Date.parse(datetime) > now)
    .slice(0, hoursAhead)
    .map(({ condition, datetime, precipitation, temperature }) => ({
      condition,
      isNow: false,
      precipitation: readValue(precipitation),
      temperature: readValue(temperature),
      time: Date.parse(datetime),
    }))

  return later.length > 0 ? [{ ...current, isNow: true, time: now }, ...later] : []
}

/**
 * Whether the hours follow each other one by one, so that an amount is one per hour.
 */
export const isHourly = (hours: Hour[]): boolean =>
  hours.slice(2).every((hour, index) => hour.time - (hours[index + 1]?.time ?? 0) === oneHour)

/**
 * From today on, by the calendar of the person.
 */
export const findDays = (hass: Zone, daily: Forecast[], now: number): Day[] => {
  const today = toZonedDate(hass, now)
  const start = startOfDay(today).getTime()

  return daily
    .filter(({ datetime }) => toZonedDate(hass, Date.parse(datetime)).getTime() >= start)
    .slice(0, maxDays)
    .map(forecast => {
      const time = Date.parse(forecast.datetime)

      return {
        forecast,
        high: readValue(forecast.temperature),
        isToday: isSameDay(toZonedDate(hass, time), today),
        low: readValue(forecast.templow),
        precipitation: readValue(forecast.precipitation),
        time,
      }
    })
}

/**
 * The lowest and the highest temperature of all days, on whose scale each day stands.
 */
export const findRange = (days: Day[]): Range | undefined => {
  const values = days.flatMap(({ high, low }) => [high, low]).filter(value => value !== undefined)

  return values.length > 0 ? { high: Math.max(...values), low: Math.min(...values) } : undefined
}

/**
 * What the next hours say about rain, as far as they say it. Nothing where an amount is missing,
 * where something else than rain falls, or where the forecast contradicts the current weather.
 */
export const findRainOutlook = (
  hourly: Forecast[],
  now: number,
  condition: string
): RainOutlook | undefined => {
  const hours = findAhead(hourly, now).slice(0, hoursAhead + 1)
  const amounts = hours.map(({ precipitation }) => readValue(precipitation))
  const isWet = amounts.map(amount => (amount ?? 0) > 0)
  const last = hours.at(-1)

  const isUnclear =
    hours.length < 2 ||
    amounts.includes(undefined) ||
    hours.some((hour, index) => isWet[index] && !rainConditions.has(hour.condition ?? '')) ||
    (rainingConditions.has(condition) && !isWet[0])

  if (isUnclear || !last) {
    return
  }

  const end = Date.parse(last.datetime) + oneHour
  const change = isWet.indexOf(!isWet[0])
  const time = Date.parse(hours[change]?.datetime ?? '')

  if (!isWet[0]) {
    return change < 0 ? { text: 'rainNone', time: end } : { text: 'rainFrom', time }
  }

  if (change < 0) {
    return { text: 'rainAtLeast', time: end }
  }

  const rest = isWet.slice(change)
  // Most of what follows: at most one hour in four brings rain again.
  const isMostlyDry = rest.length > 1 && rest.filter(Boolean).length * 4 <= rest.length

  return { text: isMostlyDry ? 'rainUntilThenDry' : 'rainUntil', time }
}
