import { fireEvent } from 'custom-card-helpers'
import { isNil, omitBy } from 'es-toolkit'
import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import {
  batteryLevelField,
  createHumidityLimitsField,
  createIgnoredDomainsField,
  createSensorField,
  findFieldLabel,
  hiddenDevicesField,
  ignoredDevicesField,
} from '../../../shared/utils/editor'
import type { Hass } from '../../../shared/utils/hass.types'
import type { HomeConfig } from '../../utils/home.types'

const isEmpty = (value: unknown): boolean =>
  isNil(value) || value === '' || (Array.isArray(value) && value.length === 0)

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
    { name: 'lamp', selector: { entity: { filter: { domain: 'light' } } } },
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

  #onChange(event: CustomEvent<{ value: Partial<HomeConfig> }>): void {
    event.stopPropagation()
    // An emptied field goes back to what Home finds by itself, and a switch left on says nothing.
    const config = omitBy(
      event.detail.value,
      (value, key) => isEmpty(value) || (key === 'show_attention' && value === true)
    )

    fireEvent(this, 'config-changed', { config })
  }

  protected override render(): TemplateResult {
    return html`
      <ha-form
        .computeLabel=${findFieldLabel}
        .data=${{ show_attention: true, ...this.config }}
        .hass=${this.hass}
        .schema=${this.#fields}
        @value-changed=${this.#onChange}
      ></ha-form>
    `
  }
}
