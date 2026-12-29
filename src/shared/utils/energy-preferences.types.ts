/**
 * The settings of Home Assistant's energy dashboard, as `energy/get_prefs` answers them.
 */
export interface EnergyPreferences {
  device_consumption?: { name?: string; stat_consumption: string }[]
  energy_sources?: {
    stat_energy_from?: string | null
    stat_energy_to?: string | null
    stat_rate?: string
    type: string
  }[]
}
