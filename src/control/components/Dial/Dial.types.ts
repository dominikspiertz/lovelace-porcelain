import type { z } from 'zod/mini'
import type { dialSchema } from './Dial.schema'

export type DialConfig = z.output<typeof dialSchema>
