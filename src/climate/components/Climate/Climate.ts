import { Task, TaskStatus } from '@lit/task'
import type { TemplateResult } from 'lit'
import { html } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import type { ScrubEvent } from '../../../shared/components/Scrub/Scrub.types'
import type { SegmentEvent } from '../../../shared/components/Segments/Segments.types'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import {
  areasField,
  createConfigForm,
  createHumidityLimitsField,
} from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findClimateRooms, listSensors } from '../../../shared/utils/rooms'
import type { Room } from '../../../shared/utils/rooms.types'
import { ClimateKind } from '../../../shared/utils/rooms.types'
import { createSlots } from '../../../shared/utils/slots'
import { SlotUnit } from '../../../shared/utils/slots.types'
import { fetchReadings } from '../../../shared/utils/statistics'
import css, { styles } from './Climate.css'
import { climateSchema } from './Climate.schema'
import type { ClimateConfig, ClimateHistory, ClimateRanges } from './Climate.types'
import { ClimateRange } from './Climate.types'
import '../../../shared/components/Segments/Segments'
import '../ClimateChart/ClimateChart'

const ranges: ClimateRanges = {
  [ClimateRange.Day]: { count: 24, unit: SlotUnit.Hour },
  [ClimateRange.Month]: { count: 30, unit: SlotUnit.Day },
  [ClimateRange.Week]: { count: 168, unit: SlotUnit.Hour },
}

const rangeOptions = [ClimateRange.Day, ClimateRange.Week, ClimateRange.Month]

const kinds = [ClimateKind.Temperature, ClimateKind.Humidity]

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-climate': Climate
  }
}

@customElement('porcelain-climate')
export class Climate extends Card<ClimateConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = climateSchema
  protected override readonly cardSize = 14
  protected override readonly gridOptions: GridOptions = {
    columns: 'full',
    min_columns: 6,
    rows: 'auto',
  }
  @state() private index?: number
  @state() private range: ClimateRange = ClimateRange.Day
  #rooms: Room[] = []

  /** What has arrived before, so that going back to a range shows it at once. */
  readonly #loaded = new Map<string, ClimateHistory>()

  readonly #history = new Task(this, {
    args: (): [ClimateRange, ...string[]] => [this.range, ...listSensors(this.#rooms)],
    task: async ([range, ...ids]): Promise<ClimateHistory> => {
      const { count, unit } = ranges[range]
      const slots = createSlots(this.hass, unit, count)

      const key = `${range} ${ids.join()}`
      const statistics = await fetchReadings(this.hass, { ids, start: slots.start }).catch(
        (error: unknown) => {
          this.#loaded.delete(key)
          throw error
        }
      )
      const history = { range, slots, statistics }
      this.#loaded.set(key, history)

      return history
    },
  })
  protected readonly refresh = new Refresh(this, () => this.#history.run())

  static getConfigForm(): ConfigForm {
    return createConfigForm(areasField, createHumidityLimitsField())
  }

  protected override readRegistry(): void {
    this.#rooms = findClimateRooms(this.hass, this.config.areas)
  }

  #choose(range: ClimateRange): void {
    this.range = range
    this.index = undefined
  }

  /**
   * The answer for the chosen range, or an earlier one unless its hours or days have moved on.
   */
  #findHistory(): ClimateHistory | undefined {
    const { value } = this.#history

    if (value?.range === this.range) {
      return value
    }

    const { count, unit } = ranges[this.range]
    const found = this.#loaded.get(`${this.range} ${listSensors(this.#rooms).join()}`)
    const { start } = createSlots(this.hass, unit, count)

    return Number(found?.slots.start) === Number(start) ? found : undefined
  }

  #renderCharts(): TemplateResult | TemplateResult[] {
    const { status } = this.#history
    const history = this.#findHistory()

    if (status === TaskStatus.ERROR) {
      return html`
        <ha-card class=${css.climateChart}><p>${this.hass.localize('ui.components.history_charts.error')}</p></ha-card>
      `
    }

    return kinds
      .filter(kind => this.#rooms.some(room => room[kind]))
      .map(
        kind => html`
          <porcelain-climate-chart
            class=${css.climateChart}
            .history=${history}
            .hass=${this.hass}
            .index=${this.index}
            .isLoading=${!history}
            .kind=${kind}
            .limits=${this.config.humidity_limits}
            .rooms=${this.#rooms}
            @scrub=${({ detail }: ScrubEvent) => {
              this.index = detail.index
            }}
          ></porcelain-climate-chart>
        `
      )
  }

  protected override render(): TemplateResult {
    if (this.#rooms.length === 0) {
      return html`<ha-card><p>${t('chooseRooms')}</p></ha-card>`
    }

    return html`
      <div class=${css.climate}>
        <porcelain-segments
          class=${css.climateRange}
          .options=${rangeOptions}
          .selected=${this.range}
          @segment=${({ detail }: SegmentEvent<ClimateRange>) => this.#choose(detail)}
        ></porcelain-segments>
        ${this.#renderCharts()}
      </div>
    `
  }
}
