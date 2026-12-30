import { t } from '../i18n/i18n'
import type { TextKey } from '../i18n/i18n.types'
import type { ConfigForm, Field } from './editor.types'
import { isEntityName } from './format'
import { driestLimit } from './humidity'

/**
 * Home Assistant names the common fields itself and would show the bare key of all others.
 */
const labels: Record<string, TextKey> = {
  areas: 'rooms',
  battery_level: 'batteryLevel',
  energy_entity: 'energySensor',
  entities: 'energySensors',
  favorites: 'favorites',
  hidden_areas: 'hiddenRooms',
  hidden_devices: 'hiddenDevices',
  humidity_limit: 'humidityLimit',
  humidity_limits: 'humidityLimits',
  lamp: 'dialLamp',
  max: 'maxDevices',
  meters: 'meters',
  power_entity: 'powerSensor',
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
