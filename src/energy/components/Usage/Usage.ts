import { Task, TaskStatus } from '@lit/task'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import type { SegmentEvent } from '../../../shared/components/Segments/Segments.types'
import { SharedPeriod } from '../../../shared/controllers/period'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import { formatDate } from '../../../shared/utils/dates'
import { isReachable } from '../../../shared/utils/entities'
import { emptyValue } from '../../../shared/utils/format'
import { formatMoney } from '../../../shared/utils/numbers'
import { describePeriod } from '../../../shared/utils/period'
import type { PeriodChoice } from '../../../shared/utils/period.types'
import { PeriodUnit } from '../../../shared/utils/period.types'
import { energyUnit } from '../../../shared/utils/statistics'
import { judgeChange, renderChange } from '../../utils/change'
import { formatUse } from '../../utils/format'
import { loadReport } from '../../utils/load'
import { toChartSlots } from '../../utils/report'
import type { Report } from '../../utils/report.types'
import css, { styles } from './Usage.css'
import { usageSchema } from './Usage.schema'
import '../../../shared/components/Segments/Segments'
import '../PeriodChart/PeriodChart'
import '../PriceLine/PriceLine'

const units = [PeriodUnit.Day, PeriodUnit.Week, PeriodUnit.Month, PeriodUnit.Year]

/**
 * What a running and an earlier period are compared with, and the names of the two in the chart.
 */
const texts: Record<
  PeriodUnit,
  { current: TextKey; previous: TextKey; running: TextKey; whole: TextKey }
> = {
  [PeriodUnit.Day]: {
    current: 'today',
    previous: 'yesterday',
    running: 'vsYesterday',
    whole: 'vsDayBefore',
  },
  [PeriodUnit.Month]: {
    current: 'thisMonth',
    previous: 'lastMonth',
    running: 'vsLastMonth',
    whole: 'vsMonthBefore',
  },
  [PeriodUnit.Week]: {
    current: 'thisWeek',
    previous: 'lastWeek',
    running: 'vsLastWeek',
    whole: 'vsWeekBefore',
  },
  [PeriodUnit.Year]: {
    current: 'thisYear',
    previous: 'lastYear',
    running: 'vsLastYear',
    whole: 'vsYearBefore',
  },
}

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-usage': Usage
  }
}

/**
 * The energy of a day, week, month or year with its cost, against the period before.
 */
@customElement('porcelain-usage')
export class Usage extends Card {
  static override styles = [...Card.styles, styles]

  protected readonly schema = usageSchema
  protected override readonly cardSize = 8
  protected override readonly gridOptions: GridOptions = {
    columns: 'full',
    min_columns: 9,
    rows: 'auto',
  }

  readonly #period = new SharedPeriod(this)
  readonly #report = new Task(this, {
    args: (): [PeriodUnit, number] => {
      const { offset, unit } = this.#period.read(this.hass)

      return [unit, offset]
    },
    task: async ([unit, offset]) => await loadReport(this.hass, { offset, unit }),
  })
  protected readonly refresh = new Refresh(this, () => this.#report.run())

  static getStubConfig(): object {
    return {}
  }

  protected override get entityIds(): string[] {
    return this.#report.value?.setup.grid.map(({ id }) => id) ?? []
  }

  #choose(choice: PeriodChoice): void {
    this.#period.choose(this.hass, choice)
  }

  /**
   * Until when the figures reach, and how many meters they add up.
   */
  #renderSource(report: Report | undefined): TemplateResult {
    const { hass } = this

    if (this.#report.status === TaskStatus.ERROR) {
      return html`<small>${hass.localize('ui.components.history_charts.error')}</small>`
    }

    const until = report?.choice.offset === 0 ? report.until : undefined
    const grid = report?.setup.grid ?? []
    const reachable = grid.filter(({ id }) => !hass.states[id] || isReachable(hass.states[id]))
    const count =
      reachable.length < grid.length
        ? t('meterCountOf', { count: grid.length, reachable: reachable.length })
        : t('meterCount', { count: grid.length })

    return html`
      <small
        >${
          until === undefined
            ? ''
            : t('until', {
                time: formatDate(hass, until, { hour: 'numeric', minute: '2-digit' }),
              })
        }</small
      >
      ${grid.length > 1 ? html`<small class=${css.usageCount}>${count}</small>` : nothing}
    `
  }

  #renderComparison(report: Report): TemplateResult | string {
    const { now, before } = report.total
    const { offset, unit } = report.choice

    if (now === undefined) {
      return t('noData')
    }

    if (before === undefined) {
      return t('noPeriodComparison')
    }

    const change = judgeChange(now, before, unit)

    return html`${renderChange(this.hass, change, css.usageChange)}
    ${t(texts[unit][offset === 0 ? 'running' : 'whole'])}`
  }

  /**
   * Says why there is no money, where a part of it would look like all of it.
   */
  #renderCostGap(report: Report | undefined): TemplateResult | typeof nothing {
    const gap = report?.costGap

    if (!gap) {
      return nothing
    }

    const text =
      gap.since === undefined
        ? t('costPartial')
        : t('costSince', {
            date: formatDate(this.hass, gap.since, { day: 'numeric', month: 'short' }),
          })

    return html`<p class=${css.usageGap}>${text}</p>`
  }

  protected override render(): TemplateResult {
    const { hass } = this
    const choice = this.#period.read(hass)
    const { range, title } = describePeriod(hass, choice)
    const { value } = this.#report
    // Figures of another period are not shown as if they were these.
    const report =
      value?.choice.unit === choice.unit && value.choice.offset === choice.offset
        ? value
        : undefined
    const { cost, now } = report?.total ?? {}
    const figure =
      now === undefined ? emptyValue : formatUse(hass, now).replace(energyUnit, '').trim()

    return html`
      <ha-card>
        <div class=${css.usage}>
          <div class=${css.usageFigures}>
            <porcelain-segments
              .options=${units}
              .selected=${choice.unit}
              @segment=${({ detail }: SegmentEvent<PeriodUnit>) =>
                this.#choose({ offset: 0, unit: detail })}
            ></porcelain-segments>
            <div class=${css.usageStepper}>
              <button
                type="button"
                class=${css.usageStep}
                aria-label=${t('previousPeriod')}
                @click=${() => this.#choose({ ...choice, offset: choice.offset - 1 })}
              >
                <ha-icon icon="mdi:chevron-left"></ha-icon>
              </button>
              <div>
                <strong>${title}</strong>
                <small>${range}</small>
              </div>
              <button
                type="button"
                class=${css.usageStep}
                aria-label=${t('nextPeriod')}
                ?disabled=${choice.offset === 0}
                @click=${() => this.#choose({ ...choice, offset: choice.offset + 1 })}
              >
                <ha-icon icon="mdi:chevron-right"></ha-icon>
              </button>
            </div>
            <div class=${css.usageSource}>${this.#renderSource(report)}</div>
            <div class=${css.usageHead}>
              <output class=${css.usageValue}
                >${figure}<sup class=${css.usageUnit}
                  >${now === undefined ? '' : energyUnit}</sup
                ></output
              >
              ${
                cost === undefined
                  ? nothing
                  : html`<span class=${css.usageCost}>${formatMoney(hass, cost)}</span>`
              }
            </div>
            <p class=${css.usageComparison}>${report ? this.#renderComparison(report) : ''}</p>
            ${this.#renderCostGap(report)}
            ${
              report
                ? html`<porcelain-price-line
                    class=${css.usagePrice}
                    .average=${report.average}
                    .choice=${choice}
                    .hass=${hass}
                    .meters=${report.setup.grid}
                  ></porcelain-price-line>`
                : nothing
            }
          </div>
          ${
            report
              ? html`<porcelain-period-chart
                  class=${css.usageChart}
                  .current=${texts[choice.unit].current}
                  .hass=${hass}
                  .previous=${texts[choice.unit].previous}
                  .slots=${toChartSlots(hass, report)}
                  .start=${report.interval.start}
                  .unit=${choice.unit}
                ></porcelain-period-chart>`
              : nothing
          }
        </div>
      </ha-card>
    `
  }
}
