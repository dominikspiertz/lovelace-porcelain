import type { StatisticRow } from './statistics.types'

export const SlotUnit = {
  Day: 'day',
  Hour: 'hour',
  Month: 'month',
} as const

export type SlotUnit = (typeof SlotUnit)[keyof typeof SlotUnit]

/**
 * A stretch of time up to now, cut into equal hours, calendar days or calendar months.
 */
export interface Slots {
  count: number
  /**
   * The slot of a row. Below zero for a row from before the first slot.
   */
  findSlot: (row: Pick<StatisticRow, 'end' | 'start'>) => number
  formatSlot: (index: number) => string
  /**
   * One slot earlier than needed, to see whether the first one is complete.
   */
  start: Date
  unit: SlotUnit
}
