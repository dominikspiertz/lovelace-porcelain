import { z } from 'zod/mini'
import {
  areaIds,
  batteryLevel,
  entityId,
  hiddenDevices,
  humidityLimits,
  ignored,
  view,
} from '../../shared/utils/schemas'
import { homeWeatherViews } from '../../shared/utils/weather.types'

export const homeSchema = z.object({
  battery_level: z.optional(batteryLevel),
  device_views: z.optional(z.array(z.object({ entity: entityId(), view }))),
  energy_entity: z.optional(entityId('sensor')),
  favorites: z.optional(z.array(entityId())),
  hidden_areas: areaIds,
  hidden_devices: z.optional(hiddenDevices),
  humidity_limits: z.optional(humidityLimits),
  ignored_devices: z.optional(ignored),
  ignored_domains: z.optional(ignored),
  lamp: z.optional(entityId('light')),
  light_view: z.optional(view),
  power_entity: z.optional(entityId('sensor')),
  show_attention: z.optional(z.boolean()),
  weather_entity: z.optional(entityId('weather')),
  weather_view: z.optional(z.enum(homeWeatherViews)),
})
