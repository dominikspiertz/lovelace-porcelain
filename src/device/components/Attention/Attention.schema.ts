import { z } from 'zod/mini'
import { batteryLevel, hiddenDevices, humidityLimits } from '../../../shared/utils/schemas'

export const attentionSchema = z.object({
  battery_level: batteryLevel,
  hidden_devices: hiddenDevices,
  humidity_limits: humidityLimits,
})
