import type { z } from 'zod/mini'
import type { weatherSchema } from './Weather.schema'

export type WeatherConfig = z.output<typeof weatherSchema>
