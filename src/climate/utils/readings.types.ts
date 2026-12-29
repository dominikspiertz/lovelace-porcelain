import type { Extremes } from '../../shared/utils/format.types'

export interface SlotReading extends Extremes {
  mean: number
}

/**
 * One entry per slot, undefined without a reading.
 */
export type SlotReadings = (SlotReading | undefined)[]

export interface HoursAbove {
  count: number
  peak: number
}
