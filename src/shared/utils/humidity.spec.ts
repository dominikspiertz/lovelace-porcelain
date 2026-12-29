import { describe, expect, it } from 'bun:test'
import type { TextKey } from '../i18n/i18n.types'
import { findHumidityLevel } from './humidity'

describe('humidity', () => {
  describe('findHumidityLevel', () => {
    it.each<{ label?: TextKey; limit: number; percent: number }>([
      { label: 'tooDry', limit: 60, percent: 25 },
      { label: 'dry', limit: 60, percent: 35 },
      { label: undefined, limit: 60, percent: 40 },
      { label: undefined, limit: 60, percent: 60 },
      { label: 'humid', limit: 60, percent: 65 },
      { label: 'tooHumid', limit: 60, percent: 71 },
      { label: undefined, limit: 70, percent: 65 },
      { label: 'humid', limit: 70, percent: 75 },
    ])('calls $percent percent $label with a limit of $limit', ({ label, limit, percent }) => {
      const result = findHumidityLevel(percent, limit)
      const resultLabel = result?.label

      expect(resultLabel).toBe(label)
    })
  })
})
