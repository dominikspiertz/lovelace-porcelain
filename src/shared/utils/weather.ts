import { computeDomain } from 'custom-card-helpers'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TextKey } from '../i18n/i18n.types'
import type { Hass } from './hass.types'
import type { ForecastType, HomeWeatherView } from './weather.types'

/**
 * The bits in which Home Assistant says which forecasts an entity has. A forecast for every half
 * day is not one of them that a card of Porcelain shows.
 */
const forecastFeatures: Record<ForecastType, number> = { daily: 1, hourly: 2 }

export const weatherViewTexts: Record<HomeWeatherView, TextKey> = {
  auto: 'viewAuto',
  badge: 'viewBadge',
  off: 'viewOff',
  today: 'today',
  week: 'week',
}

export const findForecastTypes = (entity: HassEntityState | undefined): ForecastType[] => {
  const features = entity?.attributes.supported_features ?? 0

  return (['daily', 'hourly'] as const).filter(
    // biome-ignore lint/suspicious/noBitwiseOperators: Home Assistant hands over features as bits.
    type => features & forecastFeatures[type]
  )
}

/**
 * The chosen entity, otherwise the first one of the home that is not hidden. Nothing for a chosen
 * one that does not exist.
 */
export const findWeather = ({ entities, states }: Hass, chosen?: string): string | undefined => {
  if (chosen) {
    return states[chosen] ? chosen : undefined
  }

  return Object.keys(states)
    .filter(id => computeDomain(id) === 'weather' && !entities[id]?.hidden)
    .sort((a, b) => a.localeCompare(b))[0]
}
