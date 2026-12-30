import type {
  AreaRegistryEntry,
  DeviceRegistryEntry,
  EntityRegistryDisplayEntry,
  FrontendLocaleData,
  HomeAssistant,
} from 'custom-card-helpers'
import type { Connection, HassConfig, HassEntityState } from 'home-assistant-js-websocket'

export interface HassArea extends Pick<AreaRegistryEntry, 'area_id' | 'name'> {
  humidity_entity_id?: string | null
  temperature_entity_id?: string | null
}

export interface HassDevice
  extends Pick<DeviceRegistryEntry, 'id'>,
    Partial<Pick<DeviceRegistryEntry, 'area_id' | 'name' | 'name_by_user' | 'parent_device_id'>> {
  entry_type?: 'service' | null
}

/**
 * What Home Assistant knows about an entity besides its state. Disabled ones are not in the list.
 */
export type HassRegistryEntity = Pick<
  EntityRegistryDisplayEntry,
  | 'area_id'
  | 'device_id'
  | 'display_precision'
  | 'entity_category'
  | 'entity_id'
  | 'hidden'
  | 'icon'
  | 'translation_key'
>

/**
 * The package declares these as enums, which a plain value from Home Assistant would not match.
 */
export interface HassLocale extends Pick<FrontendLocaleData, 'language'> {
  first_weekday?: `${FrontendLocaleData['first_weekday']}`
  number_format?: `${FrontendLocaleData['number_format']}`
  time_format?: `${FrontendLocaleData['time_format']}`
  time_zone?: `${FrontendLocaleData['time_zone']}`
}

/**
 * The part of Home Assistant's frontend object that Porcelain uses, as of the version it supports.
 */
export interface Hass
  extends Required<
    Pick<HomeAssistant, 'callService' | 'callWS' | 'formatEntityName' | 'localize'>
  > {
  areas: Record<string, HassArea>
  config: Pick<HassConfig, 'currency' | 'state' | 'time_zone'>
  connection: Pick<Connection, 'subscribeMessage'>
  devices: Record<string, HassDevice>
  entities: Record<string, HassRegistryEntity>
  formatEntityState: (entity: HassEntityState) => string
  formatEntityStateToParts: (entity: HassEntityState) => { type: string; value: string }[]
  locale: HassLocale
  panels: Record<string, object>
  states: Record<string, HassEntityState | undefined>
  /**
   * Who looks at the page.
   */
  user?: { is_admin: boolean }
}

/**
 * What decides how a time is read and written.
 */
export type Zone = Pick<Hass, 'config' | 'locale'>
