import { Task } from '@lit/task'
import type { LovelaceCardConfig } from 'custom-card-helpers'
import { computeDomain, fireEvent } from 'custom-card-helpers'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { findDrawing, iconPrefix, isIconName } from '../../../shared/icons/icons'
import { findExample, hasReading, isReachable } from '../../../shared/utils/entities'
import { formatName, formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { resolveView } from '../../../shared/utils/views'
import { ViewId } from '../../../shared/utils/views.types'
import type { Dial } from '../Dial/Dial'
import css, { styles } from './Tile.css'
import { tileSchema } from './Tile.schema'
import type { TileConfig } from './Tile.types'
import '../../../shared/components/Icon/Icon'
import '../../../shared/components/Reading/Reading'
import '../Dial/Dial'
import '../Switch/Switch'
import '../TileEditor/TileEditor'

const switchableDomains = new Set(['fan', 'input_boolean', 'light', 'switch'])

/**
 * The bits in which Home Assistant says what a vacuum can do.
 */
const vacuumFeature = { returnHome: 16, start: 8192 }

const canSwitch = ({ attributes, entity_id: id }: HassEntityState): boolean =>
  switchableDomains.has(computeDomain(id)) ||
  (computeDomain(id) === 'vacuum' &&
    // biome-ignore lint/suspicious/noBitwiseOperators: Home Assistant hands over features as bits.
    Object.values(vacuumFeature).every(feature => (attributes.supported_features ?? 0) & feature))

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-tile': Tile
  }
}

@customElement('porcelain-tile')
export class Tile extends Card<TileConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = tileSchema
  #dial?: Dial

  /**
   * The slider is Home Assistant's own tile with its brightness control, as Home shows it too.
   */
  readonly #slider = new Task(this, {
    args: () => [this.config, this.#view === ViewId.Slider] as const,
    task: async ([config, isSlider]) => {
      if (!isSlider) {
        return
      }

      const helpers = await globalThis.loadCardHelpers?.()

      return helpers?.createCardElement(this.#createSliderConfig(config))
    },
  })

  static getConfigElement(): HTMLElement {
    return document.createElement('porcelain-tile-editor')
  }

  static getStubConfig(hass: Hass): TileConfig {
    return { entity: findExample(hass, 'switch') || findExample(hass, 'sensor') }
  }

  protected override get entityIds(): string[] {
    return [this.config.entity]
  }

  /**
   * The chosen view as far as the entity can be shown like that. Before Home Assistant has handed
   * over its states, the choice stands.
   */
  get #view(): ViewId {
    const { entity = '', view = ViewId.Auto } = this.config ?? {}

    return this.hass ? resolveView(entity, this.hass.states[entity], view) : view
  }

  override getCardSize(): number {
    return this.#view === ViewId.Dial ? 9 : 3
  }

  override getGridOptions(): GridOptions {
    const options: Partial<Record<ViewId, GridOptions>> = {
      dial: { columns: 12, min_columns: 9, rows: 'auto' },
      slider: { columns: 6, min_columns: 6, rows: 2 },
    }

    return options[this.#view] ?? { columns: 6, min_columns: 4, rows: 'auto' }
  }

  #createSliderConfig({ entity, icon, name }: TileConfig): LovelaceCardConfig {
    const drawing = findDrawing(this.hass, entity)
    const chosenIcon = icon ?? (drawing && `${iconPrefix}${drawing}`)

    return {
      // Only blue means on, whatever the kind of device.
      color: 'primary',
      entity,
      features: [{ type: 'light-brightness' }],
      ...(chosenIcon && { icon: chosenIcon }),
      // Home Assistant's card knows no name per language.
      ...(name && { name: formatName(this.hass, this.hass.states[entity], name, entity) }),
      type: 'tile',
    }
  }

  #renderDial(): TemplateResult {
    const { entity, name } = this.config

    // Kept until the options change, so that the dial does not forget which mode it shows.
    if (this.#dial?.dataset.config !== JSON.stringify([entity, name])) {
      this.#dial = document.createElement('porcelain-dial')
      this.#dial.dataset.config = JSON.stringify([entity, name])
      this.#dial.setConfig({ entity, ...(name && { name }) })
    }

    this.#dial.hass = this.hass

    return html`${this.#dial}`
  }

  /**
   * Home Assistant shows an error itself, and the switch only ever follows the reported state.
   */
  async #toggle(isOn: boolean): Promise<void> {
    const { entity } = this.config
    const domain = computeDomain(entity)
    const [on, off] = domain === 'vacuum' ? ['start', 'return_to_base'] : ['turn_on', 'turn_off']

    await this.hass
      .callService(domain, isOn ? off : on, { entity_id: entity })
      .catch(() => undefined)
  }

  #renderIcon(): TemplateResult {
    const { entity: entityId, icon: iconName } = this.config

    const icon =
      iconName?.replace(iconPrefix, '') ??
      findDrawing(this.hass, entityId) ??
      this.hass.states[entityId]?.attributes.icon ??
      'plug'

    return isIconName(icon)
      ? html`<porcelain-icon class=${css.tileIcon} .name=${icon}></porcelain-icon>`
      : html`<ha-icon class=${css.tileIcon} .icon=${icon}></ha-icon>`
  }

  protected override render(): TemplateResult {
    if (this.#view === ViewId.Dial) {
      return this.#renderDial()
    }

    const slider = this.#view === ViewId.Slider ? this.#slider.value : undefined

    if (slider) {
      slider.hass = this.hass

      return html`${slider}`
    }

    const { entity: entityId, humidity_limit: limit, name: chosenName } = this.config
    const entity = this.hass.states[entityId]
    const name = formatName(this.hass, entity, chosenName, entityId)
    const stateText = formatState(this.hass, entity)

    const isMeasured = computeDomain(entityId) === 'sensor' && hasReading(entity)
    const isOn = entity?.state === 'on' || entity?.state === 'cleaning'

    return html`
      <ha-card class=${css.tile}>
        <button
          type="button"
          class=${css.tileBody}
          ?data-unavailable=${!isReachable(entity)}
          ?disabled=${!entity}
          @click=${() => fireEvent(this, 'hass-more-info', { entityId })}
        >
          ${this.#renderIcon()}
          <span class=${css.tileText}>
            ${
              isMeasured
                ? html`
                  <porcelain-reading
                    class=${css.tileValue}
                    .entity=${entity}
                    .limit=${limit}
                    .text=${stateText}
                  ></porcelain-reading>
                `
                : nothing
            }
            <strong>${name}</strong>
            ${isMeasured ? nothing : html`<small>${stateText}</small>`}
          </span>
        </button>
        ${
          isReachable(entity) && canSwitch(entity)
            ? html`
              <porcelain-switch
                class=${css.tileSwitch}
                .isOn=${isOn}
                .label=${name}
                @click=${() => this.#toggle(isOn)}
              ></porcelain-switch>
            `
            : nothing
        }
      </ha-card>
    `
  }
}
