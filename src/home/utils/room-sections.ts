import type { LovelaceCardConfig } from 'custom-card-helpers'
import { partition } from 'es-toolkit'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import { ViewId } from '../../shared/utils/views.types'
import type { DeviceViews, HomeContent, RoomPage, RoomSectionOptions, Section } from './home.types'
import {
  arrangeTiles,
  countDialColumns,
  dialRows,
  findArrangedWidths,
  findRoomWidths,
  findRowWidths,
  maxTiles,
  wide,
  widenRooms,
} from './layout'
import { createHeading, createNavigation } from './sections'
import { createDeviceName, createRoomTiles, createTile, createViewTile } from './tiles'

/**
 * Beside each tall dial there is room for one more row of tiles.
 */
const tilesBesideDial = 2

/**
 * Switch and slider are tiles as high as two rows.
 */
const tallViews = new Set<ViewId>([ViewId.Slider, ViewId.Switch])

const isTall = (views: DeviceViews, { entity_id: id }: HassRegistryEntity): boolean =>
  tallViews.has(views.get(id) ?? ViewId.Auto)

const splitDials = (entities: HassRegistryEntity[], views: DeviceViews) =>
  partition(entities, ({ entity_id: id }) => views.get(id) === ViewId.Dial)

/**
 * As many of the controls as fit, a tall one taking the place of two.
 */
const takeControls = (
  controls: HassRegistryEntity[],
  views: DeviceViews,
  places: number
): HassRegistryEntity[] => {
  let taken = 0

  const count = controls.findIndex(control => {
    taken += isTall(views, control) ? 2 : 1

    return taken > places
  })

  return count < 0 ? controls : controls.slice(0, count)
}

/**
 * The widths a room without a dial can have. Where the tiles with tall ones among them fit into no
 * width, the last of them is left to the page of the room.
 */
const findRoom = (
  controls: HassRegistryEntity[],
  views: DeviceViews
): { shown: HassRegistryEntity[]; widths: number[] } => {
  const shown = takeControls(controls, views, maxTiles)
  const tall = shown.map(control => isTall(views, control))

  if (!tall.includes(true)) {
    return { shown, widths: findRoomWidths(shown.length) }
  }

  const widths = findArrangedWidths(tall)

  return widths.length > 0 ? { shown, widths } : findRoom(shown.slice(0, -1), views)
}

/**
 * Tiles in two rows, among them tall ones.
 */
const createArrangedTiles = (
  hass: Hass,
  controls: HassRegistryEntity[],
  views: DeviceViews,
  columns: number
): LovelaceCardConfig[] => {
  const tall = controls.map(control => isTall(views, control))

  return (arrangeTiles(tall, columns) ?? []).map(({ index, tall: isHigh, width }) => {
    const id = controls[index]?.entity_id ?? ''

    return isHigh
      ? createViewTile(hass, id, views.get(id) ?? ViewId.Auto, width)
      : createTile(hass, id, width, createDeviceName(hass, id))
  })
}

/**
 * The tiles below the dials: one row of them, two where one is tall.
 */
const createTilesBesideDials = (
  hass: Hass,
  controls: HassRegistryEntity[],
  views: DeviceViews,
  columns: number
): { cards: LovelaceCardConfig[]; count: number } => {
  const hasTall = controls
    .slice(0, tilesBesideDial * columns)
    .some(control => isTall(views, control))

  if (!hasTall) {
    const shown = controls.slice(0, tilesBesideDial * columns)
    const widths = findRowWidths(shown.length, columns)

    return {
      cards: shown.map(({ entity_id: id }, index) =>
        createTile(hass, id, widths[index] ?? wide, createDeviceName(hass, id))
      ),
      count: shown.length,
    }
  }

  let shown = takeControls(controls, views, 2 * tilesBesideDial * columns)

  while (
    !arrangeTiles(
      shown.map(control => isTall(views, control)),
      columns
    )
  ) {
    shown = shown.slice(0, -1)
  }

  return { cards: createArrangedTiles(hass, shown, views, columns), count: shown.length }
}

const createRoomSection = (
  hass: Hass,
  { areaId, entities, name }: RoomPage,
  { columns, views }: RoomSectionOptions
): Section => {
  const [dials, others] = splitDials(entities, views)

  const createTiles = (): { cards: LovelaceCardConfig[]; count: number } => {
    if (dials.length > 0) {
      return createTilesBesideDials(hass, others, views, columns)
    }

    const { shown } = findRoom(others, views)
    const isArranged = shown.some(control => isTall(views, control))

    return {
      cards: isArranged
        ? createArrangedTiles(hass, shown, views, columns)
        : createRoomTiles(hass, shown, columns),
      count: shown.length,
    }
  }

  const tiles = createTiles()
  const hiddenCount = others.length - tiles.count
  // Home Assistant's own page of the room shows everything in it.
  const page = areaId ? `areas-${areaId}` : 'other-devices'
  const navigation = !!hass.panels.home && createNavigation(`/home/${page}`)
  const badge = { ...navigation, text: `+${hiddenCount}`, type: 'button' }

  return {
    ...(columns > 1 && { column_span: columns }),
    ...(dials.length > 0 && { row_span: dialRows * Math.ceil(dials.length / columns) }),
    cards: [
      createHeading(name, { ...navigation, ...(hiddenCount > 0 && { badges: [badge] }) }),
      ...dials.map(({ entity_id: id }) => ({ entity: id, type: 'custom:porcelain-dial' })),
      ...tiles.cards,
    ],
    type: 'grid',
  }
}

/**
 * The rooms with dials come first: beside them columns stay free for the others. The rest keep the
 * order of Home Assistant.
 */
export const createRoomSections = (
  content: HomeContent,
  views: DeviceViews,
  before: Section[]
): Section[] => {
  const { hass, rooms } = content

  const [dialRooms, others] = partition(rooms, ({ entities }) =>
    entities.some(({ entity_id: id }) => views.get(id) === ViewId.Dial)
  )

  const dialSections = dialRooms.map(room =>
    createRoomSection(hass, room, {
      columns: countDialColumns(splitDials(room.entities, views)[0].length),
      views,
    })
  )

  const choices = others.map(({ entities }) => findRoom(entities, views).widths)

  const widths = widenRooms(
    [...before, ...dialSections].map(({ column_span: columns = 1, row_span: rows = 1 }) => ({
      columns,
      rows,
    })),
    choices
  )

  return [
    ...dialSections,
    ...others.map((room, index) =>
      createRoomSection(hass, room, { columns: widths[index] ?? 1, views })
    ),
  ]
}
