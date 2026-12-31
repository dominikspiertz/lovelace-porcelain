import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { renderSkeleton, renderSkeletonBlock } from '../../../shared/components/Skeleton/Skeleton'
import { joinTexts, labelText, limitAfterArticle, t } from '../../../shared/i18n/i18n'
import { styles as base } from '../../../shared/theme/base.css'
import { styles as card } from '../../../shared/theme/card.css'
import { emptyValue, formatReading, formatSpan } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { findHumidityLimit } from '../../../shared/utils/humidity'
import type { Room } from '../../../shared/utils/rooms.types'
import { ClimateKind } from '../../../shared/utils/rooms.types'
import type { HumidityLimits } from '../../../shared/utils/schemas.types'
import type { Slots } from '../../../shared/utils/slots.types'
import { SlotUnit } from '../../../shared/utils/slots.types'
import { hasLongWord } from '../../utils/names'
import { findExtremes, findRunAbove, readSlots } from '../../utils/readings'
import css, { styles } from './ClimateChart.css'
import type { ClimateKindOptions, ClimateReadings, RoomTrace } from './ClimateChart.types'
import '../../../shared/components/Scrub/Scrub'
import '../Trace/Trace'

/**
 * The smallest span keeps a perfectly steady room from looking restless.
 */
const kinds: Record<ClimateKind, ClimateKindOptions> = {
  [ClimateKind.Humidity]: { digits: 0, minSpan: 10 },
  [ClimateKind.Temperature]: { digits: 1, minSpan: 2 },
}

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-climate-chart': ClimateChart
  }
}

/**
 * One curve per room below each other, with one pointer over all of them.
 */
@customElement('porcelain-climate-chart')
export class ClimateChart extends LitElement {
  static override styles = [base, card, styles]

  @property({ attribute: false }) history?: ClimateReadings
  @property({ attribute: false }) hass!: Hass
  @property({ type: Number }) index?: number
  @property({ type: Boolean }) isLoading = false
  @property() kind: ClimateKind = ClimateKind.Temperature
  @property({ attribute: false }) limits: HumidityLimits = []
  @property({ attribute: false }) rooms: Room[] = []

  #findTraces(): RoomTrace[] {
    const { history, kind } = this

    return this.rooms.flatMap(({ [kind]: entityId, id, name }) => {
      const rows = history?.statistics[entityId ?? ''] ?? []

      return entityId
        ? {
            entityId,
            limit: kind === ClimateKind.Humidity ? findHumidityLimit(this.limits, id) : undefined,
            name,
            readings: history ? readSlots(rows, history.slots) : [],
            rows,
          }
        : []
    })
  }

  #formatValue({ entityId, readings }: RoomTrace, index: number | undefined): string {
    const unit = this.hass.states[entityId]?.attributes.unit_of_measurement ?? ''
    const { digits } = kinds[this.kind]
    // The first slot is 0.
    const isPointed = index !== undefined
    const reading = isPointed ? readings[index] : findExtremes(readings)

    if (!reading) {
      return emptyValue
    }

    return isPointed && this.history?.slots.unit === SlotUnit.Hour
      ? formatReading(this.hass, readings[index]?.mean ?? 0, unit, digits)
      : formatSpan(this.hass, reading, unit, digits)
  }

  #renderRow(trace: RoomTrace, span: number): TemplateResult {
    const { hass, history, index } = this
    const { entityId, limit, name, readings, rows } = trace
    const isEmpty = history && !findExtremes(readings)

    const run =
      history && limit
        ? findRunAbove(rows, history.slots, limit)
        : { count: 0, stage: undefined, wasAbove: false }

    return html`
      <div class=${css.chartRow}>
        <button type="button" class=${css.chartRoom} @click=${() => fireEvent(this, 'hass-more-info', { entityId })}>
          <strong>${name}</strong>
          <span class=${css.chartValue} data-level=${isEmpty ? 'muted' : nothing}>
            ${
              this.isLoading
                ? renderSkeleton(9)
                : isEmpty
                  ? t('noData')
                  : this.#formatValue(trace, index)
            }
          </span>
          ${
            run.stage
              ? html`
                <small>
                  <span data-level=${run.stage.level}
                    >${formatReading(hass, run.count, 'h')}</span
                  >
                  ${t('hoursAbove', {
                    limit: limitAfterArticle(formatReading(hass, run.stage.threshold, '%')),
                  })}
                </small>
              `
              : nothing
          }
        </button>
        ${
          this.isLoading
            ? html`<span class=${css.chartPlaceholder}>${renderSkeletonBlock(css.chartLine)}</span>`
            : html`<porcelain-trace
          .isDaily=${history?.slots.unit === SlotUnit.Day}
          .isLimitShown=${run.wasAbove}
          .limit=${limit}
          .readings=${readings}
          .span=${span}
        ></porcelain-trace>`
        }
      </div>
    `
  }

  #renderScrub(slots: Slots, traces: RoomTrace[], label: string): TemplateResult {
    const shownIndex = this.index ?? slots.count - 1
    const values = traces.map(trace => `${trace.name} ${this.#formatValue(trace, shownIndex)}`)

    return html`
      <porcelain-scrub
        class=${css.chartScrub}
        .count=${slots.count}
        .index=${this.index}
        .label=${label}
        .text=${labelText(slots.formatSlot(shownIndex), joinTexts(...values))}
      ></porcelain-scrub>
    `
  }

  protected override render(): TemplateResult {
    const { hass, history, index, kind } = this
    const slots = history?.slots
    const title = hass.localize(`component.sensor.entity_component.${kind}.name`)
    const traces = this.#findTraces()
    // The first slot is 0.
    const time = index === undefined ? t('lowestHighest') : slots?.formatSlot(index)

    const spans = traces.map(({ readings }) => {
      const { high, low } = findExtremes(readings) ?? { high: 0, low: 0 }

      return high - low
    })

    const span = Math.max(kinds[kind].minSpan, ...spans)

    const hasLongName = traces.some(({ name }) => hasLongWord(name))

    return html`
      <ha-card
        class=${hasLongName ? css.chartCardLong : nothing}
        aria-busy=${this.isLoading ? 'true' : nothing}
      >
        <div class=${css.chartHeader}>
          <h3>${title}</h3>
          <small>${time}</small>
        </div>
        <div class=${css.chart}>
          ${traces.map(trace => this.#renderRow(trace, span))}
          ${slots ? this.#renderScrub(slots, traces, title) : nothing}
        </div>
        <div class=${css.chartAxis}>
          <small>${slots?.formatSlot(0)}</small>
          <small>${t('now')}</small>
        </div>
      </ha-card>
    `
  }
}
