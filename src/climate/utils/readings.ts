import { mean } from 'es-toolkit'
import type { Extremes } from '../../shared/utils/format.types'
import type { Slots } from '../../shared/utils/slots.types'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { HoursAbove, SlotReading, SlotReadings } from './readings.types'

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
 * How many hours were above the limit, and the most humid of them.
 */
export const findHoursAbove = (
  rows: StatisticRow[],
  { findSlot }: Slots,
  limit: number
): HoursAbove => {
  const means = rows.filter(row => findSlot(row) >= 0).map(row => row.mean ?? 0)
  const meansAbove = means.filter(average => average > limit)

  return { count: meansAbove.length, peak: Math.max(...meansAbove) }
}
