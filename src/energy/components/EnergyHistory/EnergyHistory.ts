import { Task, TaskStatus } from '@lit/task'
import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { ScrubEvent } from '../../../shared/components/Scrub/Scrub.types'
import type { SegmentEvent } from '../../../shared/components/Segments/Segments.types'
import { renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import { Refresh } from '../../../shared/controllers/refresh'
import { labelText, t } from '../../../shared/i18n/i18n'
import { createConfigForm, createSensorField } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample } from '../../../shared/utils/entities'
import { formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { createSlots } from '../../../shared/utils/slots'
import { SlotUnit } from '../../../shared/utils/slots.types'
import { fetchEnergy } from '../../../shared/utils/statistics'
import { findDigits, formatEnergy, toUsageHistory } from '../../utils/usage'
import css, { styles } from './EnergyHistory.css'
import { energyHistorySchema } from './EnergyHistory.schema'
import type {
  EnergyHistoryConfig,
  EnergyHistoryData,
  EnergyRangeOptions,
} from './EnergyHistory.types'
import { EnergyRange } from './EnergyHistory.types'
import '../../../shared/components/Scrub/Scrub'
import '../../../shared/components/Segments/Segments'
import '../Bars/Bars'

const ranges: Record<EnergyRange, EnergyRangeOptions> = {
  [EnergyRange.Day]: { average: 'averageHour', count: 24, unit: SlotUnit.Hour },
  [EnergyRange.Month]: { average: 'averageDay', count: 30, unit: SlotUnit.Day },
  [EnergyRange.Year]: { average: 'averageMonth', count: 12, unit: SlotUnit.Month },
}

const rangeOptions = [EnergyRange.Day, EnergyRange.Month, EnergyRange.Year]

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-energy-history': EnergyHistory
  }
}

@customElement('porcelain-energy-history')
export class EnergyHistory extends Card<EnergyHistoryConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = energyHistorySchema
  protected override readonly cardSize = 7
  @state() private index?: number
  @state() private range: EnergyRange = EnergyRange.Month

  /** What has arrived before, so that going back to a range shows it at once. */
  readonly #loaded = new Map<string, EnergyHistoryData>()

  readonly #history = new Task(this, {
    args: (): [string, EnergyRange] => [this.config.entity, this.range],
    task: async ([entity, range]): Promise<EnergyHistoryData> => {
      const { count, unit } = ranges[range]
      const slots = createSlots(this.hass, unit, count)

      const key = `${entity} ${range}`
      // A failure ends what was kept: the next look asks anew.
      const statistics = await fetchEnergy(this.hass, {
        ids: [entity],
        period: unit === SlotUnit.Month ? 'month' : 'hour',
        start: slots.start,
      }).catch((error: unknown) => {
        this.#loaded.delete(key)
        throw error
      })

      const data = { ...toUsageHistory(statistics[entity] ?? [], slots), range, slots }
      this.#loaded.set(key, data)

      return data
    },
  })
  protected readonly refresh = new Refresh(this, () => this.#history.run())

  static getConfigForm(): ConfigForm {
    return createConfigForm(createSensorField('entity', 'energy'))
  }

  static getStubConfig(hass: Hass): EnergyHistoryConfig {
    return { entity: findExample(hass, 'sensor', 'energy') }
  }

  protected override get entityIds(): string[] {
    return [this.config.entity]
  }

  #choose(range: EnergyRange): void {
    this.range = range
    this.index = undefined
  }

  #formatUse(use: number | undefined): string {
    return formatEnergy(this.hass, use, findDigits(use))
  }

  #renderSummary(history: EnergyHistoryData | undefined, averageText: string): TemplateResult {
    const { config, hass, index } = this

    // The first slot is 0.
    const isLoading = !history
    const [label, use] =
      history && index !== undefined
        ? [history.slots.formatSlot(index), history.uses[index]]
        : [averageText, history?.average]

    return html`
      <button
        type="button"
        class=${css.historySummary}
        ?disabled=${!hass.states[config.entity]}
        @click=${() => fireEvent(this, 'hass-more-info', { entityId: config.entity })}
      >
        <span>
          <small>${label}</small>
          <span class=${css.historyUse}
            >${isLoading ? renderSkeleton(6) : this.#formatUse(use)}</span
          >
        </span>
        <span class=${css.historyTotal}>
          <small>${t('total')}</small>
          <span class=${css.historySum}
            >${isLoading ? renderSkeleton(7) : this.#formatUse(history?.total)}</span
          >
        </span>
      </button>
    `
  }

  #renderPlot({ average = 0, slots, uses }: EnergyHistoryData, label: string): TemplateResult {
    const { index } = this
    const shownIndex = index ?? uses.length - 1

    return html`
      <porcelain-bars
        class=${css.historyBars}
        .average=${average}
        .index=${index}
        .values=${uses}
      ></porcelain-bars>
      <porcelain-scrub
        class=${css.historyScrub}
        .count=${uses.length}
        .index=${index}
        .label=${label}
        .text=${labelText(slots.formatSlot(shownIndex), this.#formatUse(uses[shownIndex]))}
        @scrub=${({ detail }: ScrubEvent) => {
          this.index = detail.index
        }}
      ></porcelain-scrub>
    `
  }

  #createSlots() {
    const { count, unit } = ranges[this.range]

    return createSlots(this.hass, unit, count)
  }

  /**
   * An earlier answer for this range, unless its hours or days have moved on since.
   */
  #findLoaded(): EnergyHistoryData | undefined {
    const found = this.#loaded.get(`${this.config.entity} ${this.range}`)

    return Number(found?.slots.start) === Number(this.#createSlots().start) ? found : undefined
  }

  #renderPlaceholder(): TemplateResult {
    return html`
      <porcelain-bars
        class=${css.historyBars}
        .isLoading=${true}
        .values=${Array.from<undefined>({ length: ranges[this.range].count })}
      ></porcelain-bars>
    `
  }

  #isLoading(): boolean {
    const { status, value } = this.#history

    return status !== TaskStatus.ERROR && value?.range !== this.range && !this.#findLoaded()
  }

  #renderHistory(): TemplateResult {
    const { hass } = this
    const { status, value } = this.#history
    const entity = hass.states[this.config.entity]
    const averageText = t(ranges[this.range].average)
    // While the next range is on its way, the old one must not stand under its name.
    const history = value?.range === this.range ? value : this.#findLoaded()

    if (status === TaskStatus.ERROR) {
      return html`
        <p class=${css.historyMessage}>${hass.localize('ui.components.history_charts.error')}</p>
      `
    }

    // A total of 0 is a reading.
    if (history && history.total === undefined) {
      return html`
        <p class=${css.historyMessage}>${entity ? t('noData') : formatState(hass, entity)}</p>
      `
    }

    return html`
      ${this.#renderSummary(history, averageText)}
      <div class=${css.historyPlot}>
        ${history ? this.#renderPlot(history, averageText) : this.#renderPlaceholder()}
      </div>
      <footer class=${css.historyAxis}>
        <small>${(history?.slots ?? this.#createSlots()).formatSlot(0)}</small>
        <small>${t('now')}</small>
      </footer>
    `
  }

  protected override render(): TemplateResult {
    return html`
      <ha-card class=${css.history} aria-busy=${this.#isLoading() ? 'true' : nothing}>
        <porcelain-segments
          .options=${rangeOptions}
          .selected=${this.range}
          @segment=${({ detail }: SegmentEvent<EnergyRange>) => this.#choose(detail)}
        ></porcelain-segments>
        ${this.#renderHistory()}
      </ha-card>
    `
  }
}
