import type { z } from 'zod/mini'
import type { tileSchema } from './Tile.schema'

export type TileConfig = z.output<typeof tileSchema>
