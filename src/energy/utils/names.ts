import { formatName } from '../../shared/utils/format'
import type { Hass } from '../../shared/utils/hass.types'
import { findAreaId } from '../../shared/utils/rooms'
import type { EnergyMeter } from './setup.types'

/**
 * The name of a meter's device, as the person calls it.
 */
const findDeviceName = (hass: Hass, id: string): string | undefined => {
  const device = hass.devices[hass.entities[id]?.device_id ?? '']

  return device?.name_by_user || device?.name || undefined
}

/**
 * The name set in the energy settings, otherwise that of the device, otherwise that of the entity.
 * Where several of the listed meters share a device name, the entity tells them apart.
 */
export const nameMeter = (hass: Hass, { id, name }: EnergyMeter, listed: EnergyMeter[]): string => {
  if (name) {
    return name
  }

  const entity = hass.states[id]
  const fullName = formatName(hass, entity, undefined, id)
  const device = findDeviceName(hass, id)

  if (!device) {
    return fullName
  }

  const isShared = listed.some(
    other => other.id !== id && !other.name && findDeviceName(hass, other.id) === device
  )

  if (!isShared) {
    return device
  }

  const own = formatName(hass, entity, { type: 'entity' })

  return own && own !== device ? `${device} · ${own}` : fullName
}

/**
 * A statistic from outside has no entity and so no room.
 */
export const findMeterArea = (hass: Hass, id: string): string | undefined => {
  const entity = hass.entities[id]

  return entity && findAreaId(hass, entity)
}
