import { fireEvent, navigate } from 'custom-card-helpers'
import { z } from 'zod/mini'
import type { Hass } from '../../shared/utils/hass.types'
import { entityId, name } from '../../shared/utils/schemas'

/**
 * A card reads one meter, or the sum of several.
 */
export const meterOptions = {
  entity: z.optional(entityId('sensor')),
  meters: z.optional(z.array(entityId('sensor')).check(z.minLength(1))),
  name: z.optional(name),
  /**
   * Where a tap leads instead, such as the Energy view of Home.
   */
  navigation_path: z.optional(z.string().check(z.startsWith('/'))),
}

export const hasMeter = z.refine<{ entity?: string; meters?: string[] }>(
  ({ entity, meters }) => Boolean(entity || meters),
  'Choose an entity or several meters'
)

export const listMeters = ({
  entity = '',
  meters,
}: {
  entity?: string
  meters?: string[]
}): string[] => meters ?? [entity]

/**
 * One meter has its own details. Several have their page in the energy dashboard.
 */
export const openMeters = (
  node: HTMLElement,
  hass: Hass,
  [first, ...others]: string[],
  path?: string
): void => {
  if (path) {
    navigate(node, path)
  } else if (others.length === 0) {
    fireEvent(node, 'hass-more-info', { entityId: first })
  } else if (hass.panels.energy) {
    navigate(node, '/energy')
  }
}
