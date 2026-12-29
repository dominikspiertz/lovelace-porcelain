import { describe, expect, it } from 'bun:test'
import { followDrag, pointToRatio, toRatio, toValue } from './scale'

describe('scale', () => {
  const kelvin = { max: 4000, min: 2200, step: 50 }

  const warmth = { ...kelvin, inverted: true }

  describe('toValue', () => {
    it.each([
      { range: kelvin, ratio: 0.28, value: 2700 },
      { range: warmth, ratio: 1, value: 2200 },
      { range: warmth, ratio: 0, value: 4000 },
    ])('turns the position $ratio into $value', ({ range, ratio, value }) => {
      const result = toValue(ratio, range)
      expect(result).toBe(value)
    })
  })

  describe('toRatio', () => {
    it.each([
      { range: kelvin, ratio: 1, value: 9000 },
      { range: kelvin, ratio: 0, value: 100 },
      { range: warmth, ratio: 1, value: 2200 },
    ])('puts $value at $ratio', ({ range, ratio, value }) => {
      const result = toRatio(value, range)
      expect(result).toBe(ratio)
    })
  })

  describe('pointToRatio', () => {
    it.each([
      { place: 'the top as the middle', ratio: 0.5, x: 0, y: -1 },
      { place: 'the left of the gap as the start', ratio: 0, x: -0.1, y: 1 },
      { place: 'the right of the gap as the end', ratio: 1, x: 0.1, y: 1 },
    ])('reads $place', ({ ratio, x, y }) => {
      const result = pointToRatio(x, y)
      expect(result).toBeCloseTo(ratio)
    })
  })

  describe('followDrag', () => {
    it.each([
      { next: 0, previous: 0.97, ratio: 1 },
      { next: 1, previous: 0.03, ratio: 0 },
      { next: 0.5, previous: 0.4, ratio: 0.5 },
    ])('goes from $previous over $next to $ratio', ({ next, previous, ratio }) => {
      const result = followDrag(previous, next)
      expect(result).toBe(ratio)
    })
  })
})
