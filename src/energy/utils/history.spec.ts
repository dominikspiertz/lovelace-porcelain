import { describe, expect, it } from 'bun:test'
import { toBuckets } from './history'
import type { Point } from './history.types'

describe('history', () => {
  describe('toBuckets', () => {
    it.each<{ buckets: (number | undefined)[]; points: Point[]; situation: string }>([
      {
        buckets: [undefined, undefined, 9, 9],
        points: [{ reading: 9, time: 20 }],
        situation: 'carries the last reading forward, not back',
      },
      {
        buckets: [5, undefined, undefined, 7],
        points: [{ reading: 5, time: 0 }, { time: 10 }, { reading: 7, time: 30 }],
        situation: 'leaves the time without a connection empty',
      },
      {
        buckets: [400, 0, 0, 0],
        points: [
          { reading: 0, time: 0 },
          { reading: 2000, time: 4 },
          { reading: 0, time: 6 },
        ],
        situation: 'keeps a short peak in the average',
      },
    ])('$situation', ({ buckets, points }) => {
      const result = toBuckets(points, [0, 40], 4)
      expect(result).toEqual(buckets)
    })
  })
})
