import { z } from 'zod/mini'
import { hasMeter, meterOptions } from '../../utils/meters'

export const powerSchema = z
  .object({ ...meterOptions, hours_to_show: z._default(z.number().check(z.positive()), 6) })
  .check(hasMeter)
