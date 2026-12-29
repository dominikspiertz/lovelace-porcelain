import { z } from 'zod/mini'
import { name } from '../../../shared/utils/schemas'

export const headingSchema = z.object({ name })
