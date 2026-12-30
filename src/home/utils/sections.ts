import type { LovelaceCardConfig } from 'custom-card-helpers'
import { computeDomain } from 'custom-card-helpers'
import { partition } from 'es-toolkit'
import { t } from '../../shared/i18n/i18n'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import { LightModeId } from '../../shared/utils/light-modes.types'
import type { HomeContent, RoomPage, RoomSectionOptions, Section } from './home.types'
import { countColumns, dialRows, half, maxTiles, pageColumns, wide, widenRooms } from './layout'
import {
  createDeviceName,
  createLargeTile,
  createRoomTiles,
  createTile,
  findFeatures,
  hasLightMode,
} from './tiles'

/**
 * Beside the tall dial there is room for one more row of tiles.
 */
const tilesBesideDial = 2

const createRoomSection = (
  hass: Hass,
  { areaId, entities, name }: RoomPage,
  { columns, lamp }: RoomSectionOptions
): Section => {
  const [[dial], others] = partition(entities, ({ entity_id: id }) => id === lamp)
  const shownControls = others.slice(0, dial ? tilesBesideDial : maxTiles)
  const hiddenCount = others.length - shownControls.length
  // Home Assistant's own page of the room shows everything in it.
  const page = areaId ? `areas-${areaId}` : 'other-devices'
  const navigation = !!hass.panels.home && createNavigation(`/home/${page}`)
  const badge = { ...navigation, text: `+${hiddenCount}`, type: 'button' }

  return {
    ...(columns > 1 && { column_span: columns }),
    ...(dial && { row_span: dialRows }),
    cards: [
      createHeading(name, { ...navigation, ...(hiddenCount > 0 && { badges: [badge] }) }),
      ...(dial ? [{ entity: dial.entity_id, type: 'custom:porcelain-dial' }] : []),
      ...(dial
        ? shownControls.map(({ entity_id: id }) =>
            createTile(
              hass,
              id,
              shownControls.length === 1 ? wide : half,
              createDeviceName(hass, id)
            )
          )
        : createRoomTiles(hass, shownControls, columns)),
    ],
    type: 'grid',
  }
}

/**
 * The lamp of the choice, otherwise the first favorite or first lamp that can change its color or
 * warmth.
 */
const findDialLamp = ({ config, favorites, hass, rooms }: HomeContent): string | undefined => {
  const controls = rooms.flatMap(({ entities }) => entities.map(({ entity_id: id }) => id))

  return (
    config.lamp ??
    [...favorites, ...controls].find(
      id =>
        computeDomain(id) === 'light' &&
        controls.includes(id) &&
        (hasLightMode(hass, id, LightModeId.Color) || hasLightMode(hass, id, LightModeId.Warmth))
    )
  )
}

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
 * where the first ones fill what is left of the last row.
 */
export const createFavoritesSection = ({ favorites, hass }: HomeContent): Section => {
  const columns = favorites.length > 2 ? 2 : 1
  const perRow = 2 * columns
  const wides = (perRow - (favorites.length % perRow)) % perRow

  return {
    cards: [
      createHeading(t('favorites')),
      ...favorites.map((id, index) => createLargeTile(hass, id, index < wides ? wide : half)),
    ],
    column_span: columns,
    row_span: Math.ceil(favorites.length / perRow),
    type: 'grid',
  }
}

/**
 * The room with the dial comes first: beside it two columns stay free for the others. The rest keep
 * the order of Home Assistant.
 */
export const createRoomSections = (content: HomeContent, before: Section[]): Section[] => {
  const { hass, rooms } = content
  const lamp = findDialLamp(content)

  const [dialRooms, others] = partition(rooms, ({ entities }) =>
    entities.some(({ entity_id: id }) => id === lamp)
  )

  const dialSections = dialRooms.map(room => createRoomSection(hass, room, { columns: 1, lamp }))

  const widths = widenRooms(
    [...before, ...dialSections].map(({ column_span: columns = 1, row_span: rows = 1 }) => ({
      columns,
      rows,
    })),
    others.map(({ entities }) => entities.length)
  )

  return [
    ...dialSections,
    ...others.map((room, index) =>
      createRoomSection(hass, room, {
        columns: widths[index] ?? countColumns(room.entities.length),
      })
    ),
  ]
}

const pickMeters = (ids: string[]): { entity?: string; meters?: string[] } =>
  ids.length === 1 ? { entity: ids[0] } : { meters: ids }

/**
 * Power, energy and climate side by side, as far as the home has them.
 */
export const createFiguresSections = (content: HomeContent): Section[] => {
  const { energy, power } = content.meters
  const hasClimate = content.climateAreas.length > 0

  const cards = [
    ...(power ? [{ ...pickMeters(power), type: 'custom:porcelain-power' }] : []),
    ...(energy ? [{ ...pickMeters(energy), type: 'custom:porcelain-energy' }] : []),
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
