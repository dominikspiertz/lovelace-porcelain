import { z } from 'zod/mini'
import { entityId } from '../../../shared/utils/schemas'

export const consumersSchema = z.object({
  entities: z.optional(z.array(entityId('sensor'))),
  max: z._default(z.int().check(z.positive()), 8),
})
