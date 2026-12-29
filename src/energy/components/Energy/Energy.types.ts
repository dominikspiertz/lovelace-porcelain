import type { z } from 'zod/mini'
import type { energySchema } from './Energy.schema'

export type EnergyConfig = z.output<typeof energySchema>
