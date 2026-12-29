import type { Hass, HassRegistryEntity } from './hass.types'
import type { Room } from './rooms.types'
import { ClimateKind } from './rooms.types'

/**
 * The sensor chosen in the settings of the room. Without a choice the only one in the room counts,
 * several are never guessed between: one of them may sit in a fridge or a processor.
 */
const findRoomSensor = (hass: Hass, areaId: string, kind: ClimateKind): string | undefined => {
  const [only, ...others] = Object.values(hass.entities).filter(
    entity =>
      entity.entity_id.startsWith('sensor.') &&
      !entity.entity_category &&
      !entity.hidden &&
      hass.states[entity.entity_id]?.attributes.device_class === kind &&
      findAreaId(hass, entity) === areaId
  )

  return (
    hass.areas[areaId]?.[`${kind}_entity_id`] ?? (others.length === 0 ? only?.entity_id : undefined)
  )
}

export const findAreaId = (
  { devices }: Pick<Hass, 'devices'>,
  { area_id: areaId, device_id: deviceId }: HassRegistryEntity
): string | undefined => {
  const device = devices[deviceId ?? '']

  return areaId ?? device?.area_id ?? devices[device?.parent_device_id ?? '']?.area_id ?? undefined
}

/**
 * All rooms with a climate reading, in the order of Home Assistant or of the given list.
 */
export const findClimateRooms = (hass: Hass, areaIds = Object.keys(hass.areas)): Room[] =>
  areaIds
    .flatMap(id => hass.areas[id] ?? [])
    .map(({ area_id: id, name }) => ({
      humidity: findRoomSensor(hass, id, ClimateKind.Humidity),
      id,
      name,
      temperature: findRoomSensor(hass, id, ClimateKind.Temperature),
    }))
    .filter(({ humidity, temperature }) => humidity ?? temperature)

export const listSensors = (rooms: Room[]): string[] =>
  rooms.flatMap(({ humidity, temperature }) => [humidity, temperature]).flatMap(id => id ?? [])
