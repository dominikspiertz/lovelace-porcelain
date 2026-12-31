import type { TemplateResult } from 'lit'

export interface PriceRow {
  /**
   * What a tap does. Without it the row is only read.
   */
  action?: () => void
  /**
   * Set on a row that opens something below itself.
   */
  isOpen?: boolean
  label: string | TemplateResult
  note?: string | TemplateResult
  /**
   * The figure that the note names, in a second line below the value.
   */
  subvalue?: string
  value: string | TemplateResult
}
