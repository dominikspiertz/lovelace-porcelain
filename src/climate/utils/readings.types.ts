import type { Extremes } from '../../shared/utils/format.types'
import type { Level } from '../../shared/utils/level.types'

export interface SlotReading extends Extremes {
  mean: number
}

/**
 * One entry per slot, undefined without a reading.
 */
export type SlotReadings = (SlotReading | undefined)[]

export interface RunStage {
  level: Level
  /**
   * The percentage that the hours of this stage are above.
   */
  threshold: number
}

export interface RunAbove {
  count: number
  /**
   * That of the newest hour, undefined when it is not above the limit.
   */
  stage?: RunStage
  wasAbove: boolean
}
