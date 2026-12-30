import type { Hass } from './hass.types'
import type { Statistics, StatisticsQuery } from './statistics.types'

/**
 * Hourly rows unless asked otherwise, the finest that Home Assistant keeps for good. They exist only
 * for sensors with a state class, and the running hour appears once it is over.
 */
const fetchStatistics = async (
  hass: Hass,
  { end, ids, period = 'hour', start }: StatisticsQuery,
  options: object
): Promise<Statistics> => {
  if (ids.length === 0) {
    return {}
  }

  return await hass.callWS<Statistics>({
    ...options,
    ...(end !== undefined && { end_time: new Date(Number(end)).toISOString() }),
    period,
    start_time: new Date(Number(start)).toISOString(),
    statistic_ids: ids,
    type: 'recorder/statistics_during_period',
  })
}

export const energyUnit = 'kWh'

export const fetchReadings = async (hass: Hass, query: StatisticsQuery): Promise<Statistics> =>
  await fetchStatistics(hass, query, { types: ['max', 'mean', 'min'] })

/**
 * Meters report Wh, kWh or MWh. One unit for all makes them comparable.
 */
export const fetchEnergy = async (hass: Hass, query: StatisticsQuery): Promise<Statistics> =>
  await fetchStatistics(hass, query, { types: ['change'], units: { energy: energyUnit } })
