import { Task, TaskStatus } from '@lit/task'
import { clsx } from 'clsx'
import { isSameDay, subDays } from 'date-fns'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { findPlaceholderShare, renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import type { Stat } from '../../../shared/components/Stats/Stats.types'
import { Refresh } from '../../../shared/controllers/refresh'
import { clockTo, joinTexts, labelText, t } from '../../../shared/i18n/i18n'
import base from '../../../shared/theme/base.css'
import { formatDate, toZonedDate } from '../../../shared/utils/dates'
import {
  createConfigForm,
  createMetersField,
  createSensorField,
  nameField,
} from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample } from '../../../shared/utils/entities'
import { formatName, formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { PeriodUnit } from '../../../shared/utils/period.types'
import { energyUnit, fetchEnergy } from '../../../shared/utils/statistics'
import { renderAwaitedComparison, renderComparison } from '../../utils/change'
import { styles as changeStyles } from '../../utils/change.css'
import { listMeters, openMeters } from '../../utils/meters'
import { sumRows } from '../../utils/sum'
import { comparedDays, formatEnergy } from '../../utils/usage'
import { toWeekUsage } from '../../utils/week'
import type { WeekDay, WeekUsage } from '../../utils/week.types'
import css, { styles } from './Energy.css'
import { energySchema } from './Energy.schema'
import type { EnergyConfig } from './Energy.types'
import '../../../shared/components/Stats/Stats'
import '../Figure/Figure'

const renderBar = (use: number | undefined, peak: number, className?: string): TemplateResult => {
  // A day without use is known too.
  const isKnown = use !== undefined && peak > 0
  const share = isKnown ? (Math.max(0, use) / peak) * 100 : 0

  return html`
    <span
      class=${clsx(css.energyBar, isKnown && css.energyBarKnown, className)}
      style=${styleMap({ blockSize: `${share}%` })}
    ></span>
  `
}

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-energy': Energy
  }
}

@customElement('porcelain-energy')
export class Energy extends Card<EnergyConfig> {
  static override styles = [...Card.styles, styles, changeStyles]

  protected readonly schema = energySchema
  protected override readonly gridOptions: GridOptions = {
    columns: 12,
    min_columns: 9,
    rows: 'auto',
  }

  readonly #usage = new Task(this, {
    args: (): [string] => [listMeters(this.config).join()],
    task: async () => {
      const ids = listMeters(this.config)
      const start = subDays(Date.now(), comparedDays)
      const statistics = await fetchEnergy(this.hass, { ids, start })

      return toWeekUsage(this.hass, sumRows(ids.map(id => statistics[id] ?? [])))
    },
  })
  protected readonly refresh = new Refresh(this, () => this.#usage.run())

  static getConfigForm(): ConfigForm {
    return createConfigForm(
      createSensorField('entity', 'energy', false),
      createMetersField('energy'),
      nameField
    )
  }

  static getStubConfig(hass: Hass): EnergyConfig {
    return { entity: findExample(hass, 'sensor', 'energy') }
  }

  protected override get entityIds(): string[] {
    return listMeters(this.config)
  }

  #findFirst(): HassEntityState | undefined {
    const [first = ''] = listMeters(this.config)

    return this.hass.states[first]
  }

  /**
   * Says how old the figures are, with the day as soon as it is not today.
   */
  #describeTime(): string {
    const { hass } = this
    const entity = this.#findFirst()
    const until = this.#usage.value?.until

    if (!entity) {
      return formatState(hass, entity)
    }

    if (this.#usage.status === TaskStatus.ERROR) {
      return hass.localize('ui.components.history_charts.error')
    }

    if (!until) {
      return ''
    }

    const isToday = isSameDay(toZonedDate(hass, until - 1), toZonedDate(hass, Date.now()))

    const time = formatDate(hass, until, {
      ...(!isToday && { day: 'numeric', month: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
    })

    const count = listMeters(this.config).length
    const description = t('until', { time: isToday ? clockTo(time) : t('dateTo', { time }) })

    return count > 1 ? `${t('meterCount', { count })} · ${description}` : description
  }

  #compareWeeks({ lastWeekByThen, thisWeekTotal }: WeekUsage): TemplateResult | string {
    return renderComparison(this.hass, {
      before: lastWeekByThen,
      now: thisWeekTotal,
      unit: PeriodUnit.Week,
      versus: 'vsLastWeek',
    })
  }

  #isLoading(): boolean {
    return !this.#usage.value && this.#usage.status !== TaskStatus.ERROR
  }

  #renderDay({ date, lastWeek, thisWeek }: WeekDay, peak: number): TemplateResult {
    const { hass } = this
    const isToday = isSameDay(date, toZonedDate(hass, Date.now()))
    const text = labelText(
      formatDate(hass, date, { weekday: 'long' }),
      joinTexts(
        `${t('thisWeek')} ${formatEnergy(hass, thisWeek)}`,
        `${t('lastWeek')} ${formatEnergy(hass, lastWeek)}`
      )
    )

    return html`
      <li class=${css.energyDay}>
        <span class=${css.energyPair} aria-hidden="true">
          ${
            this.#isLoading()
              ? [date.getDay() + 1, date.getDay()].map(
                  seed => html`
                    <span
                      class=${clsx(base.skeleton, css.energyPlaceholder)}
                      style=${styleMap({ blockSize: `${findPlaceholderShare(seed)}%` })}
                    ></span>
                  `
                )
              : [renderBar(lastWeek, peak), renderBar(thisWeek, peak, css.energyBarCurrent)]
          }
        </span>
        <small class=${clsx(isToday && css.energyToday)} aria-hidden="true">
          ${formatDate(hass, date, { weekday: 'short' })}
        </small>
        <span class=${base.visuallyHidden}>${this.#isLoading() ? '' : text}</span>
      </li>
    `
  }

  protected override render(): TemplateResult {
    const { config, hass } = this
    const entity = this.#findFirst()
    const title = formatName(hass, entity, config.name ?? t('thisWeek'))
    const { value } = this.#usage
    const usage = value ?? toWeekUsage(hass, [])
    const { days, lastWeekTotal, thisWeekTotal, today, yesterday } = usage
    // A week without use has a figure.
    const hasTotal = thisWeekTotal !== undefined
    const peak = Math.max(0, ...days.flatMap(day => [day.lastWeek ?? 0, day.thisWeek ?? 0]))

    const isLoading = this.#isLoading()
    const formatStat = (use: number | undefined): TemplateResult | string =>
      isLoading ? renderSkeleton(7) : formatEnergy(hass, use)
    const stats: Stat[] = [
      { label: t('today'), value: formatStat(today) },
      { label: t('yesterday'), value: formatStat(yesterday) },
      { label: t('lastWeek'), value: formatStat(lastWeekTotal) },
    ]

    return html`
      <ha-card aria-busy=${isLoading ? 'true' : nothing}>
        <porcelain-figure
          .label=${title}
          .note=${this.#describeTime() || (isLoading ? renderSkeleton(10) : '')}
          .unit=${hasTotal ? energyUnit : ''}
          .value=${
            hasTotal
              ? formatEnergy(hass, thisWeekTotal).replace(energyUnit, '').trim()
              : isLoading
                ? renderSkeleton(4)
                : ''
          }
        ></porcelain-figure>
        <div class=${css.energyComparison}>${value ? this.#compareWeeks(value) : isLoading ? renderAwaitedComparison('vsLastWeek') : ''}</div>
        <ul class=${css.energyDays}>
          ${days.map(day => this.#renderDay(day, peak))}
        </ul>
        <div class=${css.energyLegend} aria-hidden="true">
          <small class=${css.energyKey}>
            <span class=${clsx(css.energyBar, css.energyBarSample)}></span>${t('lastWeek')}
          </small>
          <small class=${css.energyKey}>
            <span class=${clsx(css.energyBar, css.energyBarSample, css.energyBarCurrent)}></span
            >${t('thisWeek')}
          </small>
        </div>
        <porcelain-stats class=${css.energyStats} .stats=${stats}></porcelain-stats>
        <button
          type="button"
          class=${css.energyOpen}
          aria-label=${title}
          ?disabled=${!entity}
          @click=${() => openMeters(this, hass, listMeters(config), config.navigation_path)}
        ></button>
      </ha-card>
    `
  }
}
