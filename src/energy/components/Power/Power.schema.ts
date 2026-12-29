import { z } from 'zod/mini'
import { entityId, name } from '../../../shared/utils/schemas'

export const powerSchema = z.object({
  entity: entityId('sensor'),
  hours_to_show: z._default(z.number().check(z.positive()), 6),
  name: z.optional(name),
})
