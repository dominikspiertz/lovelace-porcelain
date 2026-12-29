import { minBy } from 'es-toolkit'
import { rankDomain, readNumber } from '../../shared/utils/entities'
import { formatState } from '../../shared/utils/format'
import type { Hass } from '../../shared/utils/hass.types'
import { Level } from '../../shared/utils/level.types'
import type { Entry } from '../components/EntryList/EntryList.types'
import type { Battery, DeviceHealth, HomeDevice } from './devices.types'

const veryLowBattery = 10

const batteryUrgency: Record<Level, number> = {
  [Level.Danger]: 3,
  [Level.Warning]: 1,
}

const silentUrgency = 2

const rateBattery = (percent: number, lowBelow: number): Level | undefined => {
  if (percent <= veryLowBattery) {
    return Level.Danger
  }

  return percent <= lowBelow ? Level.Warning : undefined
}

/**
 * The weakest battery. Some devices only warn, with a sensor that is on when the battery is low.
 */
const findBattery = (
  { states }: Hass,
  batteryIds: string[],
  lowBelow: number
): Battery | undefined => {
  const batteries = batteryIds.flatMap(id => {
    const percent = states[id]?.state === 'on' ? 0 : readNumber(states[id])

    // An empty battery reads 0.
    return percent === undefined ? [] : { id, level: rateBattery(percent, lowBelow), percent }
  })

  return minBy(batteries, ({ percent }) => percent)
}

/**
 * Everything Home Assistant calls a device, without its own services such as the backup. A part of a
 * device, such as one socket of a power strip, counts as the device it belongs to. Sorted by name.
 */
export const findHomeDevices = ({ devices, entities, locale, states }: Hass): HomeDevice[] => {
  const findRootId = (id: string | null | undefined): string | undefined => {
    const device = devices[id ?? '']

    return devices[device?.parent_device_id ?? '']?.id ?? device?.id
  }

  const entitiesByDevice = Map.groupBy(Object.values(entities), ({ device_id: id }) =>
    findRootId(id)
  )

  const isBattery = (id: string): boolean => states[id]?.attributes.device_class === 'battery'

  return Object.values(devices)
    .filter(({ entry_type: type, id }) => type !== 'service' && findRootId(id) === id)
    .map(({ area_id: areaId, id, name, name_by_user: chosenName }) => {
      const deviceEntities = entitiesByDevice.get(id) ?? []
      const entityIds = deviceEntities.map(entity => entity.entity_id)

      const operableIds = deviceEntities
        .filter(entity => !(entity.entity_category || entity.hidden))
        .map(entity => entity.entity_id)
        .filter(entityId => states[entityId] && !isBattery(entityId))

      return {
        areaId: areaId ?? undefined,
        batteryIds: entityIds.filter(isBattery),
        entityIds,
        id,
        mainId: minBy(operableIds, rankDomain),
        name: chosenName || name || '',
      }
    })
    .filter(({ name }) => name)
    .sort((a, b) => a.name.localeCompare(b.name, locale.language))
}

/**
 * A device is unavailable when nothing of it answers: one silent entity is often only a function that
 * is off. An almost empty battery is more urgent, a silent device may just be off at the wall.
 */
export const readDeviceHealth = (
  hass: Hass,
  { batteryIds, entityIds }: HomeDevice,
  lowBelow: number
): DeviceHealth => {
  const entityStates = entityIds.flatMap(id => hass.states[id] ?? [])

  if (entityStates.length > 0 && entityStates.every(({ state }) => state === 'unavailable')) {
    return { isUnavailable: true, urgency: silentUrgency }
  }

  const battery = findBattery(hass, batteryIds, lowBelow)

  return {
    battery,
    isUnavailable: false,
    urgency: battery?.level ? batteryUrgency[battery.level] : 0,
  }
}

/**
 * One row about a device. Among what needs attention it says the place, and a low battery is the
 * point there, not the device. Without a place it says what the device is doing.
 */
export const createDeviceEntry = (
  hass: Hass,
  { batteryIds, entityIds, mainId, name }: HomeDevice,
  { battery, isUnavailable }: DeviceHealth,
  place?: string
): Entry => {
  // Without a room the place is empty, but still asked for.
  const lowBattery = place !== undefined && battery?.level ? battery.id : undefined

  const entityId = [lowBattery, mainId, ...batteryIds, ...entityIds].find(
    id => hass.states[id ?? '']
  )

  const mainEntity = hass.states[mainId ?? '']

  return {
    ...(isUnavailable && {
      level: Level.Warning,
      text: formatState(hass, hass.states[entityId ?? '']),
    }),
    ...(battery && {
      battery: hass.localize('component.sensor.entity_component.battery.name'),
      level: battery.level,
      text: formatState(hass, hass.states[battery.id]),
    }),
    entityId,
    name,
    note: place ?? (mainEntity && !isUnavailable ? formatState(hass, mainEntity) : undefined),
  }
}
