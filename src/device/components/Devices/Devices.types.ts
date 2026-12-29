import type { z } from 'zod/mini'
import type { devicesSchema } from './Devices.schema'

export type DevicesConfig = z.output<typeof devicesSchema>
