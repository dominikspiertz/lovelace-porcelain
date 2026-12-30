import { hoursToMilliseconds } from 'date-fns'
import { mean } from 'es-toolkit'
import type { Extremes } from '../../shared/utils/format.types'
import { findHumidityBorders } from '../../shared/utils/humidity'
import { Level } from '../../shared/utils/level.types'
import type { Slots } from '../../shared/utils/slots.types'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { RunAbove, RunStage, SlotReading, SlotReadings } from './readings.types'

export const findExtremes = (readings: (Extremes | undefined)[]): Extremes | undefined => {
  const knownReadings = readings.filter(reading => !!reading)

  return knownReadings.length > 0
    ? {
        high: Math.max(...knownReadings.map(({ high }) => high)),
        low: Math.min(...knownReadings.map(({ low }) => low)),
      }
    : undefined
}

export const readSlots = (rows: StatisticRow[], { count, findSlot }: Slots): SlotReadings => {
  const slots = Array.from({ length: count }, (): SlotReading[] => [])

  for (const row of rows) {
    if (typeof row.mean === 'number') {
      const { max, mean: average, min } = row
      slots[findSlot(row)]?.push({ high: max ?? average, low: min ?? average, mean: average })
    }
  }

  return slots.map(readings => {
    const extremes = findExtremes(readings)

    return extremes && { ...extremes, mean: mean(readings.map(reading => reading.mean)) }
  })
}

/**
 * The newest hour appears a few minutes after it is over. A later row is missing.
 */
const newestAge = hoursToMilliseconds(2)

/**
 * Humid or too humid, undefined up to the limit.
 */
const findStage = (percent: number, limit: number): RunStage | undefined => {
  const [severelyHumid] = findHumidityBorders(limit)

  if (percent > severelyHumid) {
    return { level: Level.Danger, threshold: severelyHumid }
  }

  return percent > limit ? { level: Level.Warning, threshold: limit } : undefined
}

/**
 * For how many hours without a break the room has been as humid as it is now: above the limit, or
 * far above it. And whether it was above the limit at any time that the chart shows.
 */
export const findRunAbove = (
  rows: StatisticRow[],
  { findSlot }: Slots,
  limit: number
): RunAbove => {
  const shownRows = rows.filter(row => findSlot(row) >= 0)
  let stage: RunStage | undefined
  let count = 0
  let next = Date.now() - newestAge

  // From the newest hour back to where the stage changed, or a row is missing.
  for (const { end, mean: average, start } of shownRows.toReversed()) {
    const found = end >= next && typeof average === 'number' ? findStage(average, limit) : undefined

    if (!found || (stage && found.level !== stage.level)) {
      break
    }

    stage = found
    count += 1
    next = start
  }

  return { count, stage, wasAbove: shownRows.some(row => (row.mean ?? 0) > limit) }
}
