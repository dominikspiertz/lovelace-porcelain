import { clsx } from 'clsx'
import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { t } from '../../../shared/i18n/i18n'
import base from '../../../shared/theme/base.css'
import {
  areasField,
  createConfigForm,
  createHumidityLimitsField,
} from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { hasReading } from '../../../shared/utils/entities'
import { emptyValue, formatState } from '../../../shared/utils/format'
import { findHumidityLimit } from '../../../shared/utils/humidity'
import { findClimateRooms, listSensors } from '../../../shared/utils/rooms'
import type { Room } from '../../../shared/utils/rooms.types'
import { RowFiller } from '../../controllers/row-filler'
import { hasLongWord } from '../../utils/names'
import { climateSchema } from '../Climate/Climate.schema'
import type { ClimateConfig } from '../Climate/Climate.types'
import css, { styles } from './Rooms.css'
import '../../../shared/components/Reading/Reading'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-rooms': Rooms
  }
}

@customElement('porcelain-rooms')
export class Rooms extends Card<ClimateConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = climateSchema
  #rooms: Room[] = []
  readonly #rowFiller = new RowFiller(this)

  static getConfigForm(): ConfigForm {
    return createConfigForm(areasField, createHumidityLimitsField())
  }

  override getCardSize(): number {
    return 1 + this.#rooms.length
  }

  override getGridOptions(): GridOptions {
    const { gridOptions } = this

    return this.#rowFiller.isAlone ? { ...gridOptions, columns: 'full' } : gridOptions
  }

  protected override get entityIds(): string[] {
    return listSensors(this.#rooms)
  }

  protected override readRegistry(): void {
    this.#rooms = findClimateRooms(this.hass, this.config.areas)
  }

  #renderReading(entityId: string | undefined, limit?: number): TemplateResult | typeof nothing {
    // A room without such a sensor misses nothing, a dash would look like a fault.
    if (!entityId) {
      return nothing
    }

    const entity = this.hass.states[entityId]
    const text = formatState(this.hass, entity)

    return html`
      <button
        type="button"
        class=${css.roomsReading}
        ?disabled=${!entity}
        @click=${() => fireEvent(this, 'hass-more-info', { entityId })}
      >
        ${
          hasReading(entity)
            ? html`<porcelain-reading .entity=${entity} .limit=${limit} .text=${text}></porcelain-reading>`
            : html`<span data-level="muted">${emptyValue}<span class=${base.visuallyHidden}>${text}</span></span>`
        }
      </button>
    `
  }

  #renderRoom({ humidity, id, name, temperature }: Room): TemplateResult {
    const limit = findHumidityLimit(this.config.humidity_limits, id)

    return html`
      <tr class=${css.roomsRow}>
        <th class=${clsx(css.roomsName, hasLongWord(name) && css.roomsNameLong)} scope="row">
          <strong class=${css.roomsLabel}>${name}</strong>
        </th>
        <td class=${css.roomsCell}>${this.#renderReading(temperature)}</td>
        <td class=${css.roomsCell}>${this.#renderReading(humidity, limit)}</td>
      </tr>
    `
  }

  protected override render(): TemplateResult {
    if (this.#rooms.length === 0) {
      return html`<ha-card><p>${t('chooseRooms')}</p></ha-card>`
    }

    const { localize } = this.hass

    const titles = [
      t('room'),
      localize('component.sensor.entity_component.temperature.name'),
      localize('component.sensor.entity_component.humidity.name'),
    ]

    // Safari stops stretching the rows of a table whose head is taken out of the flow, so only the
    // words in it are hidden.
    return html`
      <ha-card class=${css.rooms}>
        <table class=${css.roomsTable}>
          <thead>
            <tr>
              ${titles.map(
                title => html`
                  <th class=${css.roomsTitle}><span class=${base.visuallyHidden}>${title}</span></th>
                `
              )}
            </tr>
          </thead>
          <tbody class=${css.roomsBody}>
            ${this.#rooms.map(room => this.#renderRoom(room))}
          </tbody>
        </table>
      </ha-card>
    `
  }
}
