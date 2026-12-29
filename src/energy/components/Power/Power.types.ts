import type { z } from 'zod/mini'
import type { powerSchema } from './Power.schema'

export type PowerConfig = z.output<typeof powerSchema>

/**
 * Home Assistant's short form: `s` is the state, `lu` the time of the update in seconds.
 */
export type StateHistory = Record<string, { lu: number; s: string }[] | undefined>

export interface PowerData {
  average?: number
  bars: (number | undefined)[]
  readings: number[]
  /**
   * The first reading, when it is younger than the time shown.
   */
  since?: number
}
