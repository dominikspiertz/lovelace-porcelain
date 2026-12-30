import { z } from 'zod/mini'
import { RankingGroup } from './Ranking.types'

export const rankingSchema = z.object({
  by: z._default(z.enum(RankingGroup), RankingGroup.Device),
})
