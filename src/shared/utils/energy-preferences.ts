import type { EnergyPreferences } from './energy-preferences.types'
import type { Hass } from './hass.types'

interface Kept {
  /**
   * The question that is on its way. Several cards ask it at the same moment.
   */
  asked?: Promise<EnergyPreferences>
  latest?: EnergyPreferences
}

const kept = new WeakMap<Hass['connection'], Kept>()

/**
 * Home Assistant answers with an error before the energy dashboard is set up, which is empty here.
 */
export const askEnergy = async <T extends object>(
  hass: Hass,
  type: string
): Promise<Partial<T>> => {
  try {
    return await hass.callWS<T>({ type })
  } catch (error) {
    if (error instanceof Object && 'code' in error && error.code === 'not_found') {
      return {}
    }

    throw error
  }
}

/**
 * The energy settings as they are now, for figures.
 */
export const fetchPreferences = async (hass: Hass): Promise<EnergyPreferences> => {
  const entry = kept.get(hass.connection) ?? {}
  kept.set(hass.connection, entry)

  entry.asked ??= askEnergy<EnergyPreferences>(hass, 'energy/get_prefs').finally(() => {
    entry.asked = undefined
  })
  entry.latest = await entry.asked

  return entry.latest
}

/**
 * The energy settings as anybody on the page has last seen them, for the size of what is still
 * loading: how many rows there will be stands in the settings, long before the figures arrive.
 */
export const recallPreferences = async (hass: Hass): Promise<EnergyPreferences> =>
  kept.get(hass.connection)?.latest ?? (await fetchPreferences(hass))
