import type { HassEntityState } from 'home-assistant-js-websocket'
import type { Extremes } from './format.types'
import type { Hass } from './hass.types'
import type { EntityName, Name } from './schemas.types'

export const createEntity = (state: string, unit: string): HassEntityState => ({
  attributes: { unit_of_measurement: unit },
  context: { id: '', parent_id: null, user_id: null },
  entity_id: 'sensor.porcelain',
  last_changed: '',
  last_updated: '',
  state,
})

export const emptyValue = '–'

/**
 * Writes a calculated number the way Home Assistant writes the state of a sensor.
 */
export const formatReading = (hass: Hass, reading: number, unit: string, digits = 0): string =>
  hass.formatEntityState(createEntity(reading.toFixed(digits), unit))

export const formatState = (hass: Hass, entity: HassEntityState | undefined): string => {
  if (!entity) {
    return hass.localize('ui.card.common.entity_not_found')
  }

  const { device_class: deviceClass, unit_of_measurement: unit = '' } = entity.attributes
  const humidity = deviceClass === 'humidity' ? Number.parseFloat(entity.state) : Number.NaN
  // Tenths of a percent of humidity are noise. A precision set in Home Assistant still counts.
  const isRounded =
    Number.isFinite(humidity) && hass.entities[entity.entity_id]?.display_precision === undefined

  return isRounded ? formatReading(hass, humidity, unit) : hass.formatEntityState(entity)
}

/**
 * The lowest and the highest reading with one unit, or a single one when both read the same.
 */
export const formatSpan = (
  hass: Hass,
  { high, low }: Extremes,
  unit: string,
  digits: number
): string => {
  const highText = formatReading(hass, high, unit, digits)

  const lowText = hass
    .formatEntityStateToParts(createEntity(low.toFixed(digits), unit))
    .find(({ type }) => type === 'value')?.value

  return high.toFixed(digits) === low.toFixed(digits) ? highText : `${lowText} – ${highText}`
}

/**
 * Everything but one text per language.
 */
export const isEntityName = (name: Name): name is EntityName =>
  typeof name === 'string' || Array.isArray(name) || 'type' in name

/**
 * A chosen name is a text, one text per language, or Home Assistant's structured entity name.
 */
export const formatName = (
  hass: Hass,
  entity: HassEntityState | undefined,
  name: Name | undefined,
  fallback = ''
): string => {
  if (typeof name === 'string') {
    return name || fallback
  }

  if (!name || isEntityName(name)) {
    return (entity && hass.formatEntityName(entity, name)) || fallback
  }

  const { language } = hass.locale

  return (
    name[language] ??
    name[language.split('-')[0] ?? ''] ??
    name.en ??
    Object.values(name)[0] ??
    fallback
  )
}
