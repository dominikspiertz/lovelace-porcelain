import type { EnergyPreferences } from '../../shared/utils/energy-preferences.types'
import type { Hass } from '../../shared/utils/hass.types'
import type { Consumer } from './consumers.types'

/**
 * The chosen sensors, otherwise the devices of Home Assistant's energy dashboard. It answers with an
 * error before it is set up.
 */
export const fetchConsumers = async (hass: Hass, entityIds?: string[]): Promise<Consumer[]> => {
  if (entityIds) {
    return entityIds.map(id => ({ id }))
  }

  try {
    const { device_consumption: devices = [] } = await hass.callWS<EnergyPreferences>({
      type: 'energy/get_prefs',
    })

    return devices.map(({ name, stat_consumption: id }) => ({ id, name }))
  } catch (error) {
    if (error instanceof Object && 'code' in error && error.code === 'not_found') {
      return []
    }

    throw error
  }
}
