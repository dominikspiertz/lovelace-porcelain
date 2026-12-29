import { Task, TaskStatus } from '@lit/task'
import { fireEvent } from 'custom-card-helpers'
import { secondsToMilliseconds, subHours } from 'date-fns'
import type { TemplateResult } from 'lit'
import { html } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { Stat } from '../../../shared/components/Stats/Stats.types'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import { formatDate } from '../../../shared/utils/dates'
import { createConfigForm, createSensorField, nameField } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample, hasReading, isReachable, readNumber } from '../../../shared/utils/entities'
import { emptyValue, formatName, formatReading, formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { toBuckets } from '../../utils/history'
import type { Point } from '../../utils/history.types'
import css, { styles } from './Power.css'
import { powerSchema } from './Power.schema'
import type { PowerConfig, PowerData, StateHistory } from './Power.types'
import '../../../shared/components/Stats/Stats'
import '../Bars/Bars'
import '../Figure/Figure'

const barCount = 32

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
    args: (): [string, number] => [this.config.entity, this.config.hours_to_show],
    task: async ([entity, hours]): Promise<PowerData> => {
      const end = Date.now()
      const start = Number(subHours(end, hours))

      const history = await this.hass.callWS<StateHistory>({
        end_time: new Date(end).toISOString(),
        entity_ids: [entity],
        minimal_response: true,
        no_attributes: true,
        start_time: new Date(start).toISOString(),
        type: 'history/history_during_period',
      })

      const points = (history[entity] ?? []).map(({ lu, s }): Point => {
        const reading = Number.parseFloat(s)

        return {
          reading: Number.isFinite(reading) ? reading : undefined,
          time: secondsToMilliseconds(lu),
        }
      })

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
    return createConfigForm(createSensorField('entity', 'power'), nameField, {
      name: 'hours_to_show',
      selector: { number: { max: 168, min: 1, mode: 'box' } },
    })
  }

  static getStubConfig(hass: Hass): Pick<PowerConfig, 'entity'> {
    return { entity: findExample(hass, 'sensor', 'power') }
  }

  protected override get entityIds(): string[] {
    return [this.config.entity]
  }

  /**
   * Says which time the bars really cover.
   */
  #describeTime(): string {
    const { hass } = this
    const { entity: entityId, hours_to_show: hours } = this.config
    const entity = hass.states[entityId]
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

    if (!value?.since) {
      return t('lastHours', { hours })
    }

    const time = formatDate(hass, value.since, {
      ...(hours > 12 && { weekday: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
    })

    return t('since', { time })
  }

  /**
   * What the bars say in figures. The state is newer than the history, so it may already be the
   * lowest or highest.
   */
  #createStats(): Stat[] {
    const { hass } = this
    const entity = hass.states[this.config.entity]
    const { average, readings = [] } = this.#history.value ?? {}
    const allReadings = [...readings, readNumber(entity) ?? []].flat()
    const unit = entity?.attributes.unit_of_measurement ?? ''

    const format = (figure: number | undefined): string =>
      // An average of 0 is a figure.
      figure === undefined || readings.length === 0
        ? emptyValue
        : formatReading(hass, figure, unit, unit === 'kW' ? 2 : 0)

    return [
      { label: t('lowest'), value: format(Math.min(...allReadings)) },
      { label: t('average'), value: format(average) },
      { label: t('highest'), value: format(Math.max(...allReadings)) },
    ]
  }

  protected override render(): TemplateResult {
    const { config, hass } = this
    const entity = hass.states[config.entity]
    const parts = hasReading(entity) ? hass.formatEntityStateToParts(entity) : []

    const findPart = (type: string): string => parts.find(part => part.type === type)?.value ?? ''

    return html`
      <ha-card class=${css.power}>
        <button
          type="button"
          class=${css.powerBody}
          ?disabled=${!entity}
          @click=${() => fireEvent(this, 'hass-more-info', { entityId: config.entity })}
        >
          <porcelain-figure
            .label=${formatName(hass, entity, config.name ?? t('powerNow'))}
            .note=${this.#describeTime()}
            .unit=${findPart('unit')}
            .value=${findPart('value')}
          ></porcelain-figure>
          <span class=${css.powerChart}>
            <span class=${css.powerContent}>
              <porcelain-bars
                class=${css.powerBars}
                recent="4"
                .values=${this.#history.value?.bars ?? emptyBars}
              ></porcelain-bars>
              <porcelain-stats class=${css.powerStats} .stats=${this.#createStats()}></porcelain-stats>
            </span>
          </span>
        </button>
      </ha-card>
    `
  }
}
