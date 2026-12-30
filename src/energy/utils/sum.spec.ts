import { describe, expect, it } from 'bun:test'
import { sumPoints, sumRows } from './sum'

describe('sum', () => {
  describe('sumPoints', () => {
    it('adds what every sensor reads at each change', () => {
      const first = [
        { reading: 100, time: 0 },
        { reading: 300, time: 20 },
      ]
      const second = [{ reading: 50, time: 10 }, { time: 30 }]

      const result = sumPoints([first, second])

      expect(result).toEqual([
        { reading: 100, time: 0 },
        { reading: 150, time: 10 },
        { reading: 350, time: 20 },
        { reading: 300, time: 30 },
      ])
    })

    it('has no reading while no sensor has one', () => {
      const result = sumPoints([[{ time: 0 }], []])

      expect(result).toEqual([{ reading: undefined, time: 0 }])
    })
  })

  describe('sumRows', () => {
    const hour = { end: 3600, start: 0 }
    const later = { end: 7200, start: 3600 }

    it('adds the use of the meters hour by hour', () => {
      const result = sumRows([
        [
          { ...hour, change: 1 },
          { ...later, change: 2 },
        ],
        [{ ...hour, change: 4 }],
      ])

      expect(result).toEqual([
        { ...hour, change: 5 },
        { ...later, change: 2 },
      ])
    })

    it('keeps an hour that no meter measured unknown', () => {
      const result = sumRows([[{ ...hour, change: null }], [{ ...hour, change: null }]])

      expect(result).toEqual([{ ...hour, change: null }])
    })
  })
})
