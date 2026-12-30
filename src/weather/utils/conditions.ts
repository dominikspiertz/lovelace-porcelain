import type { IconName } from '../../shared/icons/icons.types'

const conditionIcons: Record<string, IconName> = {
  'clear-night': 'night',
  cloudy: 'cloudy',
  exceptional: 'exceptional',
  fog: 'fog',
  hail: 'hail',
  lightning: 'lightning',
  'lightning-rainy': 'thunderstorm',
  partlycloudy: 'partly',
  pouring: 'pouring',
  rainy: 'rainy',
  snowy: 'snowy',
  'snowy-rainy': 'sleet',
  sunny: 'sunny',
  windy: 'windy',
  'windy-variant': 'gusty',
}

/**
 * Nothing for a state that is no weather, such as `unavailable`.
 */
export const findConditionIcon = (condition: string | undefined): IconName | undefined =>
  conditionIcons[condition ?? '']
