import { clamp } from 'es-toolkit'
import type { Steps } from './slider.types'

/**
 * Where a key takes a slider that begins at 0. Undefined for a key that a slider does not know.
 */
export const moveByKey = (
  key: string,
  value: number,
  { max, page, step }: Steps
): number | undefined => {
  const offset = {
    ArrowDown: -step,
    ArrowLeft: -step,
    ArrowRight: step,
    ArrowUp: step,
    End: max,
    Home: -max,
    PageDown: -page,
    PageUp: page,
  }[key]

  return offset && clamp(value + offset, 0, max)
}
