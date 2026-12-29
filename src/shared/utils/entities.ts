import { computeDomain } from 'custom-card-helpers'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { Hass } from './hass.types'

/**
 * What a person thinks of first, such as the lamp before its power sensor.
 */
const mainDomains = [
  'light',
  'climate',
  'vacuum',
  'media_player',
  'cover',
  'lock',
  'fan',
  'switch',
  'humidifier',
  'alarm_control_panel',
  'camera',
  'binary_sensor',
  'sensor',
]

export const isReachable = (entity: HassEntityState | undefined): entity is HassEntityState =>
  !!entity && entity.state !== 'unavailable'

export const readNumber = (entity: HassEntityState | undefined): number | undefined => {
  const reading = Number.parseFloat(entity?.state ?? '')

  return Number.isFinite(reading) ? reading : undefined
}

export const hasReading = (entity: HassEntityState | undefined): entity is HassEntityState =>
  // Zero is a reading too.
  isReachable(entity) && readNumber(entity) !== undefined

/**
 * The first entity of a kind, to show something in the preview of a new card.
 */
export const findExample = ({ states }: Hass, domain: string, deviceClass?: string): string =>
  Object.keys(states).find(
    id =>
      computeDomain(id) === domain &&
      (!deviceClass || states[id]?.attributes.device_class === deviceClass)
  ) ?? ''

/**
 * The lower, the more important.
 */
export const rankDomain = (entityId: string): number => {
  const index = mainDomains.indexOf(computeDomain(entityId))

  return index < 0 ? mainDomains.length : index
}
