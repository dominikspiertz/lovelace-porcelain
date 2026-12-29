import { range } from 'es-toolkit'
import type { Point } from './history.types'

/**
 * Averages the readings of each stretch of time by how long they lasted. A short peak between two
 * stretches is not lost, and one without a reading stays empty.
 */
export const toBuckets = (
  points: Point[],
  [start, end]: [number, number],
  count: number
): (number | undefined)[] => {
  const width = (end - start) / count

  return range(count).map(index => {
    const from = start + width * index
    let duration = 0
    let total = 0

    for (const [position, { reading, time }] of points.entries()) {
      const until = points[position + 1]?.time ?? end
      const lasted = Math.min(until, from + width) - Math.max(time, from)

      // Zero is a reading too.
      if (reading !== undefined && lasted > 0) {
        duration += lasted
        total += reading * lasted
      }
    }

    return duration > 0 ? total / duration : undefined
  })
}
