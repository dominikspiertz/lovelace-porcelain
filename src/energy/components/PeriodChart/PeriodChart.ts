import { clsx } from 'clsx'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import type { ScrubEvent } from '../../../shared/components/Scrub/Scrub.types'
import { findPlaceholderShare } from '../../../shared/components/Skeleton/Skeleton'
import { joinTexts, labelText, t } from '../../../shared/i18n/i18n'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import base, { styles as baseStyles } from '../../../shared/theme/base.css'
import { formatDate } from '../../../shared/utils/dates'
import type { Hass } from '../../../shared/utils/hass.types'
import { PeriodUnit } from '../../../shared/utils/period.types'
import { formatUse } from '../../utils/format'
import { countSlots, findSlotTime } from '../../utils/report'
import type { ChartSlot } from '../../utils/report.types'
import css, { styles } from './PeriodChart.css'
import '../../../shared/components/Scrub/Scrub'

/**
 * Slots that are named, and how a slot is named below and when somebody reads it.
 */
const axes: Record<
  PeriodUnit,
  { every: number; read: Intl.DateTimeFormatOptions; tick: Intl.DateTimeFormatOptions }
> = {
  [PeriodUnit.Day]: {
    every: 6,
    read: { hour: '2-digit', minute: '2-digit' },
    tick: { hour: '2-digit' },
  },
  [PeriodUnit.Month]: {
    every: 7,
    read: { day: 'numeric', month: 'short' },
    tick: { day: 'numeric' },
  },
  [PeriodUnit.Week]: { every: 1, read: { weekday: 'long' }, tick: { weekday: 'short' } },
  [PeriodUnit.Year]: { every: 1, read: { month: 'long' }, tick: { month: 'narrow' } },
}

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-period-chart': PeriodChart
  }
}

/**
 * The chosen period against the one before: pairs of bars for a week or a year. A day and a month
 * have too many slots for pairs, there a tick marks the period before.
 */
@customElement('porcelain-period-chart')
export class PeriodChart extends LitElement {
  static override styles = [baseStyles, styles]

  @property({ attribute: false }) hass!: Hass
  @property({ attribute: false }) slots: ChartSlot[] = []
  @property({ attribute: false }) start = new Date()
  @property() unit: PeriodUnit = PeriodUnit.Week
  @property() current: TextKey = 'thisWeek'
  @property() previous: TextKey = 'lastWeek'
  /** Draws the names of the slots already, and grey bars in place of the figures. */
  @property({ type: Boolean }) isLoading = false
  @state() private index?: number

  #describe(slot: number): string {
    const { hass, unit } = this
    const { before, now } = this.slots[slot] ?? {}
    const time = findSlotTime(unit, this.start, slot)

    return labelText(
      formatDate(hass, time, axes[unit].read),
      joinTexts(
        `${t(this.current)} ${formatUse(hass, now)}`,
        `${t(this.previous)} ${formatUse(hass, before)}`
      )
    )
  }

  #renderPlaceholders(slot: number): TemplateResult[] {
    const isDense = this.unit === PeriodUnit.Day || this.unit === PeriodUnit.Month

    return (isDense ? [slot] : [slot + 1, slot]).map(
      seed => html`
        <span
          class=${clsx(base.skeleton, css.periodChartPlaceholder)}
          style=${styleMap({ blockSize: `${findPlaceholderShare(seed)}%` })}
        ></span>
      `
    )
  }

  #renderSlot({ before, now }: ChartSlot, slot: number, peak: number): TemplateResult {
    const { hass, unit } = this
    const { every, tick } = axes[unit]
    const toShare = (value = 0): number => (peak > 0 ? Math.max(0, value) / peak : 0)
    const label =
      slot % every === 0 ? formatDate(hass, findSlotTime(unit, this.start, slot), tick) : ''

    return html`
      <li class=${css.periodChartSlot}>
        <span class=${css.periodChartPlot}>
          ${this.isLoading ? this.#renderPlaceholders(slot) : nothing}
          <span
            ?hidden=${this.isLoading}
            class=${clsx(css.periodChartBefore, before === undefined && css.periodChartMissing)}
            style=${styleMap({ '--pc-share': `${toShare(before)}` })}
          ></span>
          <span
            ?hidden=${this.isLoading}
            class=${clsx(css.periodChartNow, now === undefined && css.periodChartMissing)}
            style=${styleMap({ '--pc-share': `${toShare(now)}` })}
          ></span>
        </span>
        <small class=${css.periodChartLabel}>${label}</small>
      </li>
    `
  }

  protected override render(): TemplateResult {
    const { isLoading, unit } = this
    const index = isLoading ? undefined : this.index
    const slots: ChartSlot[] = isLoading
      ? Array.from({ length: countSlots(unit, this.start) }, () => ({}))
      : this.slots
    const peak = Math.max(0, ...slots.flatMap(({ before = 0, now = 0 }) => [before, now]))
    const isDense = unit === PeriodUnit.Day || unit === PeriodUnit.Month

    return html`
      <div class=${clsx(css.periodChart, isDense && css.periodChartDense)}>
        <div class=${css.periodChartBody}>
          <ul class=${css.periodChartSlots} aria-hidden="true">
            ${slots.map((slot, position) => this.#renderSlot(slot, position, peak))}
          </ul>
          ${
            isLoading
              ? nothing
              : html`<porcelain-scrub
            class=${css.periodChartScrub}
            .count=${slots.length}
            .index=${index}
            .label=${t('used')}
            .text=${this.#describe(index ?? slots.length - 1)}
            @scrub=${({ detail }: ScrubEvent) => {
              this.index = detail.index
            }}
          ></porcelain-scrub>`
          }
        </div>
        ${
          index === undefined
            ? html`
              <div class=${css.periodChartLegend}>
                <small class=${css.periodChartKey}>
                  <span class=${css.periodChartSampleBefore}></span>${t(this.previous)}
                </small>
                <small class=${css.periodChartKey}>
                  <span class=${css.periodChartSampleNow}></span>${t(this.current)}
                </small>
              </div>
            `
            : html`<div class=${css.periodChartLegend}><small>${this.#describe(index)}</small></div>`
        }
      </div>
    `
  }
}
