import type { z } from 'zod/mini'
import type { Statistics } from '../../../shared/utils/statistics.types'
import type { Consumer } from '../../utils/consumers.types'
import type { consumersSchema } from './Consumers.schema'

export type ConsumersConfig = z.output<typeof consumersSchema>

export interface ConsumersData {
  consumers: Consumer[]
  statistics: Statistics
}

export interface ConsumerUse extends Consumer {
  use: number
}
