import { clamp, round } from 'es-toolkit'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { LightMode } from './light-modes.types'
import { LightModeId, LightUnit } from './light-modes.types'

/**
 * Home Assistant counts brightness up to this.
 */
const fullBrightness = 255

const colored = new Set(['hs', 'rgb', 'rgbw', 'rgbww', 'xy'])

/**
 * In these a lamp with color shines white. Its hue is then only worked out from that white.
 */
const white = new Set(['color_temp', 'white'])

/**
 * Neutral white. Warmer white looks orange on a color strip.
 */
const neutralKelvin = 4000

const dimmable = new Set(['brightness', 'color_temp', 'hs', 'rgb', 'rgbw', 'rgbww', 'white', 'xy'])

export const findLightModes = (lamp: HassEntityState | undefined): LightMode[] => {
  const {
    brightness,
    color_mode: shown,
    color_temp_kelvin: kelvin,
    hs_color: hs,
    max_color_temp_kelvin: max = 6500,
    min_color_temp_kelvin: min = 2000,
    supported_color_modes: supported = [],
  }: HassEntityState['attributes'] = lamp?.attributes ?? {}

  const warmth: LightMode = {
    id: LightModeId.Warmth,
    // Warmer light has fewer Kelvin, so more warmth is the lower number.
    range: { inverted: true, max, min, step: 50 },
    unit: LightUnit.Kelvin,
    value: kelvin ?? undefined,
    write: value => ({ color_temp_kelvin: value }),
  }

  // A lamp without white diodes mixes white: a color without any saturation.
  const isWhiteNow = white.has(shown) || hs?.[1] === 0

  const color: LightMode = {
    id: LightModeId.Color,
    isWhite: lamp?.state === 'on' && isWhiteNow,
    range: { max: 360, min: 0, step: 5 },
    unit: LightUnit.Degrees,
    value: hs && !isWhiteNow ? round(hs[0]) : undefined,
    write: value => ({ hs_color: [value, 100] }),
    writeWhite: (): Record<string, number | number[]> =>
      supported.includes('color_temp')
        ? { color_temp_kelvin: clamp(neutralKelvin, min, max) }
        : { hs_color: [0, 0] },
  }

  const glow: LightMode = {
    id: LightModeId.Glow,
    range: { max: 100, min: 1, step: 1 },
    unit: LightUnit.Percent,
    value: brightness ? Math.max(1, round((brightness / fullBrightness) * 100)) : undefined,
    write: value => ({ brightness_pct: value }),
  }

  // Color wins: a lamp that has it is not offered warmth as well.
  const tone = supported.some((mode: string) => colored.has(mode))
    ? [color]
    : supported.includes('color_temp')
      ? [warmth]
      : []

  return [...tone, ...(supported.some((mode: string) => dimmable.has(mode)) ? [glow] : [])]
}
