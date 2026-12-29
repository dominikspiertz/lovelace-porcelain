import { z } from 'zod/mini'
import { entityId, name } from '../../../shared/utils/schemas'

export const energySchema = z.object({ entity: entityId('sensor'), name: z.optional(name) })
