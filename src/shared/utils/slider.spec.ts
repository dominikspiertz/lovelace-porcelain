import { describe, expect, it } from 'bun:test'
import { moveByKey } from './slider'

describe('slider', () => {
  describe('moveByKey', () => {
    it.each([
      { from: 12, key: 'ArrowLeft', to: 11 },
      { from: 12, key: 'PageUp', to: 18 },
      { from: 23, key: 'ArrowRight', to: 23 },
      { from: 12, key: 'Home', to: 0 },
      { from: 12, key: 'End', to: 23 },
      { from: 12, key: 'Tab', to: undefined },
    ])('goes from $from to $to with $key', ({ from, key, to }) => {
      const result = moveByKey(key, from, { max: 23, page: 6, step: 1 })
      expect(result).toBe(to)
    })
  })
})
