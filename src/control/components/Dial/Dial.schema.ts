import { z } from 'zod/mini'
import { entityId, name } from '../../../shared/utils/schemas'

export const dialSchema = z.object({
  entity: entityId('light'),
  name: z.optional(name),
  stats: z._default(z.array(z.object({ entity: entityId(), name: z.optional(name) })), []),
})
