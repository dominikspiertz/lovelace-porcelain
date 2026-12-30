import { startOfDay, subDays } from 'date-fns'
import { mean, median, sum } from 'es-toolkit'
import { toZonedDate } from '../../shared/utils/dates'
import type { Zone } from '../../shared/utils/hass.types'
import type { Statistics } from '../../shared/utils/statistics.types'
import { findCost } from './cost'
import type { EnergyMeter, EnergySetup } from './setup.types'
import type { Standby } from './standby.types'

export const standbyDays = 30
const quietHours = 3
const leastDays = 3
/**
 * A day on which the clocks go forward has 23 hours.
 */
const hoursPerFullDay = 23
const hoursPerYear = 8760

const sumStatistic = (rows: Statistics[string]): number | undefined => {
  const changes = (rows ?? []).flatMap(({ change }) => change ?? [])

  return changes.length > 0 ? sum(changes) : undefined
}

/**
 * A meter correction is not use, and its hour would look quieter than it was.
 */
const isUse = (change: number | null | undefined): change is number =>
  typeof change === 'number' && change >= 0

/**
 * Money per kWh of these days, when every meter records its cost.
 */
const findAveragePrice = (meters: EnergyMeter[], statistics: Statistics): number | undefined => {
  const costs = meters.map(({ cost, id, price }) =>
    cost ? findCost(statistics[id] ?? [], statistics[cost] ?? [], price).cost : undefined
  )
  const energy = sum(meters.map(({ id }) => sumStatistic(statistics[id]) ?? 0))

  return energy > 0 && costs.every(cost => cost !== undefined) ? sum(costs) / energy : undefined
}

/**
 * What runs all the time: of each full day the three quietest hours of all meters together, then the
 * middle of the days.
 */
export const toStandby = (
  hass: Zone,
  { devices, grid }: EnergySetup,
  statistics: Statistics
): Standby | undefined => {
  const meters = (grid.length > 0 ? grid : devices).filter(({ id }) =>
    statistics[id]?.some(({ change }) => typeof change === 'number')
  )

  const hours = new Map<number, number[]>()

  for (const { id } of meters) {
    for (const { change, start } of statistics[id] ?? []) {
      if (isUse(change)) {
        hours.set(start, [...(hours.get(start) ?? []), change])
      }
    }
  }

  const days = new Map<number, number[]>()

  for (const [start, uses] of hours) {
    // An hour that a meter misses would look quieter than it was.
    if (uses.length === meters.length) {
      const day = Number(startOfDay(toZonedDate(hass, start)))
      days.set(day, [...(days.get(day) ?? []), sum(uses)])
    }
  }

  const quiet = [...days.values()]
    .filter(uses => uses.length >= hoursPerFullDay)
    .map(uses => mean(uses.toSorted((a, b) => a - b).slice(0, quietHours)))

  if (quiet.length < leastDays) {
    return
  }

  // kWh in an hour is kW.
  const kilowatts = Math.max(0, median(quiet))

  const yearly = kilowatts * hoursPerYear
  const price = findAveragePrice(meters, statistics)

  return {
    costPerYear: price === undefined ? undefined : yearly * price,
    perDay: kilowatts * 24,
    perYear: yearly,
    watts: kilowatts * 1000,
  }
}

export const findStandbyInterval = (hass: Zone, time = Date.now()): { end: Date; start: Date } => {
  const end = startOfDay(toZonedDate(hass, time))

  return { end, start: subDays(end, standbyDays) }
}
