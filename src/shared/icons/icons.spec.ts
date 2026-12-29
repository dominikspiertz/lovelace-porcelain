import { describe, expect, it } from 'bun:test'
import type { HassEntityState } from 'home-assistant-js-websocket'
import { createTestEntity, createTestHass } from '../utils/testing/hass.fixtures'
import { findDrawing } from './icons'
import type { IconName } from './icons.types'

describe('icons', () => {
  describe('findDrawing', () => {
    it.each<[string, IconName | undefined, string, HassEntityState['attributes']]>([
      ['the icon that a person chose', 'lights', 'switch.a', { icon: 'mdi:string-lights' }],
      ['the domain', 'bulb', 'light.a', {}],
      ['the kind of a sensor', 'thermometer', 'sensor.a', { device_class: 'temperature' }],
      ['nothing for a chosen icon without a drawing', undefined, 'switch.a', { icon: 'mdi:pump' }],
      ['nothing for a sensor of no kind', undefined, 'sensor.a', {}],
    ])('draws %s: %s', (_, expected, id, attributes) => {
      const entity = createTestEntity({ attributes, entity_id: id, state: 'on' })
      const hass = createTestHass({ states: { [id]: entity } })

      const result = findDrawing(hass, id)

      expect(result).toBe(expected)
    })
  })
})
