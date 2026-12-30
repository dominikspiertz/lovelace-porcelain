import { describe, expect, it } from 'bun:test'
import { countShown } from './shown'

describe('shown', () => {
  describe('countShown', () => {
    it.each([
      [1, 3],
      [2, 4],
      [3, 3],
      [4, 4],
      [5, 5],
    ])('fills the rows of %i columns with %i entries', (columns, expected) => {
      const result = countShown(columns)

      expect(result).toBe(expected)
    })
  })
})
