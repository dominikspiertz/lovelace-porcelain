import type { LovelaceCardConfig } from 'custom-card-helpers'
import { computeDomain } from 'custom-card-helpers'
import { findDrawing, iconPrefix } from '../../shared/icons/icons'
import { formatName } from '../../shared/utils/format'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import { findLightModes } from '../../shared/utils/light-modes'
import { LightModeId } from '../../shared/utils/light-modes.types'
import { ViewId } from '../../shared/utils/views.types'
import { findTileWidths, fitNames, wide } from './layout'

/**
 * The control that makes a tile useful without opening it. A tile without one shows its state only.
 */
const domainFeatures: Record<string, LovelaceCardConfig> = {
  climate: { type: 'target-temperature' },
  cover: { type: 'cover-open-close' },
  fan: { type: 'toggle' },
  humidifier: { type: 'target-humidity' },
  input_boolean: { type: 'toggle' },
  lawn_mower: { commands: ['start_pause', 'dock'], type: 'lawn-mower-commands' },
  light: { type: 'light-brightness' },
  lock: { type: 'lock-commands' },
  switch: { type: 'toggle' },
  vacuum: { commands: ['start_pause', 'return_home'], type: 'vacuum-commands' },
  valve: { type: 'valve-open-close' },
  water_heater: { type: 'target-temperature' },
}

/**
 * These have a small switch of their own on Porcelain's large tile.
 */
const switchable = new Set(['fan', 'input_boolean', 'light', 'switch', 'vacuum'])

const hasLightMode = (hass: Hass, entityId: string, mode: LightModeId): boolean =>
  findLightModes(hass.states[entityId]).some(({ id }) => id === mode)

export const findFeatures = (hass: Hass, entityId: string): LovelaceCardConfig[] => {
  const domain = computeDomain(entityId)
  const isPlainLight = domain === 'light' && !hasLightMode(hass, entityId, LightModeId.Glow)
  const feature = domainFeatures[isPlainLight ? 'switch' : domain]

  return feature ? [feature] : []
}

export const createTile = (
  hass: Hass,
  entityId: string,
  columns: number | 'full',
  options: Record<string, unknown> = {}
): LovelaceCardConfig => {
  const drawing = findDrawing(hass, entityId)

  return {
    ...options,
    ...(drawing && { icon: `${iconPrefix}${drawing}` }),
    // Only blue means on, whatever the kind of device.
    color: 'primary',
    entity: entityId,
    grid_options: { columns, rows: options.features ? 2 : 1 },
    type: 'tile',
  }
}

/**
 * The name of its device says enough when the device has no second control of the kind.
 */
export const createDeviceName = (
  { entities }: Hass,
  entityId: string
): { name?: { type: 'device' } } => {
  const device = entities[entityId]?.device_id

  const hasSibling = Object.values(entities).some(
    ({ device_id: other, entity_category: category, entity_id: id }) =>
      other === device &&
      id !== entityId &&
      !category &&
      computeDomain(id) === computeDomain(entityId)
  )

  return device && !hasSibling ? { name: { type: 'device' } } : {}
}

/**
 * A single tile gets its control below, so that it is as high as two rows.
 */
export const createRoomTiles = (
  hass: Hass,
  entities: HassRegistryEntity[],
  columns: number
): LovelaceCardConfig[] => {
  const nameLengths = entities.map(
    ({ entity_id: id }) =>
      formatName(hass, hass.states[id], createDeviceName(hass, id).name, id).length
  )

  const widths = fitNames(findTileWidths(entities.length, columns), nameLengths)

  return entities.map(({ entity_id: id }, index) => {
    const features = entities.length === 1 ? findFeatures(hass, id) : []

    return createTile(hass, id, widths[index] ?? wide, {
      ...(features.length > 0 && { features }),
      ...createDeviceName(hass, id),
    })
  })
}

/**
 * A tile as high as two rows that shows a device in its chosen view. The automatic one of a device
 * that had to become tall shows its control below.
 */
export const createViewTile = (
  hass: Hass,
  entityId: string,
  view: ViewId,
  columns: number | 'full'
): LovelaceCardConfig => {
  const name = createDeviceName(hass, entityId)

  if (view === ViewId.Switch) {
    return {
      ...name,
      entity: entityId,
      grid_options: { columns, rows: 'auto' },
      type: 'custom:porcelain-tile',
    }
  }

  const features =
    view === ViewId.Slider ? [{ type: 'light-brightness' }] : findFeatures(hass, entityId)

  const tile = createTile(hass, entityId, columns, {
    ...name,
    ...(features.length > 0 && { features }),
  })

  return { ...tile, grid_options: { columns, rows: 2 } }
}

export const createLargeTile = (
  hass: Hass,
  entityId: string,
  columns: number
): LovelaceCardConfig => {
  const features = findFeatures(hass, entityId)
  const name = createDeviceName(hass, entityId)

  return switchable.has(computeDomain(entityId)) || features.length === 0
    ? {
        ...name,
        entity: entityId,
        grid_options: { columns, rows: 'auto' },
        type: 'custom:porcelain-tile',
      }
    : createTile(hass, entityId, columns, { ...name, features })
}
