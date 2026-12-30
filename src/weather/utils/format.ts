import type { HassEntityState } from 'home-assistant-js-websocket'
import { formatDate } from '../../shared/utils/dates'
import { createEntity, formatReading } from '../../shared/utils/format'
import type { Hass, Zone } from '../../shared/utils/hass.types'

/**
 * The number without its unit, as the person writes numbers. No `-0` for a light frost.
 */
const formatValue = (hass: Hass, value: number, digits: number): string => {
  const rounded = Number(value.toFixed(digits)) + 0

  return (
    hass
      .formatEntityStateToParts(createEntity(rounded.toFixed(digits), '°'))
      .find(({ type }) => type === 'value')?.value ?? ''
  )
}

/**
 * Whole degrees, as a forecast is read.
 */
export const formatDegrees = (hass: Hass, temperature: number): string =>
  `${formatValue(hass, temperature, 0)}°`

/**
 * The current temperature keeps a tenth where the provider measures one.
 */
export const formatCurrent = (hass: Hass, temperature: number): string =>
  `${formatValue(hass, temperature, Number.isInteger(temperature) ? 0 : 1)}°`

export const formatAmount = (hass: Hass, amount: number, unit = 'mm'): string =>
  // An inch holds 25 millimeters, so it needs one digit more.
  formatReading(hass, amount, unit, unit === 'mm' ? 1 : 2)

export const formatCondition = (hass: Hass, entity: HassEntityState, condition: string): string =>
  hass.formatEntityState({ ...entity, state: condition })

const periodPattern = /\p{L}[\p{L}. ]*/u

/**
 * The zero before the hour of a time, not one of its minutes.
 */
const hourZeroPattern = /(?<![\p{Nd}:.])0(?=\p{Nd})/u

/**
 * A time as the person writes it: with a zero before the hour, but not next to AM or PM.
 */
export const formatTime = (hass: Zone, time: number): string => {
  const full = formatDate(hass, time, { hour: '2-digit', minute: '2-digit' })

  return periodPattern.test(full) ? full.replace(hourZeroPattern, '') : full
}

const hourPattern = /\p{Nd}+/u

const leadingZeroPattern = /^0/u

/**
 * The hour alone, with AM or PM where the person has them, without a word such as "Uhr".
 */
export const formatHour = (hass: Zone, time: number): string => {
  const full = formatDate(hass, time, { hour: '2-digit', minute: '2-digit' })
  const period = periodPattern.exec(full)?.[0]?.trim()
  const digits = hourPattern.exec(full)?.[0] ?? full

  if (!period) {
    return digits
  }

  // With AM and PM nobody writes a zero before the hour.
  const hour = digits.replace(leadingZeroPattern, '')

  // Chinese writes the half of the day before the time.
  return full.indexOf(period) < full.indexOf(hour) ? `${period} ${hour}` : `${hour} ${period}`
}
