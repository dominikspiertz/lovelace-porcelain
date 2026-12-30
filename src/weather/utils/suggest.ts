import { computeDomain } from 'custom-card-helpers'
import { t } from '../../shared/i18n/i18n'
import type { Hass } from '../../shared/utils/hass.types'
import { findForecastTypes, weatherViewTexts } from '../../shared/utils/weather'

/**
 * What the card picker offers for a weather entity: today, and the week where it has one.
 */
export const suggestWeather = (hass: Hass, entityId: string): CardSuggestion[] | null => {
  if (computeDomain(entityId) !== 'weather') {
    return null
  }

  const hasWeek = findForecastTypes(hass.states[entityId]).includes('daily')
  const config = { entity: entityId, type: 'custom:porcelain-weather' }

  return hasWeek
    ? (['today', 'week'] as const).map(view => ({
        config: { ...config, view },
        label: t(weatherViewTexts[view]),
      }))
    : [{ config }]
}
