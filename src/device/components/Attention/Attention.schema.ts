import { z } from 'zod/mini'
import { batteryLevel, hiddenDevices, humidityLimits, ignored } from '../../../shared/utils/schemas'

export const attentionSchema = z.object({
  battery_level: batteryLevel,
  hidden_devices: hiddenDevices,
  humidity_limits: humidityLimits,
  ignored_devices: ignored,
  ignored_domains: ignored,
})
