import { t } from '../../shared/i18n/i18n'
import type { Hass } from '../../shared/utils/hass.types'
import { findViews, viewTexts } from '../../shared/utils/views'

/**
 * What the card picker offers for an entity: a Porcelain tile in every view the entity can be shown
 * in. Nothing for an entity without views, so that the picker stays quiet.
 */
export const suggestTiles = (hass: Hass, entityId: string): CardSuggestion[] | null => {
  const views = findViews(entityId, hass.states[entityId])

  const suggestions = views.map(view => ({
    config: { entity: entityId, type: 'custom:porcelain-tile', view },
    // A single one needs no name beside that of the card.
    ...(views.length > 1 && { label: t(viewTexts[view]) }),
  }))

  return suggestions.length > 0 ? suggestions : null
}
