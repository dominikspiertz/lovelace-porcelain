import type { EnergyInfo, EnergyPreferences } from '../../shared/utils/energy-preferences.types'
import type { Hass } from '../../shared/utils/hass.types'
import type { EnergyMeter, EnergySetup, Price } from './setup.types'

type Source = NonNullable<EnergyPreferences['energy_sources']>[number]

const findPrice = (source: Source): Price => {
  const { entity_energy_price: entity, number_energy_price: value } = source

  if (entity) {
    return { entity, kind: 'sensor' }
  }

  // A price of 0 is a price.
  if (typeof value === 'number') {
    return { kind: 'fixed', value }
  }

  return { kind: source.stat_cost ? 'cost' : 'none' }
}

export const toSetup = (
  { device_consumption: devices = [], energy_sources: sources = [] }: EnergyPreferences,
  { cost_sensors: costs = {} }: EnergyInfo
): EnergySetup => {
  const grid = sources.flatMap((source): EnergyMeter | never[] => {
    const id = source.stat_energy_from

    if (source.type !== 'grid' || !id) {
      return []
    }

    const price = findPrice(source)
    const cost = source.stat_cost || (price.kind === 'none' ? undefined : costs[id])

    return { cost, id, name: source.name, price }
  })

  const metered = devices.map(
    ({ included_in_stat: parent, name, stat_consumption: id }): EnergyMeter => ({
      id,
      name,
      parent,
      price: { kind: 'none' },
    })
  )

  return {
    devices: metered,
    grid,
    hasOwnSupply: sources.some(({ type }) => type === 'solar' || type === 'battery'),
  }
}

/**
 * Only reads. Home Assistant answers with an error before the energy dashboard is set up.
 */
export const fetchSetup = async (hass: Hass): Promise<EnergySetup> => {
  try {
    const [preferences, info] = await Promise.all([
      hass.callWS<EnergyPreferences>({ type: 'energy/get_prefs' }),
      hass.callWS<EnergyInfo>({ type: 'energy/info' }),
    ])

    return toSetup(preferences, info)
  } catch (error) {
    if (error instanceof Object && 'code' in error && error.code === 'not_found') {
      return toSetup({}, {})
    }

    throw error
  }
}
