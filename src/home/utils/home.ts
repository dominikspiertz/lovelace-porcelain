import { computeDomain } from 'custom-card-helpers'
import { t } from '../../shared/i18n/i18n'
import { iconPrefix } from '../../shared/icons/icons'
import type { Hass } from '../../shared/utils/hass.types'
import { findClimateRooms } from '../../shared/utils/rooms'
import { groupControlsByArea } from './controls'
import type { HomeChoice, HomeConfig, HomeContent, Section, View } from './home.types'
import { pageColumns } from './layout'
import { createRoomSections } from './room-sections'
import {
  createAirSection,
  createAttentionSection,
  createClimateCard,
  createEnergySections,
  createFavoritesSection,
  createFiguresSections,
  createHeading,
  createNavigation,
  createWeather,
} from './sections'
import { findDeviceViews } from './views'

export const energyPath = 'energy'

const airDomains = new Set(['climate', 'fan', 'humidifier'])

const createHomeView = (content: HomeContent): View => {
  const { config, energyTab, favorites, hass, meters, rooms } = content
  const views = findDeviceViews(content)
  const favoriteSections = favorites.length > 0 ? [createFavoritesSection(content, views)] : []

  const emptySection: Section = {
    cards: [{ content: t('noControls'), type: 'markdown' }],
    type: 'grid',
  }

  // A badge shows one sensor, so there is none for the sum of several.
  const [badgeMeter, ...otherMeters] = meters.power ?? []
  const hasBadge = !!badgeMeter && otherMeters.length === 0
  const weather = createWeather(content, favorites.length > 0)

  const powerBadge = {
    ...(!!hass.panels.energy && createNavigation('/energy')),
    ...(energyTab && {
      tap_action: { action: 'navigate', navigation_path: energyTab.path },
    }),
    entity: badgeMeter,
    icon: `${iconPrefix}bolt`,
    type: 'entity',
  }

  const badges = [...weather.badges, ...(hasBadge ? [powerBadge] : [])]

  return {
    ...(badges.length > 0 && { badges }),
    dense_section_placement: true,
    header: { card: { type: 'custom:porcelain-greeting' }, layout: 'responsive' },
    max_columns: pageColumns,
    path: 'home',
    sections: [
      ...(config.show_attention === false ? [] : [createAttentionSection(content)]),
      ...weather.above,
      ...favoriteSections,
      ...weather.beside,
      ...(rooms.length > 0
        ? createRoomSections(content, views, [...favoriteSections, ...weather.beside])
        : [emptySection]),
      ...createFiguresSections(content),
    ],
    title: t('home'),
    type: 'sections',
  }
}

const createClimateView = (content: HomeContent): View => {
  const air = content.rooms
    .flatMap(({ entities }) => entities)
    .filter(({ entity_id: id }) => airDomains.has(computeDomain(id)))

  return {
    dense_section_placement: true,
    max_columns: pageColumns,
    path: 'climate',
    sections: [
      {
        cards: [createHeading(t('nowTitle')), createClimateCard('custom:porcelain-rooms', content)],
        type: 'grid',
      },
      {
        // On a wide screen the other sections share the column beside it, on a tablet the row above.
        ...(air.length > 0 && { row_span: 2 }),
        cards: [
          createHeading(t('history')),
          createClimateCard('custom:porcelain-climate', content),
        ],
        column_span: 2,
        type: 'grid',
      },
      ...(air.length > 0 ? [createAirSection(content.hass, air)] : []),
    ],
    title: t('climate'),
    type: 'sections',
  }
}

const createEnergyView = (content: HomeContent): View => ({
  dense_section_placement: true,
  max_columns: pageColumns,
  path: energyPath,
  sections: createEnergySections(content),
  title: t('energy'),
  type: 'sections',
})

/**
 * Builds a plain dashboard out of what the home has. Whoever takes control of it gets ordinary
 * sections and cards.
 */
export const buildHome = (
  hass: Hass,
  config: HomeConfig,
  { energyTab, favorites, meters }: HomeChoice
): { views: View[] } => {
  const isShown = (areaId: string): boolean => !config.hidden_areas?.includes(areaId)
  const controls = groupControlsByArea(hass, config.hidden_devices)

  const content: HomeContent = {
    climateAreas: findClimateRooms(hass)
      .map(({ id }) => id)
      .filter(isShown),
    config,
    energyTab,
    favorites: favorites.filter(id => hass.states[id]),
    hass,
    meters,
    // In the order of Home Assistant. What has no room comes last.
    rooms: [...Object.values(hass.areas), { area_id: '', name: t('noRoom') }]
      .filter(({ area_id: areaId }) => isShown(areaId) && controls.has(areaId))
      .map(({ area_id: areaId, name }) => ({
        areaId,
        entities: controls.get(areaId) ?? [],
        name,
      })),
  }

  return {
    views: [
      createHomeView(content),
      ...(content.climateAreas.length > 0 ? [createClimateView(content)] : []),
      ...(energyTab ? [createEnergyView(content)] : []),
    ],
  }
}
