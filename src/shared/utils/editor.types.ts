import type { Name } from './schemas.types'

/**
 * Home Assistant draws the visual editor from such fields.
 */
export interface Field {
  context?: Record<string, string>
  name: string
  required?: boolean
  /**
   * Missing for a field that only says something: Home Assistant would take it for an input.
   */
  selector?: Record<string, unknown>
  /**
   * The text of a field that only says something.
   */
  title?: string
  type?: 'constant'
}

export interface ConfigForm {
  assertConfig: (config: { name?: Name }) => void
  computeLabel: (field: Field) => string | undefined
  schema: Field[]
}
