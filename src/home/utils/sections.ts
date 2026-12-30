import type { LovelaceCardConfig } from 'custom-card-helpers'
import { t } from '../../shared/i18n/i18n'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import { ViewId } from '../../shared/utils/views.types'
import { findForecastTypes, findWeather } from '../../shared/utils/weather'
import type { DeviceViews, HomeContent, HomeWeather, Section } from './home.types'
import { half, pageColumns, wide } from './layout'
import { createLargeTile, createTile, createViewTile, findFeatures } from './tiles'

export const createHeading = (
  heading: string,
  options: Record<string, unknown> = {}
): LovelaceCardConfig => ({
  ...options,
  heading,
  type: 'heading',
})

export const createNavigation = (path: string): { tap_action: Record<string, string> } => ({
  tap_action: { action: 'navigate', navigation_path: `${path}?historyBack=1` },
})

/**
 * Lists the rooms only when some are hidden, so that new rooms appear by themselves.
 */
export const createClimateCard = (
  type: string,
  { climateAreas, config }: HomeContent
): LovelaceCardConfig => ({
  ...(config.hidden_areas?.length && { areas: climateAreas }),
  ...(config.humidity_limits && { humidity_limits: config.humidity_limits }),
  type,
})

export const createAttentionSection = ({ config }: HomeContent): Section => {
  const {
    battery_level: level,
    hidden_devices: hiddenDevices,
    humidity_limits: limits,
    ignored_devices: ignoredDevices,
    ignored_domains: ignoredDomains,
  } = config

  return {
    cards: [
      {
        ...(level && { battery_level: level }),
        ...(hiddenDevices?.length && { hidden_devices: hiddenDevices }),
        ...(limits && { humidity_limits: limits }),
        ...(ignoredDevices?.length && { ignored_devices: ignoredDevices }),
        ...(ignoredDomains?.length && { ignored_domains: ignoredDomains }),
        type: 'custom:porcelain-attention',
      },
    ],
    column_span: pageColumns,
    type: 'grid',
  }
}

/**
 * Large tiles, as high as two rows of a room. Three and more stand in rows of four on a wide page,
 * where the first ones fill what is left of the last row. A dial stays in its room, here such a lamp
 * keeps its switch.
 */
export const createFavoritesSection = (
  { favorites, hass }: HomeContent,
  views: DeviceViews
): Section => {
  const columns = favorites.length > 2 ? 2 : 1
  const perRow = 2 * columns
  const wides = (perRow - (favorites.length % perRow)) % perRow

  return {
    cards: [
      createHeading(t('favorites')),
      ...favorites.map((id, index) => {
        const width = index < wides ? wide : half

        return views.get(id) === ViewId.Slider
          ? createViewTile(hass, id, ViewId.Slider, width)
          : createLargeTile(hass, id, width)
      }),
    ],
    column_span: columns,
    row_span: Math.ceil(favorites.length / perRow),
    type: 'grid',
  }
}

/**
 * A forecast is about as high as the favorites and two rows of rooms together.
 */
const forecastRows = 3

/**
 * The screen from which the weather stands beside the favorites instead of above them.
 */
const besideFrom = 768

/**
 * On a phone the weather stands above the favorites, on a wider page beside them. Home Assistant
 * places sections in their order alone, so each place has a section of its own, and a screen shows
 * one of the two. Without favorites there is nothing to stand beside, and one section is enough.
 */
export const createWeather = (
  { config, hass }: HomeContent,
  hasFavorites: boolean
): HomeWeather => {
  const { weather_entity: chosen, weather_view: view = 'auto' } = config
  const entity = findWeather(hass, chosen)
  const none = { above: [], badges: [], beside: [] }

  if (!entity || view === 'off') {
    return none
  }

  if (view === 'badge') {
    return { ...none, badges: [{ entity, type: 'custom:porcelain-weather-badge' }] }
  }

  const hasForecast = findForecastTypes(hass.states[entity]).length > 0

  const section: Section = {
    cards: [
      createHeading(t('weather')),
      { entity, type: 'custom:porcelain-weather', ...(view !== 'auto' && { view }) },
    ],
    ...(hasForecast && { row_span: forecastRows }),
    type: 'grid',
  }

  const showOn = (query: string): Section => ({
    ...section,
    visibility: [{ condition: 'screen', media_query: query }],
  })

  return hasFavorites
    ? {
        above: [showOn(`(max-width: ${besideFrom - 1}px)`)],
        badges: [],
        beside: [showOn(`(min-width: ${besideFrom}px)`)],
      }
    : { ...none, beside: [section] }
}

const pickMeters = (ids: string[]): { entity?: string; meters?: string[] } =>
  ids.length === 1 ? { entity: ids[0] } : { meters: ids }

/**
 * Power, energy and climate side by side, as far as the home has them.
 */
export const createFiguresSections = (content: HomeContent): Section[] => {
  const { energy, power } = content.meters
  const link = content.energyTab && { navigation_path: content.energyTab.path }
  const hasClimate = content.climateAreas.length > 0

  const cards = [
    ...(power ? [{ ...pickMeters(power), ...link, type: 'custom:porcelain-power' }] : []),
    ...(energy ? [{ ...pickMeters(energy), ...link, type: 'custom:porcelain-energy' }] : []),
    ...(hasClimate ? [createClimateCard('custom:porcelain-rooms', content)] : []),
  ]

  if (cards.length === 0) {
    return []
  }

  const energyTitle = hasClimate ? 'energyAndClimate' : 'energy'

  return [
    {
      cards: [createHeading(t(power || energy ? energyTitle : 'climate')), ...cards],
      column_span: cards.length,
      type: 'grid',
    },
  ]
}

/**
 * What changes the climate of a room, shown beside its readings.
 */
export const createAirSection = (hass: Hass, entities: HassRegistryEntity[]): Section => ({
  cards: [
    createHeading(t('air')),
    ...entities.map(({ entity_id: id }) =>
      createTile(hass, id, wide, {
        features: findFeatures(hass, id),
        name: [{ type: 'area' }, { type: 'device' }],
      })
    ),
  ],
  type: 'grid',
})

/**
 * The Energy view: power now, the chosen period, who used it and what always runs.
 */
export const createEnergySections = ({ energyTab, meters: { power } }: HomeContent): Section[] => {
  const createSection = (
    title: string,
    card: LovelaceCardConfig,
    options: Partial<Section> = {},
    heading: Record<string, unknown> = {}
  ): Section => ({
    ...options,
    cards: [{ name: title, plain: true, ...heading, type: 'custom:porcelain-heading' }, card],
    type: 'grid',
  })

  const createRanking = (title: string, by: string): Section =>
    createSection(title, { by, type: 'custom:porcelain-ranking' }, {}, { period: true })

  return [
    ...(power
      ? [
          createSection(t('nowTitle'), {
            ...pickMeters(power),
            hours_to_show: 24,
            show_figures: true,
            type: 'custom:porcelain-power',
          }),
        ]
      : []),
    createSection(t('used'), { type: 'custom:porcelain-usage' }, { column_span: 2 }),
    ...(energyTab?.hasUsers
      ? [createRanking(t('rooms'), 'room'), createRanking(t('biggestUsers'), 'device')]
      : []),
    createSection(t('alwaysRunning'), { type: 'custom:porcelain-standby' }),
  ]
}
