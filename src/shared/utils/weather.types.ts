export type ForecastType = 'daily' | 'hourly'

/**
 * One hour or day of a forecast. Only the time is certain, a provider leaves out what it lacks.
 */
export interface Forecast {
  condition?: string
  datetime: string
  precipitation?: number | null
  temperature?: number | null
  templow?: number | null
}

export interface ForecastMessage {
  forecast: Forecast[] | null
  type: ForecastType
}

/**
 * The views of the weather card. Home knows a badge and nothing at all besides.
 */
export const weatherViews = ['auto', 'today', 'week'] as const

export const homeWeatherViews = [...weatherViews, 'badge', 'off'] as const

export type WeatherView = (typeof weatherViews)[number]

export type HomeWeatherView = (typeof homeWeatherViews)[number]
