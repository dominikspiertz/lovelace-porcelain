import { round } from 'es-toolkit'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { LightMode } from './light-modes.types'
import { LightModeId, LightUnit } from './light-modes.types'

/**
 * Home Assistant counts brightness up to this.
 */
const fullBrightness = 255

const dimmable = new Set(['brightness', 'color_temp', 'hs', 'rgb', 'rgbw', 'rgbww', 'white', 'xy'])

export const findLightModes = (lamp: HassEntityState | undefined): LightMode[] => {
  const {
    brightness,
    color_temp_kelvin: kelvin,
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

  const glow: LightMode = {
    id: LightModeId.Glow,
    range: { max: 100, min: 1, step: 1 },
    unit: LightUnit.Percent,
    value: brightness ? Math.max(1, round((brightness / fullBrightness) * 100)) : undefined,
    write: value => ({ brightness_pct: value }),
  }

  return [
    ...(supported.includes('color_temp') ? [warmth] : []),
    ...(supported.some((mode: string) => dimmable.has(mode)) ? [glow] : []),
  ]
}
