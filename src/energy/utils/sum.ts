import { sortBy, sumBy, uniq } from 'es-toolkit'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { Point } from './history.types'

/**
 * One history out of several: at every change, what all of them read then. One that is not reachable
 * counts for nothing, and a time without any reading stays without one.
 */
export const sumPoints = (series: Point[][]): Point[] => {
  const times = uniq(series.flat().map(({ time }) => time)).toSorted((a, b) => a - b)
  const next = series.map(() => 0)

  return times.map(time => {
    const readings = series.flatMap((points, index) => {
      let position = next[index] ?? 0

      while ((points[position]?.time ?? Number.POSITIVE_INFINITY) <= time) {
        position += 1
      }

      next[index] = position

      return points[position - 1]?.reading ?? []
    })

    return { reading: readings.length > 0 ? sumBy(readings, reading => reading) : undefined, time }
  })
}

/**
 * One row per hour out of the rows of several meters.
 */
export const sumRows = (series: StatisticRow[][]): StatisticRow[] => {
  const rows = new Map<number, StatisticRow>()

  for (const row of series.flat()) {
    const sum = rows.get(row.start)
    const isKnown = typeof row.change === 'number' || typeof sum?.change === 'number'

    rows.set(row.start, {
      ...row,
      change: isKnown ? (sum?.change ?? 0) + (row.change ?? 0) : null,
    })
  }

  return sortBy([...rows.values()], ['start'])
}
