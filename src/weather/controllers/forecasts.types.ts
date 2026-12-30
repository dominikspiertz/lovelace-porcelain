import type { Hass } from '../../shared/utils/hass.types'
import type { ForecastType } from '../../shared/utils/weather.types'

export interface ForecastTarget {
  connection: Hass['connection']
  entity: string
  types: ForecastType[]
}
