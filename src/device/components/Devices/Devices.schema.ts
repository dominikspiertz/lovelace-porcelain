import { z } from 'zod/mini'
import { batteryLevel, hiddenDevices } from '../../../shared/utils/schemas'

export const devicesSchema = z.object({
  battery_level: batteryLevel,
  hidden_devices: hiddenDevices,
})
