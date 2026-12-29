import { z } from 'zod/mini'
import { entityId, humidityLimit, name } from '../../../shared/utils/schemas'

export const tileSchema = z.object({
  entity: entityId(),
  humidity_limit: z.optional(humidityLimit),
  icon: z.optional(z.string()),
  name: z.optional(name),
})
