import { describe, expect, it } from 'bun:test'
import { Level } from '../../shared/utils/level.types'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { findHomeDevices, readDeviceHealth } from './devices'

describe('devices', () => {
  const battery = { device_class: 'battery' }

  describe('findHomeDevices', () => {
    const hass = createTestHass({
      devices: {
        backup: { entry_type: 'service', id: 'backup', name: 'Backup' },
        lamp: { area_id: 'office', id: 'lamp', name: 'Lamp', name_by_user: 'Desk lamp' },
        left: { id: 'left', name: 'Left socket', parent_device_id: 'strip' },
        strip: { id: 'strip', name: 'Power strip' },
      },
      entities: {
        'light.lamp': { device_id: 'lamp', entity_id: 'light.lamp' },
        'sensor.lamp_battery': { device_id: 'lamp', entity_id: 'sensor.lamp_battery' },
        'sensor.lamp_power': { device_id: 'lamp', entity_id: 'sensor.lamp_power' },
        'switch.left': { device_id: 'left', entity_id: 'switch.left' },
      },
      states: {
        'light.lamp': createTestEntity({ entity_id: 'light.lamp', state: 'on' }),
        'sensor.lamp_battery': createTestEntity({
          attributes: battery,
          entity_id: 'sensor.lamp_battery',
          state: '14',
        }),
        'sensor.lamp_power': createTestEntity({ entity_id: 'sensor.lamp_power', state: '9' }),
        'switch.left': createTestEntity({ entity_id: 'switch.left', state: 'off' }),
      },
    })

    it('leaves out services and folds the parts of a device into it', () => {
      const result = findHomeDevices(hass)

      expect(result).toMatchObject([
        {
          entityIds: ['light.lamp', 'sensor.lamp_battery', 'sensor.lamp_power'],
          name: 'Desk lamp',
        },
        { entityIds: ['switch.left'], name: 'Power strip' },
      ])
    })

    it('chooses the lamp before its sensors and never the battery', () => {
      const [lamp] = findHomeDevices(hass)
      expect(lamp).toMatchObject({ batteryIds: ['sensor.lamp_battery'], mainId: 'light.lamp' })
    })
  })

  describe('readDeviceHealth', () => {
    it.each([
      ['unavailable when nothing answers', 'unavailable', true],
      ['available when one entity answers', '4', false],
    ])('takes a device as %s', (_, state, expected) => {
      const hass = createTestHass({
        states: {
          'light.a': createTestEntity({ entity_id: 'light.a', state: 'unavailable' }),
          'sensor.a': createTestEntity({ entity_id: 'sensor.a', state }),
        },
      })

      const device = { batteryIds: [], entityIds: ['light.a', 'sensor.a'], id: 'a', name: 'A' }

      const { isUnavailable } = readDeviceHealth(hass, device, 20)

      expect(isUnavailable).toBe(expected)
    })

    it('takes a device without entities as available', () => {
      const device = { batteryIds: [], entityIds: [], id: 'a', name: 'A' }

      const { isUnavailable } = readDeviceHealth(createTestHass(), device, 20)

      expect(isUnavailable).toBe(false)
    })

    it('reports the emptiest battery', () => {
      const ids = ['sensor.a', 'sensor.b']

      const hass = createTestHass({
        states: {
          'sensor.a': createTestEntity({ entity_id: 'sensor.a', state: '80' }),
          'sensor.b': createTestEntity({ entity_id: 'sensor.b', state: '20' }),
        },
      })

      const result = readDeviceHealth(
        hass,
        { batteryIds: ids, entityIds: ids, id: 'a', name: 'A' },
        20
      )

      const { battery: emptiest } = result

      expect(emptiest).toEqual({ id: 'sensor.b', level: Level.Warning, percent: 20 })
    })

    it.each([
      {
        expected: { battery: { level: Level.Danger }, urgency: 3 },
        id: 'binary_sensor.a',
        state: 'on',
      },
      { expected: { battery: undefined, urgency: 0 }, id: 'binary_sensor.a', state: 'off' },
      { expected: { battery: undefined, urgency: 0 }, id: 'sensor.a', state: 'unknown' },
      { expected: { battery: { level: Level.Warning }, urgency: 1 }, id: 'sensor.a', state: '15' },
    ])('rates the battery $id with the state $state', ({ expected, id, state }) => {
      const hass = createTestHass({ states: { [id]: createTestEntity({ entity_id: id, state }) } })
      const device = { batteryIds: [id], entityIds: [id], id: 'a', name: 'A' }

      const result = readDeviceHealth(hass, device, 20)

      expect(result).toMatchObject(expected)
    })
  })
})
