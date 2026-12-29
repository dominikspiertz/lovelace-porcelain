/**
 * The value is also the key of its text.
 */
export const Period = {
  LastWeek: 'lastWeek',
  ThisWeek: 'thisWeek',
  Today: 'today',
} as const

export type Period = (typeof Period)[keyof typeof Period]

export interface UsageHistory {
  /**
   * Per complete slot. The running day would pull it down, and so would a day on which the meter was
   * first connected.
   */
  average?: number
  total?: number
  /**
   * One entry per slot, undefined without a reading.
   */
  uses: (number | undefined)[]
}
