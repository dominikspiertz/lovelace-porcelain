import type { Name } from './schemas.types'

/**
 * Home Assistant draws the visual editor from such fields.
 */
export interface Field {
  context?: Record<string, string>
  name: string
  required?: boolean
  selector: Record<string, unknown>
}

export interface ConfigForm {
  assertConfig: (config: { name?: Name }) => void
  computeLabel: (field: Field) => string | undefined
  schema: Field[]
}
