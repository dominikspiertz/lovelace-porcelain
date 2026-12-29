import type { z } from 'zod/mini'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import type { Slots } from '../../../shared/utils/slots.types'
import type { UsageHistory } from '../../utils/usage.types'
import type { energyHistorySchema } from './EnergyHistory.schema'

export type EnergyHistoryConfig = z.output<typeof energyHistorySchema>

/**
 * The time a person chooses. The value is also the key of its text.
 */
export const EnergyRange = {
  Day: 'day',
  Month: 'month',
  Year: 'year',
} as const

export type EnergyRange = (typeof EnergyRange)[keyof typeof EnergyRange]

export interface EnergyRangeOptions extends Pick<Slots, 'count' | 'unit'> {
  average: TextKey
}

export interface EnergyHistoryData extends UsageHistory {
  range: EnergyRange
  slots: Slots
}
