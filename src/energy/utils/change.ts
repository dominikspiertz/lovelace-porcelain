import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { t } from '../../shared/i18n/i18n'
import { emptyValue } from '../../shared/utils/format'
import type { Hass } from '../../shared/utils/hass.types'
import { formatPercent } from '../../shared/utils/numbers'
import { PeriodUnit } from '../../shared/utils/period.types'
import type { Change } from './change.types'

/**
 * The smallest difference in kWh that means something.
 */
const floors: Record<PeriodUnit, number> = {
  [PeriodUnit.Day]: 0.1,
  [PeriodUnit.Month]: 2,
  [PeriodUnit.Week]: 0.5,
  [PeriodUnit.Year]: 20,
}

const smallPercent = 10
const largePercent = 50
/**
 * Red needs this many times the smallest amount.
 */
const largeFactor = 5

export const judgeChange = (now: number, before: number | undefined, unit: PeriodUnit): Change => {
  const floor = floors[unit]

  if (before === undefined) {
    return { kind: 'unknown' }
  }

  if (before < floor) {
    return { kind: now < floor ? 'quiet' : 'new' }
  }

  const difference = now - before
  const percent = (difference / before) * 100

  if (Math.abs(difference) < floor || Math.abs(percent) < smallPercent) {
    return { kind: 'delta', percent }
  }

  if (difference < 0) {
    return { kind: 'delta', level: 'good', percent }
  }

  const isLarge = percent >= largePercent && difference >= largeFactor * floor

  return { kind: 'delta', level: isLarge ? 'danger' : 'warning', percent }
}

const findArrow = (percent: number): string => {
  if (Math.round(percent) === 0) {
    return '±'
  }

  return percent > 0 ? '↑' : '↓'
}

export const renderChange = (
  hass: Hass,
  change: Change,
  className?: string
): TemplateResult | typeof nothing => {
  if (change.kind === 'quiet') {
    return nothing
  }

  if (change.kind !== 'delta') {
    return html`<span class=${className ?? ''}
      >${change.kind === 'new' ? t('notUsedBefore') : emptyValue}</span
    >`
  }

  const { level, percent } = change

  return html`<span class=${className ?? ''} data-level=${level ?? 'normal'}
    >${findArrow(percent)}\u00a0${formatPercent(hass, Math.abs(Math.round(percent)))}</span
  >`
}
