import { computeDomain } from 'custom-card-helpers'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TextKey } from '../i18n/i18n.types'
import { findLightModes } from './light-modes'
import { LightModeId } from './light-modes.types'
import { ViewId } from './views.types'

/**
 * These can only be switched.
 */
const switchDomains = ['fan', 'input_boolean', 'switch']

export const viewDomains = ['light', ...switchDomains]

/**
 * In the order in which a person is offered them.
 */
export const viewIds = [ViewId.Auto, ViewId.Switch, ViewId.Slider, ViewId.Dial] as const

export const viewTexts: Record<ViewId, TextKey> = {
  auto: 'viewAuto',
  dial: 'viewDial',
  slider: 'viewSlider',
  switch: 'viewSwitch',
}

/**
 * The views an entity can be shown in besides the automatic one. A view that would miss what it
 * sets, such as a slider on a lamp that cannot be dimmed, is not among them.
 */
export const findViews = (entityId: string, entity: HassEntityState | undefined): ViewId[] => {
  const domain = computeDomain(entityId)

  if (domain !== 'light') {
    return switchDomains.includes(domain) ? [ViewId.Switch] : []
  }

  const modes = findLightModes(entity).map(({ id }) => id)
  const canDim = modes.includes(LightModeId.Glow)
  const canTone = modes.some(id => id === LightModeId.Color || id === LightModeId.Warmth)

  return [ViewId.Switch, ...(canDim ? [ViewId.Slider] : []), ...(canTone ? [ViewId.Dial] : [])]
}

/**
 * The chosen view, or the automatic one where the entity cannot be shown like that.
 */
export const resolveView = (
  entityId: string,
  entity: HassEntityState | undefined,
  view: ViewId = ViewId.Auto
): ViewId => (findViews(entityId, entity).includes(view) ? view : ViewId.Auto)
