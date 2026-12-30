import { z } from 'zod/mini'
import { hasMeter, meterOptions } from '../../utils/meters'

export const energySchema = z.object(meterOptions).check(hasMeter)
