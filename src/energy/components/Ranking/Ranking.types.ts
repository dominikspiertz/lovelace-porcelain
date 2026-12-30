import type { z } from 'zod/mini'
import type { Use } from '../../utils/report.types'
import type { rankingSchema } from './Ranking.schema'

export const RankingGroup = {
  Device: 'device',
  Room: 'room',
} as const

export type RankingGroup = (typeof RankingGroup)[keyof typeof RankingGroup]

export type RankingConfig = z.output<typeof rankingSchema>

export interface RankingRow extends Use {
  /**
   * The meter whose details a tap opens.
   */
  entityId?: string
  isRest?: boolean
  name: string
  note?: string
  now: number
}
