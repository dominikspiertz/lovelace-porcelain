import type { Interval, PeriodChoice } from '../../shared/utils/period.types'
import type { Statistics } from '../../shared/utils/statistics.types'
import type { EnergyMeter, EnergySetup } from './setup.types'

/**
 * What one meter, one room or all of them used in a period.
 */
export interface Use {
  /**
   * The same time of the period before. Undefined without complete readings there.
   */
  before?: number
  cost?: number
  now?: number
}

export interface MeterUse extends Use {
  meter: EnergyMeter
  /**
   * Where its readings end, when that is earlier than for the others.
   */
  stale?: number
}

export interface PeriodData {
  choice: PeriodChoice
  interval: Interval
  previous: Interval
  setup: EnergySetup
  statistics: Statistics
}

export interface Report extends PeriodData {
  /**
   * Money per kWh of the grid meters, as it was charged.
   */
  average?: number
  grid: MeterUse[]
  /**
   * What the devices leave of the grid.
   */
  rest?: Use
  total: Use
  until?: number
  /**
   * The devices, otherwise the grid meters.
   */
  users: MeterUse[]
}

export interface ChartSlot {
  before?: number
  now?: number
}
