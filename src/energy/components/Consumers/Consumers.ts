import { Task, TaskStatus } from '@lit/task'
import { fireEvent } from 'custom-card-helpers'
import { subDays } from 'date-fns'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { Card } from '../../../shared/components/Card/Card'
import type { SegmentEvent } from '../../../shared/components/Segments/Segments.types'
import { renderSkeleton, renderSkeletonBlock } from '../../../shared/components/Skeleton/Skeleton'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import { createConfigForm } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { recallPreferences } from '../../../shared/utils/energy-preferences'
import { formatName } from '../../../shared/utils/format'
import { fetchEnergy } from '../../../shared/utils/statistics'
import { fetchConsumers, toConsumers } from '../../utils/consumers'
import { comparedDays, findDigits, findPeriod, formatEnergy, sumUsage } from '../../utils/usage'
import { Period } from '../../utils/usage.types'
import css, { styles } from './Consumers.css'
import { consumersSchema } from './Consumers.schema'
import type { ConsumersConfig, ConsumersData, ConsumerUse } from './Consumers.types'
import '../../../shared/components/Segments/Segments'

const periods = [Period.Today, Period.ThisWeek, Period.LastWeek]

/**
 * So many devices are assumed for the moment in which even the settings are not known.
 */
const assumedRows = 5

/**
 * Whatever reads as zero has no bar either.
 */
const leastUse = 0.005

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-consumers': Consumers
  }
}

@customElement('porcelain-consumers')
export class Consumers extends Card<ConsumersConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = consumersSchema
  protected override readonly cardSize = 7
  @state() private period: Period = Period.Today

  readonly #usage = new Task(this, {
    args: (): [string[] | undefined] => [this.config.entities],
    task: async ([entities]): Promise<ConsumersData> => {
      const consumers = await fetchConsumers(this.hass, entities)

      const statistics = await fetchEnergy(this.hass, {
        ids: consumers.map(({ id }) => id),
        start: subDays(Date.now(), comparedDays),
      })

      return { consumers, statistics }
    },
  })
  /**
   * The devices are known before their figures.
   */
  readonly #listed = new Task(this, {
    args: (): [string[] | undefined] => [this.config.entities],
    task: async ([entities]): Promise<number> =>
      (entities ?? toConsumers(await recallPreferences(this.hass))).length,
  })
  protected readonly refresh = new Refresh(this, () => this.#usage.run())

  static getConfigForm(): ConfigForm {
    return createConfigForm(
      {
        name: 'entities',
        selector: {
          entity: { filter: { device_class: 'energy', domain: 'sensor' }, multiple: true },
        },
      },
      { name: 'max', selector: { number: { max: 50, min: 1, mode: 'box' } } }
    )
  }

  #findUses({ consumers, statistics }: ConsumersData): ConsumerUse[] {
    const interval = findPeriod(this.hass, this.period)

    return consumers
      .flatMap(consumer => {
        const use = sumUsage(statistics[consumer.id] ?? [], interval)

        // A device that used nothing is still listed.
        return use === undefined ? [] : { ...consumer, use: use < leastUse ? 0 : use }
      })
      .sort((a, b) => b.use - a.use)
      .slice(0, this.config.max)
  }

  #describeEmpty(): string {
    const { status, value } = this.#usage

    if (status === TaskStatus.ERROR) {
      return this.hass.localize('ui.components.history_charts.error')
    }

    return value ? t(value.consumers.length === 0 ? 'chooseConsumers' : 'noData') : ''
  }

  #renderUse({ id, name, use }: ConsumerUse, peak: number): TemplateResult {
    const { hass } = this
    const entity = hass.states[id]

    return html`
      <li>
        <button
          type="button"
          class=${css.consumersRow}
          ?disabled=${!entity}
          @click=${() => fireEvent(this, 'hass-more-info', { entityId: id })}
        >
          <strong>${name || formatName(hass, entity, undefined, id)}</strong>
          <span class=${css.consumersValue}>
            ${formatEnergy(hass, use, use === 0 ? 0 : findDigits(use))}
          </span>
          <span class=${css.consumersTrack}>
            <span
              class=${css.consumersBar}
              style=${styleMap({ inlineSize: `${use === 0 ? 0 : (use / peak) * 100}%` })}
            ></span>
          </span>
        </button>
      </li>
    `
  }

  #renderPlaceholder(): TemplateResult {
    const length = Math.min(this.config.max, this.#listed.value ?? assumedRows)

    if (length === 0) {
      return html`<p class=${css.consumersMessage}>${renderSkeleton(24)}</p>`
    }

    return html`
      <ul class=${css.consumersList} aria-hidden="true">
        ${Array.from(
          { length },
          () => html`
            <li>
              <div class=${css.consumersRow}>
                <strong>${renderSkeleton(14)}</strong>
                <span class=${css.consumersValue}>${renderSkeleton(8)}</span>
                <span class=${css.consumersTrack}>${renderSkeletonBlock()}</span>
              </div>
            </li>
          `
        )}
      </ul>
    `
  }

  protected override render(): TemplateResult {
    const { status, value } = this.#usage
    const isLoading = !value && status !== TaskStatus.ERROR
    const uses = value ? this.#findUses(value) : []

    return html`
      <ha-card aria-busy=${isLoading ? 'true' : nothing}>
        <porcelain-segments
          .options=${periods}
          .selected=${this.period}
          @segment=${({ detail }: SegmentEvent<Period>) => {
            this.period = detail
          }}
        ></porcelain-segments>
        ${
          uses.length > 0
            ? html`
              <ul class=${css.consumersList}>
                ${uses.map(use => this.#renderUse(use, uses[0]?.use ?? 0))}
              </ul>
            `
            : isLoading
              ? this.#renderPlaceholder()
              : html`<p class=${css.consumersMessage}>${this.#describeEmpty()}</p>`
        }
      </ha-card>
    `
  }
}
