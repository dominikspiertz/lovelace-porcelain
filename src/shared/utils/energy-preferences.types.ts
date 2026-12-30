/**
 * The settings of Home Assistant's energy dashboard, as `energy/get_prefs` answers them.
 */
export interface EnergyPreferences {
  device_consumption?: { included_in_stat?: string; name?: string; stat_consumption: string }[]
  energy_sources?: {
    entity_energy_price?: string | null
    name?: string
    number_energy_price?: number | null
    stat_cost?: string | null
    stat_energy_from?: string | null
    stat_energy_to?: string | null
    stat_rate?: string
    type: string
  }[]
}

/**
 * What `energy/info` answers: the cost sensor of every meter that has a price, by its energy sensor.
 */
export interface EnergyInfo {
  cost_sensors?: Record<string, string>
}
