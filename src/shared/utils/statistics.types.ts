/**
 * One row of Home Assistant's long-term statistics. Times are in milliseconds.
 */
export interface StatisticRow {
  change?: number | null
  end: number
  max?: number | null
  mean?: number | null
  min?: number | null
  start: number
}

export type Statistics = Record<string, StatisticRow[] | undefined>

export interface StatisticsQuery {
  ids: string[]
  end?: Date | number
  period?: 'day' | 'hour' | 'month'
  start: Date | number
}
