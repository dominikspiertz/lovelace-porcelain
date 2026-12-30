import type { PropertyValues } from 'lit'
import type { Hass } from '../../utils/hass.types'

export interface GridOptions {
  columns: number | 'full'
  min_columns?: number
  rows: 'auto' | number
}

/**
 * What changed since the last drawing, with the value it had then.
 */
export type CardChanges<T> = PropertyValues<{ config: T; hass: Hass }>
