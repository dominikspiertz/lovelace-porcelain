import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { renderSkeletonText } from '../../shared/components/Skeleton/Skeleton'
import { t } from '../../shared/i18n/i18n'
import type { TextKey } from '../../shared/i18n/i18n.types'
import type { Hass } from '../../shared/utils/hass.types'
import { formatPercent } from '../../shared/utils/numbers'
import { PeriodUnit } from '../../shared/utils/period.types'
import css from './change.css'
import type { Change, Comparison } from './change.types'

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

  // A total below zero is a correction of the meter, not a use that could be compared with.
  if (before === undefined || before < 0) {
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
  if (change.kind !== 'delta') {
    // Without a figure to compare with there is nothing to say in a row.
    return change.kind === 'new'
      ? html`<span class=${className ?? ''}>${t('notUsedBefore')}</span>`
      : nothing
  }

  const { level, percent } = change

  return html`<span class=${className ?? ''} data-level=${level ?? 'normal'}
    >${findArrow(percent)}\u00a0${formatPercent(hass, Math.abs(Math.round(percent)))}</span
  >`
}

/**
 * The same line before the figures: what is compared is known, so it already breaks where it will.
 */
export const renderAwaitedComparison = (versus: TextKey): TemplateResult =>
  html`${renderSkeletonText('↑\u00a000%')} ${t(versus)}`

/**
 * The line under a total: the change against the period before, or why there is none.
 */
export const renderComparison = (
  hass: Hass,
  { before, now, unit, versus }: Comparison
): TemplateResult | string => {
  if (now === undefined) {
    return t('noData')
  }

  if (before === undefined || before < 0) {
    return t('noPeriodComparison')
  }

  return html`${renderChange(hass, judgeChange(now, before, unit), css.change)} ${t(versus)}`
}
