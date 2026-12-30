import { z } from 'zod/mini'
import { entityId } from '../../../shared/utils/schemas'

export const weatherBadgeSchema = z.object({ entity: entityId('weather') })
