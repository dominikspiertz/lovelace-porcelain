import { z } from 'zod/mini'
import { entityId, name } from '../../../shared/utils/schemas'
import { weatherViews } from '../../../shared/utils/weather.types'

export const weatherSchema = z.object({
  entity: entityId('weather'),
  name: z.optional(name),
  view: z.optional(z.enum(weatherViews)),
})
