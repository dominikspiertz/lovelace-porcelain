import type { TextKey } from '../../shared/i18n/i18n.types'
import type { PeriodUnit } from '../../shared/utils/period.types'

export type Change =
  | { kind: 'delta'; level?: 'danger' | 'good' | 'warning'; percent: number }
  | { kind: 'new' | 'quiet' | 'unknown' }

export interface Comparison {
  before: number | undefined
  now: number | undefined
  unit: PeriodUnit
  /**
   * Names the period before.
   */
  versus: TextKey
}
