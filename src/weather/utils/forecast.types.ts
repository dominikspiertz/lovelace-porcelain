import type { Forecast } from '../../shared/utils/weather.types'

/**
 * One column of the next hours. The first one is now, with the current weather.
 */
export interface Hour {
  condition?: string
  isNow: boolean
  precipitation?: number
  temperature?: number
  time: number
}

export interface Day {
  forecast: Forecast
  high?: number
  isToday: boolean
  low?: number
  precipitation?: number
  time: number
}

export interface Range {
  high: number
  low: number
}

export interface RainOutlook {
  text: 'rainAtLeast' | 'rainFrom' | 'rainNone' | 'rainUntil' | 'rainUntilThenDry'
  time: number
}
