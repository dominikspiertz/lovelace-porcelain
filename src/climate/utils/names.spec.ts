import { describe, expect, it } from 'bun:test'
import { hasLongWord } from './names'

describe('names', () => {
  describe('hasLongWord', () => {
    it.each([
      ['Hauswirtschaftsraum', true],
      ['Wohn- und Esszimmer', false],
      ['A room with many short words', false],
    ])('reads %s', (name, expected) => {
      const result = hasLongWord(name)

      expect(result).toBe(expected)
    })
  })
})
