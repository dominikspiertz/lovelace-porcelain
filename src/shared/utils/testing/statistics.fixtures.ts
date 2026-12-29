import { hoursToMilliseconds } from 'date-fns'
import { range } from 'es-toolkit'
import type { StatisticRow } from '../statistics.types'

const hourMs = hoursToMilliseconds(1)

/**
 * The hourly rows of a meter that counts 1 kWh in every hour, from the first start to the last.
 */
export const createTestMeterRows = (firstStart: string, lastStart: string): StatisticRow[] =>
  range(Date.parse(firstStart), Date.parse(lastStart) + hourMs, hourMs).map(start => ({
    change: 1,
    end: start + hourMs,
    start,
  }))
