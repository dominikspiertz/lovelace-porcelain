import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { CardChanges, GridOptions } from '../../../shared/components/Card/Card.types'
import { t } from '../../../shared/i18n/i18n'
import {
  batteryLevelField,
  createConfigForm,
  createHumidityLimitsField,
  hiddenDevicesField,
} from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findConcerns, findWatched } from '../../utils/concerns'
import type { Concern, Watched } from '../../utils/concerns.types'
import css, { styles } from './Attention.css'
import { attentionSchema } from './Attention.schema'
import type { AttentionConfig } from './Attention.types'
import '../EntryList/EntryList'

/**
 * One row on a wide screen, and on a phone little enough to keep the controls in sight.
 */
const shownAtFirst = 3

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-attention': Attention
  }
}

/**
 * Takes no room on the page while everything is fine, except while the dashboard is edited.
 */
@customElement('porcelain-attention')
export class Attention extends Card<AttentionConfig> {
  static override styles = [...Card.styles, styles]

  /**
   * Set by Home Assistant while the dashboard is edited and in the card picker.
   */
  @property({ attribute: false }) preview = false
  protected readonly schema = attentionSchema
  protected override readonly gridOptions: GridOptions = {
    columns: 'full',
    min_columns: 6,
    rows: 'auto',
  }
  @state() private isExpanded = false
  #concerns: Concern[] = []
  #watched: Watched = { alarms: [], devices: [], rooms: [] }

  static getConfigForm(): ConfigForm {
    return createConfigForm(batteryLevelField, hiddenDevicesField, createHumidityLimitsField())
  }

  override getCardSize(): number {
    return 1 + Math.min(this.#concerns.length, shownAtFirst)
  }

  protected override get entityIds(): string[] {
    const { alarms, devices, rooms } = this.#watched

    return [
      ...alarms.map(({ entity_id: id }) => id),
      ...devices.flatMap(({ entityIds }) => entityIds),
      ...rooms.flatMap(({ humidity }) => humidity ?? []),
    ]
  }

  protected override readRegistry(): void {
    this.#watched = findWatched(this.hass, this.config.hidden_devices)
  }

  protected override willUpdate(changed: CardChanges<AttentionConfig>): void {
    super.willUpdate(changed)
    const { battery_level: batteryLevel, humidity_limits: humidityLimits } = this.config
    this.#concerns = findConcerns(this.hass, this.#watched, { batteryLevel, humidityLimits })
  }

  protected override updated(): void {
    const isVisible = this.preview || this.#concerns.length > 0

    if (this.hidden === isVisible) {
      this.hidden = !isVisible
      // The dashboard closes the gap that a hidden card would leave.
      fireEvent(this, 'card-visibility-changed', { value: isVisible })
    }
  }

  protected override render(): TemplateResult {
    const { isExpanded } = this
    const count = this.#concerns.length
    const entries = isExpanded ? this.#concerns : this.#concerns.slice(0, shownAtFirst)

    return html`
      <h2 class=${css.attentionHeading}>${t('attention')}</h2>
      <ha-card class=${css.attention}>
        ${
          count > 0
            ? html`
              <porcelain-entry-list
                class=${css.attentionList}
                .entries=${entries}
              ></porcelain-entry-list>
            `
            : html`<p class=${css.attentionMessage}>${t('nothingToDo')}</p>`
        }
        ${
          count > shownAtFirst
            ? html`
              <button
                type="button"
                class=${css.attentionMore}
                aria-expanded=${isExpanded}
                @click=${() => {
                  this.isExpanded = !isExpanded
                }}
              >
                ${isExpanded ? t('showLess') : t('showAll', { count })}
              </button>
            `
            : nothing
        }
      </ha-card>
    `
  }
}
