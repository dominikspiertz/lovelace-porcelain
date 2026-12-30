import { fireEvent } from 'custom-card-helpers'
import { isNil, omit, omitBy, uniq } from 'es-toolkit'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import {
  createViewField,
  findFieldLabel,
  humidityLimitField,
  nameField,
} from '../../../shared/utils/editor'
import type { Field } from '../../../shared/utils/editor.types'
import { isEntityName } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { findViews, resolveView } from '../../../shared/utils/views'
import { ViewId } from '../../../shared/utils/views.types'
import type { TileConfig } from '../Tile/Tile.types'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-tile-editor': TileEditor
  }
}

/**
 * The options of a tile as a form. A form of its own, because the views to choose from depend on
 * the entity.
 */
@customElement('porcelain-tile-editor')
export class TileEditor extends LitElement {
  @property({ attribute: false }) hass?: Hass
  @state() private config?: TileConfig

  /**
   * There is no field for one name per language, so such a card opens in the YAML editor instead.
   */
  setConfig(config: TileConfig): void {
    if (config.name && !isEntityName(config.name)) {
      throw new Error('name holds one text per language')
    }

    this.config = config
  }

  /**
   * An entity that is not there yet says nothing about its views, so the choice stays.
   */
  #findView({ entity: entityId = '', view = ViewId.Auto }: Partial<TileConfig>): ViewId {
    const entity = this.hass?.states[entityId]

    return entity ? resolveView(entityId, entity, view) : view
  }

  #findSchema({ entity = '' }: Partial<TileConfig>, view: ViewId): Field[] {
    const views = findViews(entity, this.hass?.states[entity])
    const isDial = view === ViewId.Dial

    return [
      { name: 'entity', required: true, selector: { entity: {} } },
      ...(views.length > 0 ? [createViewField('view', uniq([ViewId.Auto, ...views, view]))] : []),
      nameField,
      // A dial has no place for an icon or a humidity limit.
      ...(isDial
        ? []
        : [
            { context: { icon_entity: 'entity' }, name: 'icon', selector: { icon: {} } },
            humidityLimitField,
          ]),
    ]
  }

  readonly #computeLabel = (field: Field): string =>
    findFieldLabel(field) ??
    (this.hass?.localize(`ui.panel.lovelace.editor.card.generic.${field.name}`) || field.name)

  #onChange(event: CustomEvent<{ value: TileConfig }>): void {
    event.stopPropagation()
    const config = omit(event.detail.value, ['view'])
    const view = this.#findView(event.detail.value)

    fireEvent(this, 'config-changed', {
      config: {
        ...omitBy(config, value => isNil(value) || value === ''),
        ...(view !== ViewId.Auto && { view }),
      },
    })
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.config) {
      return nothing
    }

    const view = this.#findView(this.config)

    return html`
      <ha-form
        .computeLabel=${this.#computeLabel}
        .data=${{ ...this.config, view }}
        .hass=${this.hass}
        .schema=${this.#findSchema(this.config, view)}
        @value-changed=${this.#onChange}
      ></ha-form>
    `
  }
}
