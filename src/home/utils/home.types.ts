import type { LovelaceCardConfig } from 'custom-card-helpers'
import type { z } from 'zod/mini'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import type { ViewId } from '../../shared/utils/views.types'
import type { homeSchema } from './home.schema'

export type HomeConfig = z.output<typeof homeSchema>

export type DeviceView = NonNullable<HomeConfig['device_views']>[number]

export interface Section {
  cards: LovelaceCardConfig[]
  column_span?: number
  row_span?: number
  type: 'grid'
  visibility?: { condition: 'screen'; media_query: string }[]
}

export interface View {
  badges?: LovelaceCardConfig[]
  dense_section_placement: boolean
  header?: { card: LovelaceCardConfig; layout: string }
  max_columns: number
  path: string
  sections: Section[]
  title: string
  type: 'sections'
}

/**
 * Where Home shows the weather: a section above or beside the favorites, or a badge.
 */
export interface HomeWeather {
  above: Section[]
  badges: LovelaceCardConfig[]
  beside: Section[]
}

/**
 * The sensors that measure what the home uses: one for all of it, or several that add up.
 */
export interface Meters {
  energy?: string[]
  power?: string[]
}

export interface RoomPage {
  areaId: string
  entities: HassRegistryEntity[]
  name: string
}

/**
 * What Home shows of everything that could be shown, chosen by its owner or by Home Assistant.
 */
export interface EnergyTab {
  /**
   * Rooms and biggest users need devices or several meters.
   */
  hasUsers: boolean
  path: string
}

export interface HomeChoice {
  /**
   * Set when the energy settings have a meter.
   */
  energyTab?: EnergyTab
  favorites: string[]
  meters: Meters
}

export interface RoomSectionOptions {
  columns: number
  views: DeviceViews
}

/**
 * The view of every control and favorite by its entity id.
 */
export type DeviceViews = Map<string, ViewId>

/**
 * What the home has and its owner wants to see.
 */
export interface HomeContent extends HomeChoice {
  climateAreas: string[]
  config: HomeConfig
  hass: Hass
  rooms: RoomPage[]
}
