import type { z } from 'zod/mini'
import type { attentionSchema } from './Attention.schema'

export type AttentionConfig = z.output<typeof attentionSchema>
