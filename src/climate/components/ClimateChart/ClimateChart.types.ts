import type { Slots } from '../../../shared/utils/slots.types'
import type { StatisticRow, Statistics } from '../../../shared/utils/statistics.types'
import type { SlotReadings } from '../../utils/readings.types'

export interface ClimateKindOptions {
  digits: number
  minSpan: number
}

export interface ClimateReadings {
  slots: Slots
  statistics: Statistics
}

export interface RoomTrace {
  entityId: string
  limit?: number
  name: string
  readings: SlotReadings
  rows: StatisticRow[]
}
