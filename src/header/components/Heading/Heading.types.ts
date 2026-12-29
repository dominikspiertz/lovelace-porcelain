import type { z } from 'zod/mini'
import type { headingSchema } from './Heading.schema'

export type HeadingConfig = z.output<typeof headingSchema>
