import { Task, TaskStatus } from '@lit/task'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import type { SegmentEvent } from '../../../shared/components/Segments/Segments.types'
import { renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import { SharedPeriod } from '../../../shared/controllers/period'
import { Refresh } from '../../../shared/controllers/refresh'
import { clockTo, t } from '../../../shared/i18n/i18n'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import { formatDate } from '../../../shared/utils/dates'
import { recallPreferences } from '../../../shared/utils/energy-preferences'
import { isReachable } from '../../../shared/utils/entities'
import { emptyValue } from '../../../shared/utils/format'
import { formatMoney } from '../../../shared/utils/numbers'
import { describePeriod, findInterval } from '../../../shared/utils/period'
import type { PeriodChoice } from '../../../shared/utils/period.types'
import { PeriodUnit } from '../../../shared/utils/period.types'
import { energyUnit } from '../../../shared/utils/statistics'
import { renderAwaitedComparison, renderComparison } from '../../utils/change'
import { styles as changeStyles } from '../../utils/change.css'
import { formatUse } from '../../utils/format'
import { findReport, loadReport } from '../../utils/load'
import { toChartSlots } from '../../utils/report'
import type { Report } from '../../utils/report.types'
import { toSetup } from '../../utils/setup'
import type { EnergySetup } from '../../utils/setup.types'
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

const findVersus = ({ offset, unit }: PeriodChoice): TextKey =>
  texts[unit][offset === 0 ? 'running' : 'whole']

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
  static override styles = [...Card.styles, styles, changeStyles]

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
  /**
   * The meters and their prices are known before the figures, and the same in every period.
   */
  readonly #settings = new Task(this, {
    args: () => [],
    task: async (): Promise<EnergySetup> => toSetup(await recallPreferences(this.hass)),
  })
  protected readonly refresh = new Refresh(this, () => this.#report.run())

  static getStubConfig(): object {
    return {}
  }

  protected override get entityIds(): string[] {
    return this.#report.value?.setup.grid.map(({ id }) => id) ?? []
  }

  get #setup(): EnergySetup | undefined {
    return this.#report.value?.setup ?? this.#settings.value
  }

  #choose(choice: PeriodChoice): void {
    this.#period.choose(this.hass, choice)
  }

  /**
   * Until when the figures reach, and how many meters they add up.
   */
  #renderSource(report: Report | undefined, isLoading: boolean): TemplateResult {
    const { hass } = this
    const { offset } = this.#period.read(hass)

    if (this.#report.status === TaskStatus.ERROR) {
      return html`<small>${hass.localize('ui.components.history_charts.error')}</small>`
    }

    const until = report?.choice.offset === 0 ? report.until : undefined
    const grid = (report?.setup ?? this.#setup)?.grid ?? []
    const reachable = grid.filter(({ id }) => !hass.states[id] || isReachable(hass.states[id]))
    const count =
      reachable.length < grid.length
        ? t('meterCountOf', { count: grid.length, reachable: reachable.length })
        : t('meterCount', { count: grid.length })

    return html`
      <small
        >${
          until === undefined
            ? isLoading && offset === 0
              ? renderSkeleton(10)
              : ''
            : t('until', {
                time: clockTo(formatDate(hass, until, { hour: 'numeric', minute: '2-digit' })),
              })
        }</small
      >
      ${grid.length > 1 ? html`<small class=${css.usageCount}>${count}</small>` : nothing}
    `
  }

  #renderComparison({ choice, total }: Report): TemplateResult | string {
    return renderComparison(this.hass, {
      before: total.before,
      now: total.now,
      unit: choice.unit,
      versus: findVersus(choice),
    })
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

  #renderStepper(choice: PeriodChoice): TemplateResult {
    const { range, title } = describePeriod(this.hass, choice)

    return html`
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
    `
  }

  /**
   * The energy with its cost, and how it compares.
   */
  #renderHead(report: Report | undefined, isLoading: boolean): TemplateResult {
    if (isLoading) {
      // Money has a place unless it is known that no meter has a price.
      const meters = this.#setup?.grid
      const hasMoney = !meters || meters.some(({ price }) => price.kind !== 'none')

      return html`
        <div class=${css.usageHead}>
          <output class=${css.usageValue}>${renderSkeleton(3)}<sup class=${css.usageUnit}>${energyUnit}</sup></output>
          ${hasMoney ? html`<span class=${css.usageCost}>${renderSkeleton(5)}</span>` : nothing}
        </div>
        <p class=${css.usageComparison}>${renderAwaitedComparison(findVersus(this.#period.read(this.hass)))}</p>
      `
    }

    const { hass } = this
    const { cost, now } = report?.total ?? {}
    const figure =
      now === undefined ? emptyValue : formatUse(hass, now).replace(energyUnit, '').trim()

    return html`
      <div class=${css.usageHead}>
        <output class=${css.usageValue}
          >${figure}<sup class=${css.usageUnit}>${now === undefined ? '' : energyUnit}</sup></output
        >
        ${
          cost === undefined
            ? nothing
            : html`<span class=${css.usageCost}>${formatMoney(hass, cost)}</span>`
        }
      </div>
      <p class=${css.usageComparison}>${report ? this.#renderComparison(report) : ''}</p>
    `
  }

  #renderPrice(
    report: Report | undefined,
    choice: PeriodChoice,
    isLoading: boolean
  ): TemplateResult | typeof nothing {
    const setup = report?.setup ?? this.#setup

    // Without a grid meter there is no price, once the setup is known.
    if (!(report || isLoading) || setup?.grid.length === 0) {
      return nothing
    }

    return html`<porcelain-price-line
      class=${css.usagePrice}
      .average=${report?.average}
      .choice=${choice}
      .hass=${this.hass}
      .isLoading=${isLoading}
      .meters=${setup?.grid ?? []}
    ></porcelain-price-line>`
  }

  #renderChart(
    report: Report | undefined,
    { offset, unit }: PeriodChoice,
    isLoading: boolean
  ): TemplateResult | typeof nothing {
    if (!(report || isLoading)) {
      return nothing
    }

    const { hass } = this

    return html`<porcelain-period-chart
      class=${css.usageChart}
      .current=${texts[unit].current}
      .hass=${hass}
      .isLoading=${isLoading}
      .previous=${texts[unit].previous}
      .slots=${report ? toChartSlots(hass, report) : []}
      .start=${report?.interval.start ?? findInterval(hass, { offset, unit }).start}
      .unit=${unit}
    ></porcelain-period-chart>`
  }

  protected override render(): TemplateResult {
    const choice = this.#period.read(this.hass)
    const { status, value } = this.#report
    // Figures of another period are not shown as if they were these.
    const report = findReport(this.hass, choice, value)
    const isLoading = !report && status !== TaskStatus.ERROR

    return html`
      <ha-card aria-busy=${isLoading ? 'true' : nothing}>
        <div class=${css.usage}>
          <div class=${css.usageFigures}>
            <porcelain-segments
              .options=${units}
              .selected=${choice.unit}
              @segment=${({ detail }: SegmentEvent<PeriodUnit>) =>
                this.#choose({ offset: 0, unit: detail })}
            ></porcelain-segments>
            ${this.#renderStepper(choice)}
            <div class=${css.usageSource}>${this.#renderSource(report, isLoading)}</div>
            ${this.#renderHead(report, isLoading)}
            ${this.#renderCostGap(report)}
            ${this.#renderPrice(report, choice, isLoading)}
          </div>
          ${this.#renderChart(report, choice, isLoading)}
        </div>
      </ha-card>
    `
  }
}
