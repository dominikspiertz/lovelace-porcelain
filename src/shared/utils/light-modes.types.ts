/**
 * What the dial can set on a lamp. The id is also the key of its text.
 */
export const LightModeId = {
  Color: 'color',
  Glow: 'glow',
  Warmth: 'warmth',
} as const

export type LightModeId = (typeof LightModeId)[keyof typeof LightModeId]

export const LightUnit = {
  Degrees: '°',
  Kelvin: 'Kelvin',
  Percent: 'percent',
} as const

export type LightUnit = (typeof LightUnit)[keyof typeof LightUnit]

export interface Range {
  /**
   * The scale fills from the largest value to the smallest.
   */
  inverted?: boolean
  max: number
  min: number
  step: number
}

export interface LightMode {
  id: LightModeId
  /**
   * The lamp is on and shines white, so the color mode has no value.
   */
  isWhite?: boolean
  range: Range
  unit: LightUnit
  /**
   * Undefined while the lamp reports no such value, for example when it is off or
   * shows white instead of a color.
   */
  value?: number
  write: (value: number) => Record<string, number | number[]>
  /**
   * Turns a lamp with color white.
   */
  writeWhite?: () => Record<string, number | number[]>
}
