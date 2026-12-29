import type { Level } from '../../../shared/utils/level.types'

export interface Entry {
  /**
   * The word for a battery where the text is about one: a percentage does not say so itself.
   */
  battery?: string
  /**
   * Its details open on a click.
   */
  entityId?: string
  level?: Level
  name: string
  note?: string
  text?: string
}
