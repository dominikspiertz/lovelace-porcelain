import { z } from 'zod/mini'
import {
  areaIds,
  batteryLevel,
  entityId,
  hiddenDevices,
  humidityLimits,
} from '../../shared/utils/schemas'

export const homeSchema = z.object({
  battery_level: z.optional(batteryLevel),
  energy_entity: z.optional(entityId('sensor')),
  favorites: z.optional(z.array(entityId())),
  hidden_areas: areaIds,
  hidden_devices: z.optional(hiddenDevices),
  humidity_limits: z.optional(humidityLimits),
  lamp: z.optional(entityId('light')),
  power_entity: z.optional(entityId('sensor')),
})
