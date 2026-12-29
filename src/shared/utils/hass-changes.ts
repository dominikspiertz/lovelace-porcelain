import type { Hass } from './hass.types'

export const hasSameRegistry = (previous: Hass, next: Hass): boolean =>
  previous.areas === next.areas &&
  previous.devices === next.devices &&
  previous.entities === next.entities

/**
 * An entity can get its first state some time after it was registered.
 */
export const hasSameHome = (previous: Hass, next: Hass): boolean =>
  hasSameRegistry(previous, next) &&
  Object.keys(previous.states).length === Object.keys(next.states).length

/**
 * Home Assistant replaces its functions when a language or a number format has been loaded.
 */
export const hasSameLanguage = (previous: Hass, next: Hass): boolean =>
  previous.locale === next.locale &&
  previous.formatEntityName === next.formatEntityName &&
  previous.formatEntityState === next.formatEntityState
