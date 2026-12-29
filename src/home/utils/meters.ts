import type { EnergyPreferences } from '../../shared/utils/energy-preferences.types'
import type { Hass } from '../../shared/utils/hass.types'
import type { Meters } from './home.types'

/**
 * The only power sensor on the device of the energy meter. Several are not guessed between.
 */
const findPowerBeside = ({ entities, states }: Hass, energy = ''): string | undefined => {
  const deviceId = entities[energy]?.device_id

  const [only, ...others] = Object.values(entities).filter(
    ({ device_id: device, entity_id: id, hidden }) =>
      deviceId && device === deviceId && !hidden && states[id]?.attributes.device_class === 'power'
  )

  return others.length === 0 ? only?.entity_id : undefined
}

/**
 * The meters chosen in the energy settings: the one for the whole home, otherwise the only one for
 * the grid. Two grid meters are two halves of the truth, so neither is shown.
 */
export const findMeters = (
  hass: Hass,
  { energy_sources: sources = [] }: EnergyPreferences
): Meters => {
  const homes = sources.filter(({ type }) => type === 'home')

  const [source, ...others] =
    homes.length > 0 ? homes : sources.filter(({ type }) => type === 'grid')

  if (!source || others.length > 0) {
    return {}
  }

  const { stat_energy_from: from, stat_energy_to: to, stat_rate: rate = '' } = source
  // From the view of the home, energy goes to it. From the view of the grid, it comes from there.
  const energyId = (source.type === 'home' ? to : from) ?? ''
  const meter = hass.states[energyId] ? energyId : undefined

  return { energy: meter, power: hass.states[rate] ? rate : findPowerBeside(hass, meter) }
}
