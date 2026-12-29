import type { z } from 'zod/mini'
import type { entityName, humidityLimits, name } from './schemas'

export type EntityName = z.output<typeof entityName>

export type HumidityLimits = z.output<typeof humidityLimits>

export type Name = z.output<typeof name>
