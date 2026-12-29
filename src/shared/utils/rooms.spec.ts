import { describe, expect, it } from 'bun:test'
import { findClimateRooms } from './rooms'
import { createTestEntity, createTestHass } from './testing/hass.fixtures'

describe('rooms', () => {
  describe('findClimateRooms', () => {
    const attributes = { device_class: 'temperature' }

    const hass = createTestHass({
      areas: {
        attic: { area_id: 'attic', name: 'Attic' },
        kitchen: { area_id: 'kitchen', name: 'Kitchen' },
        office: { area_id: 'office', humidity_entity_id: 'sensor.chosen', name: 'Office' },
      },
      devices: {
        probe: { area_id: 'kitchen', id: 'probe' },
        socket: { id: 'socket', parent_device_id: 'probe' },
      },
      entities: {
        'sensor.fridge': { area_id: 'office', entity_id: 'sensor.fridge' },
        'sensor.probe': { device_id: 'socket', entity_id: 'sensor.probe' },
        'sensor.processor': {
          device_id: 'probe',
          entity_category: 'diagnostic',
          entity_id: 'sensor.processor',
        },
        'sensor.wall': { area_id: 'office', entity_id: 'sensor.wall' },
      },
      states: {
        'sensor.fridge': createTestEntity({ attributes, entity_id: 'sensor.fridge', state: '4' }),
        'sensor.probe': createTestEntity({ attributes, entity_id: 'sensor.probe', state: '21' }),
        'sensor.processor': createTestEntity({
          attributes,
          entity_id: 'sensor.processor',
          state: '60',
        }),
        'sensor.wall': createTestEntity({ attributes, entity_id: 'sensor.wall', state: '20' }),
      },
    })

    it('takes the sensor chosen for the room and does not guess between several', () => {
      const result = findClimateRooms(hass, ['office'])

      expect(result).toEqual([
        { humidity: 'sensor.chosen', id: 'office', name: 'Office', temperature: undefined },
      ])
    })

    it('finds the only sensor of a room, also on a part of a device', () => {
      const [kitchen] = findClimateRooms(hass, ['kitchen'])
      const sensorId = kitchen?.temperature

      expect(sensorId).toBe('sensor.probe')
    })

    it.each<[string, string[] | undefined, string[]]>([
      ['of Home Assistant', undefined, ['kitchen', 'office']],
      ['given', ['office', 'gone', 'kitchen'], ['office', 'kitchen']],
    ])('leaves out rooms without a reading in the order %s', (_, areaIds, expected) => {
      const result = findClimateRooms(hass, areaIds)
      const ids = result.map(({ id }) => id)

      expect(ids).toEqual(expected)
    })
  })
})
