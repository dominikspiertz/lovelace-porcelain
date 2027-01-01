import { clsx } from 'clsx'
import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html } from 'lit'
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
import { ClimateKind } from '../../../shared/utils/rooms.types'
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

  #renderDash(text: string): TemplateResult {
    return html`<span data-level="muted">${emptyValue}<span class=${base.visuallyHidden}>${text}</span></span>`
  }

  #renderReading(entityId: string | undefined, limit?: number): TemplateResult {
    // A room without such a sensor keeps its place, so that every column stays in line. There is
    // nothing to open.
    if (!entityId) {
      return html`<span class=${css.roomsReading}>${this.#renderDash(t('noSensor'))}</span>`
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
            : this.#renderDash(text)
        }
      </button>
    `
  }

  #renderRoom(room: Room, kinds: ClimateKind[]): TemplateResult {
    const { id, name } = room
    const limit = findHumidityLimit(this.config.humidity_limits, id)

    return html`
      <tr class=${css.roomsRow}>
        <th class=${clsx(css.roomsName, hasLongWord(name) && css.roomsNameLong)} scope="row">
          <strong class=${css.roomsLabel}>${name}</strong>
        </th>
        ${kinds.map(
          kind => html`
            <td class=${css.roomsCell}>
              ${this.#renderReading(room[kind], kind === ClimateKind.Humidity ? limit : undefined)}
            </td>
          `
        )}
      </tr>
    `
  }

  protected override render(): TemplateResult {
    if (this.#rooms.length === 0) {
      return html`<ha-card><p>${t('chooseRooms')}</p></ha-card>`
    }

    const { localize } = this.hass

    // A column that no room can fill is left out.
    const kinds = [ClimateKind.Temperature, ClimateKind.Humidity].filter(kind =>
      this.#rooms.some(room => room[kind])
    )

    const titles = [
      t('room'),
      ...kinds.map(kind => localize(`component.sensor.entity_component.${kind}.name`)),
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
            ${this.#rooms.map(room => this.#renderRoom(room, kinds))}
          </tbody>
        </table>
      </ha-card>
    `
  }
}
