import { hoursToMilliseconds } from 'date-fns'
import { mean } from 'es-toolkit'
import type { Extremes } from '../../shared/utils/format.types'
import type { Slots } from '../../shared/utils/slots.types'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { RunAbove, SlotReading, SlotReadings } from './readings.types'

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
 * For how many hours without a break the room is above the limit, and the most humid of them. And
 * whether it was above at any time that the chart shows.
 */
export const findRunAbove = (
  rows: StatisticRow[],
  { findSlot }: Slots,
  limit: number
): RunAbove => {
  const shownRows = rows.filter(row => findSlot(row) >= 0)
  const run: number[] = []
  let next = Date.now() - newestAge

  // From the newest hour back to where the humidity rose above the limit, or a row is missing.
  for (const { end, mean: average, start } of shownRows.toReversed()) {
    if (end < next || typeof average !== 'number' || average <= limit) {
      break
    }

    run.push(average)
    next = start
  }

  return {
    count: run.length,
    peak: Math.max(...run),
    wasAbove: shownRows.some(row => (row.mean ?? 0) > limit),
  }
}
