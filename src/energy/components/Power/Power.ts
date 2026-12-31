import { Task, TaskStatus } from '@lit/task'
import { clsx } from 'clsx'
import { secondsToMilliseconds, subHours } from 'date-fns'
import { sumBy } from 'es-toolkit'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import { renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import type { Stat } from '../../../shared/components/Stats/Stats.types'
import { Refresh } from '../../../shared/controllers/refresh'
import { clockFrom, t } from '../../../shared/i18n/i18n'
import { formatDate } from '../../../shared/utils/dates'
import {
  createConfigForm,
  createMetersField,
  createSensorField,
  nameField,
} from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample, hasReading, isReachable, readNumber } from '../../../shared/utils/entities'
import {
  createEntity,
  emptyValue,
  formatName,
  formatReading,
  formatState,
} from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { toBuckets } from '../../utils/history'
import type { Point } from '../../utils/history.types'
import { listMeters, openMeters } from '../../utils/meters'
import { sumPoints } from '../../utils/sum'
import css, { styles } from './Power.css'
import { powerSchema } from './Power.schema'
import type { PowerConfig, PowerData, StateHistory } from './Power.types'
import '../../../shared/components/Stats/Stats'
import '../Bars/Bars'
import '../Figure/Figure'

const barCount = 32

const unitsInWatts: Record<string, number | undefined> = { kW: 1000, MW: 1_000_000, W: 1 }

const emptyBars = Array.from<undefined>({ length: barCount })

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-power': Power
  }
}

@customElement('porcelain-power')
export class Power extends Card<PowerConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = powerSchema
  protected override readonly cardSize = 3

  readonly #history = new Task(this, {
    args: (): [string, number] => [listMeters(this.config).join(), this.config.hours_to_show],
    task: async ([, hours]): Promise<PowerData> => {
      const ids = listMeters(this.config)
      const end = Date.now()
      const start = Number(subHours(end, hours))

      const history = await this.hass.callWS<StateHistory>({
        end_time: new Date(end).toISOString(),
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        start_time: new Date(start).toISOString(),
        type: 'history/history_during_period',
      })

      const series = ids.map(id => {
        const scale = this.#findScale(id)

        return (history[id] ?? []).map(({ lu, s }): Point => {
          const reading = Number.parseFloat(s)

          return {
            reading: Number.isFinite(reading) ? reading * scale : undefined,
            time: secondsToMilliseconds(lu),
          }
        })
      })

      const points = series.length > 1 ? sumPoints(series) : (series[0] ?? [])

      // Zero is a reading too.
      const firstTime = points.find(({ reading }) => reading !== undefined)?.time ?? start

      return {
        average: toBuckets(points, [start, end], 1)[0],
        bars: toBuckets(points, [start, end], barCount),
        readings: points.flatMap(({ reading }) => reading ?? []),
        since: firstTime > start + (end - start) / barCount ? firstTime : undefined,
      }
    },
  })
  protected readonly refresh = new Refresh(this, () => this.#history.run(), 1)

  static getConfigForm(): ConfigForm {
    return createConfigForm(
      createSensorField('entity', 'power', false),
      createMetersField('power'),
      nameField,
      {
        name: 'hours_to_show',
        selector: { number: { max: 168, min: 1, mode: 'box' } },
      }
    )
  }

  static getStubConfig(hass: Hass): Pick<PowerConfig, 'entity'> {
    return { entity: findExample(hass, 'sensor', 'power') }
  }

  protected override get entityIds(): string[] {
    return listMeters(this.config)
  }

  /**
   * What turns a reading of this meter into the unit of the first one.
   */
  #findScale(entityId: string): number {
    const { states } = this.hass
    const [first = ''] = listMeters(this.config)

    const inWatts = (id: string): number =>
      unitsInWatts[states[id]?.attributes.unit_of_measurement ?? ''] ?? 1

    return inWatts(entityId) / inWatts(first)
  }

  /**
   * The state of the only meter, or one that holds the sum of all that are reachable.
   */
  #findReading(): HassEntityState | undefined {
    const ids = listMeters(this.config)
    const { states } = this.hass
    const [first = ''] = ids
    const reachable = ids.filter(id => hasReading(states[id]))

    if (ids.length === 1 || reachable.length === 0) {
      return states[first]
    }

    const unit = states[first]?.attributes.unit_of_measurement ?? ''
    const sum = sumBy(reachable, id => (readNumber(states[id]) ?? 0) * this.#findScale(id))

    return createEntity(sum.toFixed(unit === 'kW' ? 2 : 1), unit)
  }

  /**
   * Says which time the bars really cover.
   */
  #describeTime(): string {
    const { hass } = this
    const { hours_to_show: hours } = this.config
    const count = listMeters(this.config).length
    const entity = this.#findReading()
    const { status, value } = this.#history

    if (!isReachable(entity)) {
      return formatState(hass, entity)
    }

    if (status === TaskStatus.ERROR) {
      return hass.localize('ui.components.history_charts.error')
    }

    if (value?.readings.length === 0) {
      return t('noData')
    }

    const withCount = (span: string): string =>
      count > 1 ? `${t('meterCount', { count })} · ${span}` : span

    if (!value?.since) {
      return withCount(t('lastHours', { hours }))
    }

    const time = formatDate(hass, value.since, {
      ...(hours > 12 && { weekday: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
    })

    return withCount(t('since', { time: hours > 12 ? t('dateFrom', { time }) : clockFrom(time) }))
  }

  /**
   * What the bars say in figures. The state is newer than the history, so it may already be the
   * lowest or highest.
   */
  #isLoading(): boolean {
    return !this.#history.value && this.#history.status !== TaskStatus.ERROR
  }

  #createStats(): Stat[] {
    const { hass } = this
    const entity = this.#findReading()
    const { average, readings = [] } = this.#history.value ?? {}
    const allReadings = [...readings, readNumber(entity) ?? []].flat()
    const unit = entity?.attributes.unit_of_measurement ?? ''

    const format = (figure: number | undefined): string =>
      // An average of 0 is a figure.
      figure === undefined || readings.length === 0
        ? emptyValue
        : formatReading(hass, figure, unit, unit === 'kW' ? 2 : 0)

    if (this.#isLoading()) {
      return [t('lowest'), t('average'), t('highest')].map(label => ({
        label,
        value: renderSkeleton(5),
      }))
    }

    return [
      { label: t('lowest'), value: format(Math.min(...allReadings)) },
      { label: t('average'), value: format(average) },
      { label: t('highest'), value: format(Math.max(...allReadings)) },
    ]
  }

  protected override render(): TemplateResult {
    const { config, hass } = this
    const entity = this.#findReading()
    const parts = hasReading(entity) ? hass.formatEntityStateToParts(entity) : []

    const findPart = (type: string): string => parts.find(part => part.type === type)?.value ?? ''
    const { show_figures: isOpen } = config

    return html`
      <ha-card class=${css.power} aria-busy=${this.#isLoading() ? 'true' : nothing}>
        <button
          type="button"
          class=${css.powerBody}
          ?disabled=${!entity}
          @click=${() => openMeters(this, hass, listMeters(config), config.navigation_path)}
        >
          <porcelain-figure
            .label=${formatName(hass, entity, config.name ?? t('powerNow'))}
            .note=${this.#describeTime()}
            .unit=${findPart('unit')}
            .value=${findPart('value')}
          ></porcelain-figure>
          <span class=${clsx(css.powerChart, isOpen && css.powerChartOpen)}>
            <span class=${css.powerContent}>
              <porcelain-bars
                class=${clsx(css.powerBars, isOpen && css.powerBarsOpen)}
                recent="4"
                .isLoading=${this.#isLoading()}
                .values=${this.#history.value?.bars ?? emptyBars}
              ></porcelain-bars>
              <porcelain-stats
                class=${clsx(css.powerStats, isOpen && css.powerStatsOpen)}
                .stats=${this.#createStats()}
              ></porcelain-stats>
            </span>
          </span>
        </button>
      </ha-card>
    `
  }
}
