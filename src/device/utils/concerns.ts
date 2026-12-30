import { computeDomain } from 'custom-card-helpers'
import { t } from '../../shared/i18n/i18n'
import { isReachable, readNumber } from '../../shared/utils/entities'
import { formatName, formatState } from '../../shared/utils/format'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import { findHumidityLevel, findHumidityLimit } from '../../shared/utils/humidity'
import { Level } from '../../shared/utils/level.types'
import { findAreaId, findClimateRooms } from '../../shared/utils/rooms'
import type { Room } from '../../shared/utils/rooms.types'
import type { HumidityLimits } from '../../shared/utils/schemas.types'
import type { Concern, ConcernLimits, LeftOut, Watched } from './concerns.types'
import { createDeviceEntry, findHomeDevices, readDeviceHealth } from './devices'
import type { HomeDevice } from './devices.types'

const alarmClasses = new Set(['carbon_monoxide', 'gas', 'moisture', 'smoke'])

const alarmUrgency = 4

/**
 * Between an almost empty battery and a silent device: walls suffer within days.
 */
const humidityUrgency = 2.5

const findAlarms = (hass: Hass, alarms: HassRegistryEntity[]): Concern[] =>
  alarms
    .filter(({ entity_id: id }) => hass.states[id]?.state === 'on')
    .map(alarm => {
      const { entity_id: entityId } = alarm
      const entity = hass.states[entityId]

      return {
        entityId,
        level: Level.Danger,
        name: formatName(hass, entity, undefined, entityId),
        note: hass.areas[findAreaId(hass, alarm) ?? '']?.name,
        text: formatState(hass, entity),
        urgency: alarmUrgency,
      }
    })

/**
 * Slightly humid is worth a color in the climate, not a place at the top of the page.
 */
const findHumidRooms = (hass: Hass, rooms: Room[], limits: HumidityLimits): Concern[] =>
  rooms.flatMap(({ humidity: entityId, id, name }) => {
    const entity = hass.states[entityId ?? '']
    const percent = isReachable(entity) ? readNumber(entity) : undefined

    // 0 % is a reading too.
    const level =
      percent === undefined ? undefined : findHumidityLevel(percent, findHumidityLimit(limits, id))

    return level?.level === Level.Danger
      ? {
          entityId,
          level: level.level,
          name,
          note: t(level.label),
          text: formatState(hass, entity),
          urgency: humidityUrgency,
        }
      : []
  })

const findWeakDevices = (hass: Hass, devices: HomeDevice[], batteryLevel: number): Concern[] =>
  devices
    .map(device => {
      const health = readDeviceHealth(hass, device, batteryLevel)
      const place = hass.areas[device.areaId ?? '']?.name ?? ''

      return { ...createDeviceEntry(hass, device, health, place), urgency: health.urgency }
    })
    .filter(({ urgency }) => urgency > 0)

/**
 * The kind of a device is that of its main control: a plug that also measures power is a switch.
 */
const isIgnored = (
  { id, mainId }: HomeDevice,
  { ignoredDevices, ignoredDomains }: LeftOut
): boolean =>
  ignoredDevices.includes(id) || (!!mainId && ignoredDomains.includes(computeDomain(mainId)))

export const findWatched = (hass: Hass, leftOut: LeftOut): Watched => ({
  alarms: Object.values(hass.entities).filter(
    ({ device_id: deviceId, entity_id: id, hidden }) =>
      id.startsWith('binary_sensor.') &&
      alarmClasses.has(hass.states[id]?.attributes.device_class ?? '') &&
      !hidden &&
      !leftOut.hiddenDevices.includes(deviceId ?? '')
  ),
  devices: findHomeDevices(hass).filter(
    device => !(leftOut.hiddenDevices.includes(device.id) || isIgnored(device, leftOut))
  ),
  rooms: findClimateRooms(hass),
})

/**
 * Everything that should not wait, the most urgent first.
 */
export const findConcerns = (
  hass: Hass,
  { alarms, devices, rooms }: Watched,
  { batteryLevel, humidityLimits }: ConcernLimits
): Concern[] =>
  [
    ...findAlarms(hass, alarms),
    ...findHumidRooms(hass, rooms, humidityLimits),
    ...findWeakDevices(hass, devices, batteryLevel),
  ].sort((a, b) => b.urgency - a.urgency)
