import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { t } from '../../../shared/i18n/i18n'
import {
  batteryLevelField,
  createConfigForm,
  hiddenDevicesField,
} from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { createDeviceEntry, findHomeDevices, readDeviceHealth } from '../../utils/devices'
import type { HomeDevice } from '../../utils/devices.types'
import type { Entry } from '../EntryList/EntryList.types'
import css, { styles } from './Devices.css'
import { devicesSchema } from './Devices.schema'
import type { DevicesConfig } from './Devices.types'
import '../EntryList/EntryList'

const renderList = (entries: Entry[], className = ''): TemplateResult => html`
  <ha-card class=${css.devices}>
    <porcelain-entry-list class=${className} .entries=${entries}></porcelain-entry-list>
  </ha-card>
`

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-devices': Devices
  }
}

@customElement('porcelain-devices')
export class Devices extends Card<DevicesConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = devicesSchema
  protected override readonly gridOptions: GridOptions = {
    columns: 'full',
    min_columns: 6,
    rows: 'auto',
  }
  #devices: HomeDevice[] = []

  static getConfigForm(): ConfigForm {
    return createConfigForm(batteryLevelField, hiddenDevicesField)
  }

  override getCardSize(): number {
    return 4 + this.#devices.length
  }

  protected override get entityIds(): string[] {
    return this.#devices.flatMap(({ entityIds }) => entityIds)
  }

  protected override readRegistry(): void {
    const { hidden_devices: hiddenDevices } = this.config
    this.#devices = findHomeDevices(this.hass).filter(({ id }) => !hiddenDevices.includes(id))
  }

  protected override render(): TemplateResult {
    const { config, hass } = this

    if (this.#devices.length === 0) {
      return html`<ha-card><p>${t('noDevices')}</p></ha-card>`
    }

    const devices = this.#devices.map(device => ({
      device,
      health: readDeviceHealth(hass, device, config.battery_level),
    }))

    const urgentEntries = devices
      .filter(({ health }) => health.urgency > 0)
      .sort((a, b) => b.health.urgency - a.health.urgency)
      .map(({ device, health }) =>
        createDeviceEntry(
          hass,
          device,
          health,
          hass.areas[device.areaId ?? '']?.name ?? t('noRoom')
        )
      )

    const byArea = Map.groupBy(devices, ({ device }) => hass.areas[device.areaId ?? '']?.area_id)

    const rooms = [
      ...Object.values(hass.areas).map(({ area_id: id, name }) => ({ id, name })),
      { id: undefined, name: t('noRoom') },
    ].filter(({ id }) => byArea.has(id))

    return html`
      <header class=${css.devicesHeader}>
        <small>${t('deviceCount', { count: devices.length })}</small>
        <h1>${urgentEntries.length > 0 ? t('needAttention', { count: urgentEntries.length }) : t('nothingToDo')}</h1>
      </header>
      ${urgentEntries.length > 0 ? renderList(urgentEntries, css.devicesUrgent) : nothing}
      <div class=${css.devicesRooms}>
        ${rooms.map(
          ({ id, name }) => html`
            <section class=${css.devicesRoom}>
              <h2 class=${css.devicesRoomName}>${name}</h2>
              ${renderList(
                (byArea.get(id) ?? []).map(({ device, health }) =>
                  createDeviceEntry(hass, device, health)
                )
              )}
            </section>
          `
        )}
      </div>
    `
  }
}
