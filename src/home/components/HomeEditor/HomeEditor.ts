import { fireEvent } from 'custom-card-helpers'
import { isNil, omitBy } from 'es-toolkit'
import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { joinTexts, t } from '../../../shared/i18n/i18n'
import {
  batteryLevelField,
  createDeviceViewsField,
  createHumidityLimitsField,
  createIgnoredDomainsField,
  createSensorField,
  createViewField,
  createWeatherViewField,
  findFieldLabel,
  hiddenDevicesField,
  ignoredDevicesField,
  localizeRow,
} from '../../../shared/utils/editor'
import type { Field } from '../../../shared/utils/editor.types'
import type { Hass } from '../../../shared/utils/hass.types'
import { resolveView, viewIds } from '../../../shared/utils/views'
import { ViewId } from '../../../shared/utils/views.types'
import { homeWeatherViews } from '../../../shared/utils/weather.types'
import type { DeviceView, HomeConfig } from '../../utils/home.types'

const isEmpty = (value: unknown): boolean =>
  isNil(value) || value === '' || (Array.isArray(value) && value.length === 0)

const computeLabel = (field: Field): string | undefined => field.title ?? findFieldLabel(field)

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-home-editor': HomeEditor
  }
}

/**
 * The options of the dashboard as a form, shown when someone edits it without taking control.
 */
@customElement('porcelain-home-editor')
export class HomeEditor extends LitElement {
  @property({ attribute: false }) hass?: Hass
  @state() private config: Partial<HomeConfig> = {}

  readonly #fields = [
    { name: 'favorites', selector: { entity: { multiple: true, reorder: true } } },
    createWeatherViewField('weather_view', homeWeatherViews),
    { name: 'weather_entity', selector: { entity: { domain: 'weather' } } },
    createViewField('light_view', viewIds),
    createDeviceViewsField(),
    { name: 'hidden_areas', selector: { area: { multiple: true } } },
    hiddenDevicesField,
    createSensorField('power_entity', 'power', false),
    createSensorField('energy_entity', 'energy', false),
    { name: 'show_attention', selector: { boolean: {} } },
    createIgnoredDomainsField(),
    ignoredDevicesField,
    batteryLevelField,
    createHumidityLimitsField(),
  ]

  setConfig(config: Partial<HomeConfig>): void {
    this.config = config
  }

  /**
   * The list as the form shows it. The older `lamp` stands in it as a dial, without being rewritten.
   */
  get #rows(): DeviceView[] {
    const { device_views: rows = [], lamp } = this.config
    const isListed = !lamp || rows.some(({ entity }) => entity === lamp)

    return isListed ? rows : [{ entity: lamp, view: ViewId.Dial }, ...rows]
  }

  /**
   * Keeps `lamp` as long as its row stays as it is: unlike a row of the list, it gives a dial also
   * to a lamp that can only be dimmed, and it replaces the automatic dial even where it gives none.
   */
  #readRows(rows: DeviceView[] = []): Partial<HomeConfig> {
    const { device_views: previous = [], lamp } = this.config
    const isOfLamp = ({ entity }: DeviceView) => entity === lamp
    const row = rows.find(isOfLamp)
    const wasListed = previous.some(isOfLamp)
    const keepsLamp = !!row && (wasListed || row.view === ViewId.Dial)
    const listed = keepsLamp && !wasListed ? rows.filter(other => !isOfLamp(other)) : rows

    return { device_views: listed, lamp: keepsLamp ? lamp : undefined }
  }

  /**
   * The list offers every view for every device, so a line below it names those that stay
   * automatic. Home Assistant's list has no room for a hint of its own.
   */
  #findSchema(): Field[] {
    const names = this.#rows
      .filter(({ entity, view }) => {
        const found = this.hass?.states[entity]
        const isUnfit = found && view !== ViewId.Auto && resolveView(entity, found, view) !== view

        // The older lamp gets its dial even where the list could not give one.
        return isUnfit && entity !== this.config.lamp
      })
      .map(({ entity }) => this.hass?.states[entity]?.attributes.friendly_name ?? entity)

    if (names.length === 0) {
      return this.#fields
    }

    const note: Field = {
      name: 'view_fallback',
      title: t('viewFallback', { names: joinTexts(...names) }),
      type: 'constant',
    }

    const after = this.#fields.findIndex(({ name }) => name === 'device_views') + 1

    return this.#fields.toSpliced(after, 0, note)
  }

  #onChange(event: CustomEvent<{ value: Partial<HomeConfig> }>): void {
    event.stopPropagation()
    const { device_views: rows, ...value } = event.detail.value
    // An emptied field goes back to what Home finds by itself. A switch left on and an automatic
    // view say nothing.
    const config = omitBy(
      { ...value, ...this.#readRows(rows) },
      (option, key) =>
        isEmpty(option) ||
        (key === 'show_attention' && option === true) ||
        (key === 'light_view' && option === ViewId.Auto) ||
        (key === 'weather_view' && option === 'auto')
    )

    fireEvent(this, 'config-changed', { config })
  }

  protected override render(): TemplateResult {
    return html`
      <ha-form
        .computeLabel=${computeLabel}
        .data=${{
          light_view: ViewId.Auto,
          show_attention: true,
          weather_view: 'auto',
          ...this.config,
          device_views: this.#rows,
        }}
        .hass=${this.hass}
        .localizeValue=${localizeRow}
        .schema=${this.#findSchema()}
        @value-changed=${this.#onChange}
      ></ha-form>
    `
  }
}
