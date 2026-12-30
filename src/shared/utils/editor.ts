import { t } from '../i18n/i18n'
import type { TextKey } from '../i18n/i18n.types'
import type { ConfigForm, Field } from './editor.types'
import { isEntityName } from './format'
import { driestLimit } from './humidity'
import { viewDomains, viewIds, viewTexts } from './views'
import type { ViewId } from './views.types'
import { weatherViewTexts } from './weather'
import type { HomeWeatherView } from './weather.types'

/**
 * Home Assistant names the common fields itself and would show the bare key of all others.
 */
const labels: Record<string, TextKey> = {
  areas: 'rooms',
  battery_level: 'batteryLevel',
  device_views: 'deviceViews',
  energy_entity: 'energySensor',
  entities: 'energySensors',
  favorites: 'favorites',
  hidden_areas: 'hiddenRooms',
  hidden_devices: 'hiddenDevices',
  humidity_limit: 'humidityLimit',
  humidity_limits: 'humidityLimits',
  ignored_devices: 'ignoredDevices',
  ignored_domains: 'ignoredDomains',
  light_view: 'lightView',
  max: 'maxDevices',
  meters: 'meters',
  power_entity: 'powerSensor',
  show_attention: 'showAttention',
  view: 'view',
  weather_entity: 'weatherEntity',
  weather_view: 'weatherView',
}

/**
 * The domains that the main control of a device can have.
 */
const deviceDomains: Record<string, TextKey> = {
  alarm_control_panel: 'domainAlarmControlPanel',
  binary_sensor: 'domainBinarySensor',
  button: 'domainButton',
  camera: 'domainCamera',
  climate: 'domainClimate',
  cover: 'domainCover',
  device_tracker: 'domainDeviceTracker',
  event: 'domainEvent',
  fan: 'domainFan',
  humidifier: 'domainHumidifier',
  lawn_mower: 'domainLawnMower',
  light: 'domainLight',
  lock: 'domainLock',
  media_player: 'domainMediaPlayer',
  remote: 'domainRemote',
  sensor: 'domainSensor',
  siren: 'domainSiren',
  switch: 'domainSwitch',
  vacuum: 'domainVacuum',
  valve: 'domainValve',
  water_heater: 'domainWaterHeater',
}

export const findFieldLabel = ({ name }: Field): string | undefined => {
  const key = labels[name]

  return key && t(key)
}

export const createSensorField = (name: string, deviceClass: string, required = true): Field => ({
  name,
  required,
  selector: { entity: { filter: { device_class: deviceClass, domain: 'sensor' } } },
})

export const createMetersField = (deviceClass: string): Field => ({
  name: 'meters',
  selector: { entity: { filter: { device_class: deviceClass, domain: 'sensor' }, multiple: true } },
})

export const areasField: Field = { name: 'areas', selector: { area: { multiple: true } } }

export const batteryLevelField: Field = {
  name: 'battery_level',
  selector: { number: { max: 100, min: 1, mode: 'box', unit_of_measurement: '%' } },
}

export const hiddenDevicesField: Field = {
  name: 'hidden_devices',
  selector: { device: { multiple: true } },
}

export const ignoredDevicesField: Field = {
  name: 'ignored_devices',
  selector: { device: { multiple: true } },
}

export const createIgnoredDomainsField = (): Field => ({
  name: 'ignored_domains',
  selector: {
    select: {
      multiple: true,
      options: Object.entries(deviceDomains).map(([value, key]) => ({ label: t(key), value })),
      sort: true,
    },
  },
})

export const nameField: Field = {
  context: { entity: 'entity' },
  name: 'name',
  selector: { entity_name: {} },
}

export const humidityLimitField: Field = {
  name: 'humidity_limit',
  selector: { number: { max: 100, min: driestLimit, mode: 'box', unit_of_measurement: '%' } },
}

export const createHumidityLimitsField = (): Field => ({
  name: 'humidity_limits',
  selector: {
    object: {
      description_field: 'limit',
      fields: {
        area: { label: t('room'), required: true, selector: { area: {} } },
        limit: {
          label: t('humidityLimit'),
          required: true,
          selector: humidityLimitField.selector,
        },
      },
      label_field: 'area',
      multiple: true,
    },
  },
})

/**
 * There is no field for one name per language, so such a card opens in the YAML editor instead.
 */
export const createConfigForm = (...schema: Field[]): ConfigForm => ({
  assertConfig: ({ name }) => {
    if (name && !isEntityName(name)) {
      throw new Error('name holds one text per language')
    }
  },
  computeLabel: findFieldLabel,
  schema,
})

const createViewSelector = (views: readonly ViewId[]): Field['selector'] => ({
  select: {
    mode: 'dropdown',
    options: views.map(value => ({ label: t(viewTexts[value]), value })),
  },
})

export const createViewField = (name: string, views: readonly ViewId[]): Field => ({
  name,
  selector: createViewSelector(views),
})

export const createWeatherViewField = (name: string, views: readonly HomeWeatherView[]): Field => ({
  name,
  selector: {
    select: {
      mode: 'dropdown',
      options: views.map(value => ({ label: t(weatherViewTexts[value]), value })),
    },
  },
})

const viewKey = 'device_views'

/**
 * Home Assistant shows the bare value of a choice in a row, unless the form translates it.
 */
export const localizeRow = (key: string, { value = '' }: Record<string, string> = {}): string => {
  const view = viewIds.find(id => id === value)

  return key === `${viewKey}.fields.view.overview_label` && view ? t(viewTexts[view]) : ''
}

/**
 * Every row offers all views: Home Assistant cannot fit the options of one field to another.
 */
export const createDeviceViewsField = (): Field => ({
  name: viewKey,
  selector: {
    object: {
      description_field: 'view',
      fields: {
        entity: {
          label: t('device'),
          required: true,
          selector: { entity: { filter: { domain: viewDomains } } },
        },
        view: { label: t('view'), required: true, selector: createViewSelector(viewIds) },
      },
      label_field: 'entity',
      multiple: true,
      translation_key: viewKey,
    },
  },
})
