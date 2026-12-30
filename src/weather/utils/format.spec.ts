import { describe, expect, it } from 'bun:test'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import {
  formatAmount,
  formatCondition,
  formatCurrent,
  formatDegrees,
  formatHour,
  formatTime,
} from './format'

const time = Date.parse('2026-12-30T21:00:00+01:00')

describe('weather format', () => {
  it.each([
    [8.4, '8°'],
    [-0.4, '0°'],
    [-3.6, '-4°'],
  ])('writes %d in whole degrees as %s', (temperature, expected) => {
    const result = formatDegrees(createTestHass(), temperature)

    expect(result).toBe(expected)
  })

  it.each([
    [8.72, '8.7°'],
    [9, '9°'],
  ])('writes the current %d as %s', (temperature, expected) => {
    const result = formatCurrent(createTestHass(), temperature)

    expect(result).toBe(expected)
  })

  it.each([
    [undefined, 6.66, '6.7 mm'],
    ['in', 0.264, '0.26 in'],
  ])('writes an amount in %s', (unit, amount, expected) => {
    const result = formatAmount(createTestHass(), amount, unit)

    expect(result).toBe(expected)
  })

  it('names a condition as Home Assistant does', () => {
    const entity = createTestEntity({ entity_id: 'weather.home', state: 'rainy' })

    const result = formatCondition(createTestHass(), entity, 'sunny')

    expect(result).toBe('Sunny')
  })

  it('writes a time', () => {
    const result = formatTime(createTestHass(), time)

    expect(result).toBe('21:00')
  })

  it.each([
    ['en', '12', '9:00 PM'],
    ['zh-Hans', '12', '下午9:00'],
    ['de', '24', '21:00'],
  ] as const)('writes a time in %s with %s hours as %s', (language, format, expected) => {
    const hass = createTestHass({ locale: { language, time_format: format, time_zone: 'server' } })

    const result = formatTime(hass, time)

    expect(result).toBe(expected)
  })

  it.each([
    ['en', '24', '21'],
    ['de', '24', '21'],
    ['en', '12', '9 PM'],
    ['zh-Hans', '24', '21'],
    ['zh-Hans', '12', '下午 9'],
  ] as const)('writes the hour in %s with %s hours as %s', (language, format, expected) => {
    const hass = createTestHass({ locale: { language, time_format: format, time_zone: 'server' } })

    const result = formatHour(hass, time)

    expect(result).toBe(expected)
  })
})
