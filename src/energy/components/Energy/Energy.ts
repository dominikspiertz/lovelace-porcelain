import { Task, TaskStatus } from '@lit/task'
import { clsx } from 'clsx'
import { fireEvent } from 'custom-card-helpers'
import { isSameDay, subDays } from 'date-fns'
import type { TemplateResult } from 'lit'
import { html } from 'lit'
import { customElement } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import type { Stat } from '../../../shared/components/Stats/Stats.types'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import base from '../../../shared/theme/base.css'
import { formatDate, toZonedDate } from '../../../shared/utils/dates'
import { createConfigForm, createSensorField, nameField } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample } from '../../../shared/utils/entities'
import { formatName, formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { energyUnit, fetchEnergy } from '../../../shared/utils/statistics'
import { comparedDays, formatEnergy } from '../../utils/usage'
import { toWeekUsage } from '../../utils/week'
import type { WeekDay, WeekUsage } from '../../utils/week.types'
import css, { styles } from './Energy.css'
import { energySchema } from './Energy.schema'
import type { EnergyConfig } from './Energy.types'
import '../../../shared/components/Stats/Stats'
import '../Figure/Figure'

/**
 * Below this many kWh the two weeks read the same.
 */
const leastDifference = 0.05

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
  static override styles = [...Card.styles, styles]

  protected readonly schema = energySchema
  protected override readonly gridOptions: GridOptions = {
    columns: 12,
    min_columns: 9,
    rows: 'auto',
  }

  readonly #usage = new Task(this, {
    args: (): [string] => [this.config.entity],
    task: async ([entity]) => {
      const start = subDays(Date.now(), comparedDays)
      const statistics = await fetchEnergy(this.hass, { ids: [entity], start })

      return toWeekUsage(this.hass, statistics[entity] ?? [])
    },
  })
  protected readonly refresh = new Refresh(this, () => this.#usage.run())

  static getConfigForm(): ConfigForm {
    return createConfigForm(createSensorField('entity', 'energy'), nameField)
  }

  static getStubConfig(hass: Hass): EnergyConfig {
    return { entity: findExample(hass, 'sensor', 'energy') }
  }

  protected override get entityIds(): string[] {
    return [this.config.entity]
  }

  /**
   * Says how old the figures are, with the day as soon as it is not today.
   */
  #describeTime(): string {
    const { hass } = this
    const entity = hass.states[this.config.entity]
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

    return t('until', { time })
  }

  #compareWeeks({ lastWeekByThen, thisWeekTotal, until }: WeekUsage): string {
    if (!until) {
      return t('noData')
    }

    // A week without use can be compared.
    if (thisWeekTotal === undefined || lastWeekByThen === undefined) {
      return t('noComparison')
    }

    const change = thisWeekTotal - lastWeekByThen

    if (Math.abs(change) < leastDifference) {
      return t('asLastWeek')
    }

    // biome-ignore lint/security/noSecrets: The keys of two texts.
    return t(change < 0 ? 'lessThanLastWeek' : 'moreThanLastWeek', {
      difference: formatEnergy(this.hass, Math.abs(change)),
    })
  }

  #renderDay({ date, lastWeek, thisWeek }: WeekDay, peak: number): TemplateResult {
    const { hass } = this
    const isToday = isSameDay(date, toZonedDate(hass, Date.now()))
    const text = `${formatDate(hass, date, { weekday: 'long' })}: ${t('thisWeek')} ${formatEnergy(hass, thisWeek)}, ${t('lastWeek')} ${formatEnergy(hass, lastWeek)}`

    return html`
      <li class=${css.energyDay}>
        <span class=${css.energyPair} aria-hidden="true">
          ${renderBar(lastWeek, peak)}
          ${renderBar(thisWeek, peak, css.energyBarCurrent)}
        </span>
        <small class=${clsx(isToday && css.energyToday)} aria-hidden="true">
          ${formatDate(hass, date, { weekday: 'short' })}
        </small>
        <span class=${base.visuallyHidden}>${text}</span>
      </li>
    `
  }

  protected override render(): TemplateResult {
    const { config, hass } = this
    const entity = hass.states[config.entity]
    const title = formatName(hass, entity, config.name ?? t('thisWeek'))
    const { value } = this.#usage
    const usage = value ?? toWeekUsage(hass, [])
    const { days, lastWeekTotal, thisWeekTotal, today, yesterday } = usage
    // A week without use has a figure.
    const hasTotal = thisWeekTotal !== undefined
    const peak = Math.max(0, ...days.flatMap(day => [day.lastWeek ?? 0, day.thisWeek ?? 0]))

    const stats: Stat[] = [
      { label: t('today'), value: formatEnergy(hass, today) },
      { label: t('yesterday'), value: formatEnergy(hass, yesterday) },
      { label: t('lastWeek'), value: formatEnergy(hass, lastWeekTotal) },
    ]

    return html`
      <ha-card>
        <porcelain-figure
          .label=${title}
          .note=${this.#describeTime()}
          .unit=${hasTotal ? energyUnit : ''}
          .value=${hasTotal ? formatEnergy(hass, thisWeekTotal).replace(energyUnit, '').trim() : ''}
        ></porcelain-figure>
        <div class=${css.energyComparison}>${value ? this.#compareWeeks(value) : ''}</div>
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
          @click=${() => fireEvent(this, 'hass-more-info', { entityId: config.entity })}
        ></button>
      </ha-card>
    `
  }
}
