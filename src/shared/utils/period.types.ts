/**
 * The value is also the key of its text in the switch.
 */
export const PeriodUnit = {
  Day: 'periodDay',
  Month: 'month',
  Week: 'week',
  Year: 'year',
} as const

export type PeriodUnit = (typeof PeriodUnit)[keyof typeof PeriodUnit]

export interface PeriodChoice {
  /**
   * 0 is the running period, -1 the one before it.
   */
  offset: number
  unit: PeriodUnit
}

export interface Interval {
  end: Date
  start: Date
}
