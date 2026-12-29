import { z } from 'zod/mini'
import { entityId } from '../../../shared/utils/schemas'

export const energyHistorySchema = z.object({ entity: entityId('sensor') })
