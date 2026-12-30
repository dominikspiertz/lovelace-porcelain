import type { EnergyPreferences } from '../../shared/utils/energy-preferences.types'
import type { Hass } from '../../shared/utils/hass.types'
import type { Meters } from './home.types'

/**
 * The only power sensor on the device of the energy meter. Several are not guessed between, only
 * the total of all phases is passed over: a plug has one phase and reports nonsense there.
 */
const findPowerBeside = ({ entities, states }: Hass, energy = ''): string | undefined => {
  const deviceId = entities[energy]?.device_id

  const [only, ...others] = Object.values(entities).filter(
    ({ device_id: device, entity_id: id, hidden, translation_key: key }) =>
      deviceId &&
      device === deviceId &&
      !hidden &&
      key !== 'total_active_power' &&
      states[id]?.attributes.device_class === 'power'
  )

  return others.length === 0 ? only?.entity_id : undefined
}

/**
 * A list only when there is a sensor for every meter, because a part of them would look like all.
 */
const complete = (ids: (string | undefined)[]): string[] | undefined => {
  const found = ids.filter(id => id !== undefined)

  return found.length > 0 && found.length === ids.length ? found : undefined
}

/**
 * The meters chosen in the energy settings: those for the whole home, otherwise those for the grid.
 * Several are added up, as Home Assistant's energy dashboard does.
 */
export const findMeters = (
  hass: Hass,
  { energy_sources: sources = [] }: EnergyPreferences
): Meters => {
  const homes = sources.filter(({ type }) => type === 'home')
  const chosen = homes.length > 0 ? homes : sources.filter(({ type }) => type === 'grid')

  const meters = chosen.map(source => {
    const { stat_energy_from: from, stat_energy_to: to, stat_rate: rate = '' } = source
    // From the view of the home, energy goes to it. From the view of the grid, it comes from there.
    const energyId = (source.type === 'home' ? to : from) ?? ''
    const energy = hass.states[energyId] ? energyId : undefined

    return { energy, power: hass.states[rate] ? rate : findPowerBeside(hass, energy) }
  })

  return {
    energy: complete(meters.map(({ energy }) => energy)),
    power: complete(meters.map(({ power }) => power)),
  }
}
