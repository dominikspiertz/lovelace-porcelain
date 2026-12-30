import { faker } from '@faker-js/faker'
import { capitalize } from 'es-toolkit'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { Hass } from '../hass.types'
import type { TestEntityInput } from './hass.fixtures.types'

/**
 * Home Assistant's own English texts that the cards show.
 */
const texts: Record<string, string> = {
  'component.sensor.entity_component.battery.name': 'Battery',
  'component.sensor.entity_component.humidity.name': 'Humidity',
  'component.sensor.entity_component.temperature.name': 'Temperature',
  'ui.card.common.entity_not_found': 'Entity not found',
  'ui.components.history_charts.error': 'Unable to load history',
}

/**
 * Writes a number with its unit and any other state as a word, as Home Assistant does in English.
 */
const formatEntityStateToParts: Hass['formatEntityStateToParts'] = ({ attributes, state }) => {
  const { unit_of_measurement: unit } = attributes

  if (Number.isNaN(Number(state))) {
    return [{ type: 'value', value: capitalize(state) }]
  }

  return [
    { type: 'value', value: state },
    ...(unit && unit !== '%' ? [{ type: 'literal', value: ' ' }] : []),
    ...(unit ? [{ type: 'unit', value: unit }] : []),
  ]
}

/**
 * An empty home whose server answers nothing: a test says what the home has and what it answers.
 */
export const createTestHass = (overrides: Partial<Hass> = {}): Hass => {
  const defaults: Hass = {
    areas: {},
    callService: async () => await Promise.resolve(),
    // biome-ignore lint/style/useNamingConvention: The name comes from Home Assistant.
    callWS: async ({ type }) => await Promise.reject(new Error(`No answer for ${type}`)),
    config: { currency: 'EUR', state: 'RUNNING', time_zone: 'Europe/Berlin' },
    connection: {
      subscribeMessage: async () => await Promise.reject(new Error('No forecast')),
    },
    devices: {},
    entities: {},
    formatEntityName: ({ attributes }) => attributes.friendly_name ?? '',
    formatEntityState: entity =>
      formatEntityStateToParts(entity)
        .map(({ value }) => value)
        .join(''),
    formatEntityStateToParts,
    locale: { first_weekday: 'monday', language: 'en', time_format: '24', time_zone: 'server' },
    localize: key => texts[key] ?? '',
    panels: {},
    states: {},
  }

  return { ...defaults, ...overrides }
}

export const createTestEntity = ({
  attributes = {},
  ...overrides
}: TestEntityInput): HassEntityState => {
  const { friendly_name: name = faker.commerce.product() } = attributes
  const changedAt = faker.date.recent().toISOString()

  const defaults: Pick<HassEntityState, 'context' | 'last_changed' | 'last_updated'> = {
    context: { id: faker.string.ulid(), parent_id: null, user_id: null },
    last_changed: changedAt,
    last_updated: changedAt,
  }

  return { ...defaults, ...overrides, attributes: { ...attributes, friendly_name: name } }
}
