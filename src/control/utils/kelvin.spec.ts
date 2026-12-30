import { describe, expect, it } from 'bun:test'
import { kelvinToRgb } from './kelvin'

describe('kelvinToRgb', () => {
  it.each([
    [1800, [255, 126, 0]],
    [2200, [255, 146, 39]],
    [4000, [255, 206, 166]],
    [6600, [255, 255, 255]],
    [10_000, [202, 218, 255]],
  ])('gives the color of %d Kelvin', (kelvin, color) => {
    const result = kelvinToRgb(kelvin)

    expect(result).toEqual(color as [number, number, number])
  })
})
