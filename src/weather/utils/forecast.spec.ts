import { describe, expect, it } from 'bun:test'
import { range } from 'es-toolkit'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { findDays, findHours, findRainOutlook, findRange, isHourly } from './forecast'

const now = Date.parse('2026-12-30T20:30:00+01:00')

/**
 * One entry per hour from 20:00 on, with these amounts.
 */
const createHours = (amounts: (number | undefined)[], condition = 'rainy') =>
  amounts.map((precipitation, index) => ({
    condition: precipitation ? condition : 'cloudy',
    datetime: new Date(Date.parse('2026-12-30T20:00:00+01:00') + index * 3_600_000).toISOString(),
    precipitation,
    temperature: 8,
  }))

const at = (time: string) => Date.parse(`2026-12-31T${time}:00+01:00`)

describe('forecast', () => {
  describe('findRainOutlook', () => {
    it.each([
      ['rain that ends', [1, 1, 1, 1, 1, 1, 0, 0, 0], 'rainUntilThenDry', at('02:00')],
      [
        'rain that comes back',
        [1, 0, 1, 1, 1, 0, 0, 0, 0],
        'rainUntil',
        Date.parse('2026-12-30T21:00:00+01:00'),
      ],
      ['rain until the last hour', [1, 1, 1, 1, 1, 1, 1, 1, 0], 'rainUntil', at('04:00')],
      ['rain all along', [1, 1, 1, 1, 1, 1, 1, 1, 1], 'rainAtLeast', at('05:00')],
      ['no rain', [0, 0, 0, 0, 0, 0, 0, 0, 0], 'rainNone', at('05:00')],
      ['rain that begins', [0, 0, 0, 0, 1, 1, 0, 0, 0], 'rainFrom', at('00:00')],
    ])('says of %s', (_, amounts, text, time) => {
      const result = findRainOutlook(createHours(amounts), now, 'cloudy')

      expect(result).toEqual({ text: text as 'rainNone', time })
    })

    it('looks no further than the hours that are shown', () => {
      const amounts = [...range(9).map(() => 0), 3]

      const result = findRainOutlook(createHours(amounts), now, 'sunny')

      expect(result).toEqual({ text: 'rainNone', time: at('05:00') })
    })

    it('leaves out the hours that are over', () => {
      const result = findRainOutlook(createHours([4, 0, 0]), now + 3_600_000, 'sunny')

      expect(result).toEqual({ text: 'rainNone', time: Date.parse('2026-12-30T23:00:00+01:00') })
    })

    it.each([
      ['an amount is missing', createHours([1, undefined, 0]), 'cloudy'],
      ['snow falls', createHours([0, 1, 0], 'snowy'), 'cloudy'],
      ['hail falls', createHours([1, 0, 0], 'hail'), 'cloudy'],
      ['only one hour is left', createHours([1]), 'rainy'],
      ['it rains now against the forecast', createHours([0, 0, 0]), 'pouring'],
      ['there is no forecast', [], 'cloudy'],
    ])('says nothing when %s', (_, hourly, condition) => {
      const result = findRainOutlook(hourly, now, condition)

      expect(result).toBeUndefined()
    })
  })

  describe('findHours', () => {
    it('puts now before the eight hours to come', () => {
      const current = { condition: 'rainy', temperature: 8.7 }

      const result = findHours(createHours(range(20).map(() => 0)), now, current)

      expect(result.map(({ isNow }) => isNow)).toEqual([true, ...range(8).map(() => false)])
    })

    it('is empty without an hour to come', () => {
      const result = findHours(createHours([1]), now, { condition: 'rainy' })

      expect(result).toEqual([])
    })

    it('leaves out what a forecast lacks', () => {
      const hourly = [{ datetime: '2026-12-30T21:00:00+01:00', precipitation: null }]

      const result = findHours(hourly, now, { condition: 'rainy' })

      expect(result[1]).toEqual({
        condition: undefined,
        isNow: false,
        precipitation: undefined,
        temperature: undefined,
        time: Date.parse('2026-12-30T21:00:00+01:00'),
      })
    })
  })

  describe('isHourly', () => {
    it.each([
      [1, true],
      [3, false],
    ])('tells whether hours %i apart follow each other', (step, expected) => {
      const hours = range(4).map(index => ({ isNow: false, time: index * step * 3_600_000 }))

      const result = isHourly(hours)

      expect(result).toBe(expected)
    })
  })

  describe('findDays', () => {
    const daily = range(12).map(index => ({
      datetime: new Date(
        Date.parse('2026-12-29T12:00:00+01:00') + index * 86_400_000
      ).toISOString(),
      temperature: 10 - index,
      templow: -index,
    }))

    it('shows a week from today on', () => {
      const result = findDays(createTestHass(), daily, now)

      expect(result.map(({ high, isToday }) => [high, isToday])).toEqual([
        [9, true],
        ...[8, 7, 6, 5, 4, 3].map(high => [high, false]),
      ])
    })

    it('spans from the lowest to the highest temperature', () => {
      const result = findRange(findDays(createTestHass(), daily, now))

      expect(result).toEqual({ high: 9, low: -7 })
    })

    it('has no span without a temperature', () => {
      const result = findRange(
        findDays(createTestHass(), [{ datetime: daily[1]?.datetime ?? '' }], now)
      )

      expect(result).toBeUndefined()
    })
  })
})
