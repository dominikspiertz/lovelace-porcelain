import { z } from 'zod/mini'
import { areaIds, humidityLimits } from '../../../shared/utils/schemas'

/**
 * The options of both cards about the climate of the rooms.
 */
export const climateSchema = z.object({ areas: areaIds, humidity_limits: humidityLimits })
