import { clamp, round } from 'es-toolkit'
import type { Range } from '../../shared/utils/light-modes.types'
import type { ScalePoint } from './scale.types'

/**
 * The scale begins at the bottom left and leaves a gap below.
 */
const startDegrees = 135

const sweepDegrees = 270

const fullCircle = 360

const radiansPerDegree = Math.PI / 180

export const toRatio = (value: number, { inverted, max, min }: Range): number => {
  const ratio = max === min ? 0 : clamp((value - min) / (max - min), 0, 1)

  return inverted ? 1 - ratio : ratio
}

export const toValue = (ratio: number, { inverted, max, min, step }: Range): number => {
  const along = inverted ? 1 - ratio : ratio

  return clamp(round((min + along * (max - min)) / step) * step, min, max)
}

/**
 * Where a point around the middle lies on the scale. Each half of the gap belongs to its end.
 */
export const pointToRatio = (x: number, y: number): number => {
  const degrees = Math.atan2(y, x) / radiansPerDegree
  const turned = (degrees - startDegrees + fullCircle) % fullCircle
  const gapMiddle = (sweepDegrees + fullCircle) / 2

  return turned > gapMiddle ? 0 : clamp(turned / sweepDegrees, 0, 1)
}

/**
 * A finger that slides over the gap at the bottom stays on its end instead of jumping to the other.
 */
export const followDrag = (previous: number, next: number): number =>
  Math.abs(next - previous) > 0.5 ? Math.round(previous) : next

export const toPoint = (ratio: number, radius: number): ScalePoint => {
  const radians = (startDegrees + ratio * sweepDegrees) * radiansPerDegree

  return { x: Math.cos(radians) * radius, y: Math.sin(radians) * radius }
}
