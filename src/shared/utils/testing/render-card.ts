import type { Card } from '../../components/Card/Card'
import type { Hass } from '../hass.types'

/**
 * Testing Library's `render` for a card: hands it over in the order in which Home Assistant does.
 */
export const renderCard = async (card: Card, config: object, hass: Hass): Promise<void> => {
  card.setConfig(config)
  card.hass = hass
  document.body.append(card)
  await card.updateComplete
}
