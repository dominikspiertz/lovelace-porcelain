import { computeDomain } from 'custom-card-helpers'
import type { Hass } from '../utils/hass.types'
import type { IconName } from './icons.types'

/**
 * Home Assistant's own icons that show the same thing as one of these.
 */
const equivalents: [pattern: RegExp, name: IconName][] = [
  [/battery/u, 'battery'],
  [/blender/u, 'blender'],
  [/^mdi:(?:blinds|curtains|roller-shade|window-shutter)/u, 'blind'],
  [/water-boiler/u, 'boiler'],
  [/^mdi:(?:flash|lightning-bolt)(?:-outline)?$/u, 'bolt'],
  [/^mdi:(?:ceiling-light|(?:desk-|floor-)?lamp)|light-?bulb/u, 'bulb'],
  [/desktop|laptop|monitor/u, 'computer'],
  [/^mdi:water(?:-percent|-outline)?$/u, 'drop'],
  [/^mdi:(?:ceiling-)?fan$/u, 'fan'],
  [/kettle/u, 'kettle'],
  [/string-lights/u, 'lights'],
  [/robot-mower/u, 'mower'],
  [/power-(?:plug|socket)/u, 'plug'],
  [/faucet|water-pump/u, 'tap'],
  [/thermometer|thermostat|radiator/u, 'thermometer'],
  [/toaster/u, 'toaster'],
  [/robot-vacuum/u, 'vacuum'],
]

/**
 * A lock is a key: a drawn padlock would have to be open or closed, and this one never changes.
 */
const domainIcons: Record<string, IconName> = {
  climate: 'thermometer',
  fan: 'fan',
  humidifier: 'drop',
  input_boolean: 'plug',
  lawn_mower: 'mower',
  light: 'bulb',
  lock: 'key',
  switch: 'plug',
  vacuum: 'vacuum',
  valve: 'tap',
  water_heater: 'boiler',
}

const classIcons: Record<string, IconName> = {
  battery: 'battery',
  blind: 'blind',
  curtain: 'blind',
  humidity: 'drop',
  power: 'bolt',
  shade: 'blind',
  shutter: 'blind',
  temperature: 'thermometer',
}

/**
 * The body, then the parts that stick out of it, such as a spout or a cord. Every body starts at x 3
 * and stands between y 4 and y 20. A round one reaches 0.4 further, otherwise it looks smaller.
 */
export const iconShapes = {
  battery: {
    body: 'M5 6h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
    parts: 'M6.5 4h3',
  },
  blender: {
    body: 'M3 4h11l-1.6 10.5L14 20H3l1.6-5.5Z',
    parts: 'M4.6 14.5h7.8M13.7 6h3v5.5h-3.8M8.5 17.2v.01',
  },
  blind: {
    body: 'M3 4h16v11H3Z',
    parts: 'M3 7.7h16M3 11.3h16M14.5 15v3.6M14.5 20v.01',
  },
  boiler: {
    body: 'M5 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
    parts: 'M9 8c1.5 2 2.6 3.4 2.6 4.9a2.6 2.6 0 0 1-5.2 0C6.4 11.4 7.5 10 9 8ZM6.5 20v2M11.5 20v2',
  },
  bolt: {
    body: 'M11.5 4 3 13.5h5.5L7.5 20 16 10.5h-5.5Z',
    parts: '',
  },
  bulb: {
    body: 'M8.6 3.6a6 6 0 0 0-3.5 10.9v2h7v-2a6 6 0 0 0-3.5-10.9Z',
    parts: 'M6.1 20h5',
  },
  cloudy: {
    body: 'M7 18a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: '',
  },
  computer: {
    body: 'M3 4h16v11.5H3Z',
    parts: 'M11 15.5V20M7.5 20h7',
  },
  drop: {
    body: 'M9.1 3.6c3.6 4.2 6.5 7 6.5 10.3a6.5 6.5 0 0 1-13 0c0-3.3 2.9-6.1 6.5-10.3Z',
    parts: '',
  },
  exceptional: {
    body: 'M11 4 19.4 19H2.6Z',
    parts: 'M11 9.5v4.5M11 16.5v.01',
  },
  fan: {
    body: 'M11 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8Z',
    parts:
      'M11 10.4C8.2 9.6 8.6 6.4 11 6.4S13.6 9.2 11 10.4M12.4 12.8c.7-2.8 3.6-2.1 3.5.3s-2.9 1.8-3.5-.3M9.6 12.8c-2 2-4.3 0-3.1-2s3.5-.7 3.1 2M11 12v.01',
  },
  fog: {
    body: 'M7 13a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M3 16.5h16M5 20h12',
  },
  gusty: {
    body: 'M7 12.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M3 16h12.5a1.6 1.6 0 1 0-1.6-1.6M3 19.5h7',
  },
  hail: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M7.5 19v.01M11 20.5v.01M14.5 19v.01',
  },
  kettle: {
    body: 'M3 20h12L13.7 8.5a4.7 4.5 0 0 0-9.4 0Z',
    parts: 'M4.3 8.5h9.4M9 4V2.3M3.9 12 .8 9M14 10.5c5-.5 5.5 6.5 .8 7',
  },
  key: {
    body: 'M7.6 7.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Z',
    parts: 'M12.2 12H21v3.5M17.5 12v2.5M7.6 12v.01',
  },
  lightning: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M12 13l-2.5 4h3L10 21',
  },
  lights: {
    body: 'M5 9.5a2.2 3.2 0 1 0 0 6.4 2.2 3.2 0 1 0 0-6.4ZM11 13.6a2.2 3.2 0 1 0 0 6.4 2.2 3.2 0 1 0 0-6.4ZM17 9.5a2.2 3.2 0 1 0 0 6.4 2.2 3.2 0 1 0 0-6.4Z',
    parts: 'M1.5 4.5c5 4 14 4 19 0M5 6.5v3M11 7.5v6.1M17 6.5v3',
  },
  mower: {
    body: 'M3 17.5v-3a5 5 0 0 1 5-5h7l4 5v3Z',
    parts: 'M7 15.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM15 9.5 18.5 5H21M17.2 17.5V20',
  },
  night: {
    body: 'M9.6 4a8 8 0 1 0 9.4 11.1A7.4 7.4 0 0 1 9.6 4Z',
    parts: '',
  },
  partly: {
    body: 'M9 19a3.6 3.6 0 0 1-.3-7.2 4.9 4.9 0 0 1 9.4 1.1 3.05 3.05 0 0 1-.4 6.1Z',
    parts:
      'M7.2 10.9A3.4 3.4 0 1 1 12 7M8 2.2v1.3M2.2 8h1.3M3.9 3.9l.9.9M12.1 3.9l-.9.9M3.9 12.1l.9-.9',
  },
  plug: {
    body: 'M3 9h11v3a5.5 5.5 0 0 1-11 0Z',
    parts: 'M6 9V4M11 9V4M8.5 17.5V20',
  },
  pouring: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M7 18l-1.2 3.5M10.3 18l-1.2 3.5M13.6 18l-1.2 3.5M16.9 18l-1.2 3.5',
  },
  rainy: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M8 18l-.9 2.6M12 18l-.9 2.6M16 18l-.9 2.6',
  },
  sleet: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M8 18l-.9 2.6M12 19.5v.01M16 18l-.9 2.6',
  },
  snowy: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M7.5 18.5v.01M11 18.5v.01M14.5 18.5v.01M9.25 21v.01M12.75 21v.01',
  },
  sunny: {
    body: 'M11 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z',
    parts:
      'M11 2.5v2M11 19.5v2M1.5 12h2M18.5 12h2M4.3 5.3l1.4 1.4M16.3 17.3l1.4 1.4M4.3 18.7l1.4-1.4M16.3 6.7l1.4-1.4',
  },
  tap: {
    body: 'M3 9h9a5 5 0 0 1 5 5v1h-4.5v-1.5H3Z',
    parts: 'M8 9V5M5 5h6M14.75 18v1.5',
  },
  thermometer: {
    body: 'M4.2 13.2V6A2.4 2.4 0 0 1 9 6v7.2a4 4 0 1 1-4.8 0Z',
    parts: 'M6.6 9v7.4M12.5 6h3M12.5 9.5h2',
  },
  thunderstorm: {
    body: 'M7 15.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.5 6.8Z',
    parts: 'M12 13l-2.5 4h3L10 21M6.5 18l-.9 2.6M17 18l-.9 2.6',
  },
  toaster: {
    body: 'M3 12a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6.5H3Z',
    parts: 'M7 8V4h8v4M15.8 12v3M6 18.5V20M16 18.5V20',
  },
  vacuum: {
    body: 'M11 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8Z',
    parts: 'M3.2 9c4.3-2.3 11.3-2.3 15.6 0M11 12.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  },
  windy: {
    body: 'M3 8h9.5a2 2 0 1 0-2-2',
    parts: 'M3 12h13.5a2.25 2.25 0 1 1-2.25 2.25M3 16h7a2 2 0 1 1-2 2',
  },
}

export const isIconName = (name: string): name is IconName => Object.hasOwn(iconShapes, name)

/**
 * How Home Assistant's own cards refer to a drawing: `porcelain:kettle`.
 */
export const iconPrefix = 'porcelain:'

/**
 * The drawing that fits an entity. An icon somebody chose is only replaced by one that shows the
 * same. The one chosen in the settings of the entity counts before the one it came with.
 */
export const findDrawing = ({ entities, states }: Hass, entityId: string): IconName | undefined => {
  const attributes = states[entityId]?.attributes
  const icon = entities[entityId]?.icon ?? attributes?.icon

  return icon
    ? equivalents.find(([pattern]) => pattern.test(icon))?.[1]
    : (domainIcons[computeDomain(entityId)] ?? classIcons[attributes?.device_class ?? ''])
}
