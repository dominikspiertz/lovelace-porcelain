import { describe, expect, it } from 'bun:test'
import { createTestEntity } from './testing/hass.fixtures'
import { findViews, resolveView } from './views'
import type { ViewId } from './views.types'

describe('views', () => {
  const createLamp = (modes: string[]) =>
    createTestEntity({
      attributes: { supported_color_modes: modes },
      entity_id: 'light.desk',
      state: 'on',
    })

  describe('findViews', () => {
    it.each<{ modes: string[]; views: ViewId[] }>([
      { modes: ['color_temp'], views: ['switch', 'slider', 'dial'] },
      { modes: ['hs'], views: ['switch', 'slider', 'dial'] },
      { modes: ['brightness'], views: ['switch', 'slider'] },
      { modes: ['onoff'], views: ['switch'] },
    ])('offers $views to a lamp with $modes', ({ modes, views }) => {
      const result = findViews('light.desk', createLamp(modes))

      expect(result).toEqual(views)
    })

    it.each(['switch.kettle', 'input_boolean.guests', 'fan.office'])(
      'offers only the switch to %s',
      entityId => {
        const result = findViews(entityId, undefined)

        expect(result).toEqual(['switch'])
      }
    )

    it('offers nothing to a sensor', () => {
      const result = findViews('sensor.power', undefined)

      expect(result).toEqual([])
    })
  })

  describe('resolveView', () => {
    it('keeps a view that the lamp can show', () => {
      const result = resolveView('light.desk', createLamp(['color_temp']), 'dial')

      expect(result).toBe('dial')
    })

    it('goes back to automatic for a view that the lamp cannot show', () => {
      const result = resolveView('light.desk', createLamp(['onoff']), 'slider')

      expect(result).toBe('auto')
    })

    it('is automatic without a choice', () => {
      const result = resolveView('light.desk', createLamp(['hs']))

      expect(result).toBe('auto')
    })
  })
})
