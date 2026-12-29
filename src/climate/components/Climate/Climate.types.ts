import type { z } from 'zod/mini'
import type { Slots } from '../../../shared/utils/slots.types'
import type { ClimateReadings } from '../ClimateChart/ClimateChart.types'
import type { climateSchema } from './Climate.schema'

export type ClimateConfig = z.output<typeof climateSchema>

/**
 * The time a person chooses. The value is also the key of its text.
 */
export const ClimateRange = {
  Day: 'day',
  Month: 'month',
  Week: 'week',
} as const

export type ClimateRange = (typeof ClimateRange)[keyof typeof ClimateRange]

export type ClimateRanges = Record<ClimateRange, Pick<Slots, 'count' | 'unit'>>

export interface ClimateHistory extends ClimateReadings {
  range: ClimateRange
}
