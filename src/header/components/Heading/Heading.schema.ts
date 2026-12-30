import { z } from 'zod/mini'
import { name } from '../../../shared/utils/schemas'

export const headingSchema = z.object({
  name,
  /**
   * Names the chosen period of the energy cards beside the heading.
   */
  period: z.optional(z.boolean()),
  /**
   * Without the space above, like Home Assistant's own heading card.
   */
  plain: z.optional(z.boolean()),
})
