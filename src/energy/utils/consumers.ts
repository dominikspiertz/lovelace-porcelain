import { fetchPreferences } from '../../shared/utils/energy-preferences'
import type { EnergyPreferences } from '../../shared/utils/energy-preferences.types'
import type { Hass } from '../../shared/utils/hass.types'
import type { Consumer } from './consumers.types'

/**
 * The devices of Home Assistant's energy dashboard.
 */
export const toConsumers = ({ device_consumption: devices = [] }: EnergyPreferences): Consumer[] =>
  devices.map(({ name, stat_consumption: id }) => ({ id, name }))

/**
 * The chosen sensors, otherwise the devices of the energy dashboard.
 */
export const fetchConsumers = async (hass: Hass, entityIds?: string[]): Promise<Consumer[]> =>
  entityIds ? entityIds.map(id => ({ id })) : toConsumers(await fetchPreferences(hass))
