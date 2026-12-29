import { computeDomain } from 'custom-card-helpers'
import { rankDomain } from '../../shared/utils/entities'
import type { Hass, HassRegistryEntity } from '../../shared/utils/hass.types'
import { findAreaId } from '../../shared/utils/rooms'

/**
 * What a person operates in a room. Media players stay with Home Assistant's own media page.
 */
const controlDomains = new Set([
  'climate',
  'cover',
  'fan',
  'humidifier',
  'input_boolean',
  'lawn_mower',
  'light',
  'lock',
  'switch',
  'vacuum',
  'valve',
  'water_heater',
])

/**
 * Keeps only the most important kind of control of each device: a lamp is its light, not the switch
 * beside it that turns off its status LED. A strip with four sockets keeps all four.
 */
const keepMain = (entities: HassRegistryEntity[]): HassRegistryEntity[] => {
  const byDevice = Map.groupBy(entities, ({ device_id: device }) => device)

  return entities.filter(
    ({ device_id: device, entity_id: id }) =>
      !(device && byDevice.get(device)?.some(other => rankDomain(other.entity_id) < rankDomain(id)))
  )
}

/**
 * The controls of every room by its id, lamps first. Devices without a room are under an empty id. A
 * helper without a room is left out: it usually serves an automation, not a person.
 */
export const groupControlsByArea = (
  hass: Hass,
  hiddenDevices: string[] = []
): Map<string, HassRegistryEntity[]> => {
  const { entities, locale, states } = hass
  const findName = (id: string): string => states[id]?.attributes.friendly_name ?? id

  const controls = Object.values(entities).filter(
    ({ entity_category: category, entity_id: id, hidden }) =>
      !(category || hidden) && states[id] && controlDomains.has(computeDomain(id))
  )

  const shownControls = keepMain(controls)
    .filter(entity => entity.device_id || findAreaId(hass, entity))
    .filter(({ device_id: device }) => !hiddenDevices.includes(device ?? ''))
    .sort(
      ({ entity_id: a }, { entity_id: b }) =>
        rankDomain(a) - rankDomain(b) || findName(a).localeCompare(findName(b), locale.language)
    )

  return Map.groupBy(shownControls, entity => findAreaId(hass, entity) ?? '')
}
