import { formatName } from '../../shared/utils/format'
import type { Hass } from '../../shared/utils/hass.types'
import { findAreaId } from '../../shared/utils/rooms'
import type { EnergyMeter } from './setup.types'

export const nameMeter = (hass: Hass, { id, name }: EnergyMeter): string =>
  name || formatName(hass, hass.states[id], undefined, id)

/**
 * A statistic from outside has no entity and so no room.
 */
export const findMeterArea = (hass: Hass, id: string): string | undefined => {
  const entity = hass.entities[id]

  return entity && findAreaId(hass, entity)
}
