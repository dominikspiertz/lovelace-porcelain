import { computeDomain } from 'custom-card-helpers'
import { findLightModes } from '../../shared/utils/light-modes'
import { findViews, resolveView } from '../../shared/utils/views'
import { ViewId } from '../../shared/utils/views.types'
import type { DeviceViews, HomeContent } from './home.types'

/**
 * The lamp that gets a dial by itself: the first favorite or lamp that can change its color or
 * warmth.
 */
const findAutomaticDial = ({ favorites, hass }: HomeContent, controls: string[]) =>
  [...favorites, ...controls].find(
    id =>
      computeDomain(id) === 'light' &&
      controls.includes(id) &&
      findViews(id, hass.states[id]).includes(ViewId.Dial)
  )

/**
 * How each device is shown. A device of its own choice beats the view for all lights, and the view
 * for all lights beats what Home does by itself. A view that a device cannot show leaves it
 * automatic. Home gives its own dial only as long as no device of its own choice shows one.
 *
 * `lamp` is the older way to choose a dial: it takes the place of the automatic one, and it also
 * gives a dial to a lamp that can only be dimmed.
 */
export const findDeviceViews = (content: HomeContent): DeviceViews => {
  const { config, favorites, hass, rooms } = content
  const { device_views: chosen = [], lamp, light_view: lightView = ViewId.Auto } = config
  const controls = rooms.flatMap(({ entities }) => entities.map(({ entity_id: id }) => id))

  const findOwnView = (id: string) => chosen.find(({ entity }) => entity === id)?.view
  // Only rooms have dials: a favorite keeps its switch or slider.
  const hasOwnDial = controls.some(
    id => resolveView(id, hass.states[id], findOwnView(id)) === ViewId.Dial
  )

  const automaticDial =
    lamp || hasOwnDial || lightView !== ViewId.Auto
      ? undefined
      : findAutomaticDial(content, controls)

  const findView = (id: string): ViewId => {
    const own = findOwnView(id)
    const isLamp = id === lamp && findLightModes(hass.states[id]).length > 0

    if (own === undefined && isLamp) {
      return ViewId.Dial
    }

    const isLight = computeDomain(id) === 'light'
    const wanted = own ?? (isLight ? lightView : ViewId.Auto)

    if (wanted === ViewId.Auto) {
      return id === automaticDial ? ViewId.Dial : ViewId.Auto
    }

    return resolveView(id, hass.states[id], wanted)
  }

  return new Map([...controls, ...favorites].map(id => [id, findView(id)]))
}
