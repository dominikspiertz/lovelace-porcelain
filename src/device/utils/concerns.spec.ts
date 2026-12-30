import { describe, expect, it } from 'bun:test'
import { Level } from '../../shared/utils/level.types'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { findConcerns, findWatched } from './concerns'

describe('concerns', () => {
  describe('findConcerns', () => {
    const battery = { device_class: 'battery', unit_of_measurement: '%' }

    const leak = createTestEntity({
      attributes: { device_class: 'moisture', friendly_name: 'Leak' },
      entity_id: 'binary_sensor.leak',
      state: 'on',
    })

    const lamp = createTestEntity({ entity_id: 'light.lamp', state: 'unavailable' })

    const humidity = createTestEntity({
      attributes: { device_class: 'humidity' },
      entity_id: 'sensor.bath',
      state: '85',
    })

    const contact = createTestEntity({
      attributes: battery,
      entity_id: 'sensor.contact',
      state: '9',
    })

    const remote = createTestEntity({
      attributes: battery,
      entity_id: 'sensor.remote',
      state: '15',
    })

    const hass = createTestHass({
      areas: {
        bath: { area_id: 'bath', humidity_entity_id: 'sensor.bath', name: 'Bath' },
        office: { area_id: 'office', name: 'Office' },
      },
      devices: {
        contact: { area_id: 'office', id: 'contact', name: 'Contact' },
        lamp: { area_id: 'office', id: 'lamp', name: 'Lamp' },
        remote: { id: 'remote', name: 'Remote' },
      },
      entities: {
        'binary_sensor.leak': { area_id: 'bath', entity_id: 'binary_sensor.leak' },
        'light.lamp': { device_id: 'lamp', entity_id: 'light.lamp' },
        'sensor.contact': { device_id: 'contact', entity_id: 'sensor.contact' },
        'sensor.remote': { device_id: 'remote', entity_id: 'sensor.remote' },
      },
      states: {
        'binary_sensor.leak': leak,
        'light.lamp': lamp,
        'sensor.bath': humidity,
        'sensor.contact': contact,
        'sensor.remote': remote,
      },
    })

    it.each<{
      batteryLevel?: number
      expected: string[]
      hidden?: string[]
      limit?: number
      situation: string
    }>([
      {
        expected: ['Leak', 'Contact', 'Bath', 'Lamp', 'Remote'],
        situation: 'the most urgent first',
      },
      {
        batteryLevel: 10,
        expected: ['Leak', 'Contact', 'Bath', 'Lamp'],
        situation: 'without a battery above the level',
      },
      {
        expected: ['Leak', 'Contact', 'Bath', 'Remote'],
        hidden: ['lamp'],
        situation: 'without a hidden device',
      },
      {
        expected: ['Leak', 'Contact', 'Lamp', 'Remote'],
        limit: 80,
        situation: 'without a room below its limit',
      },
    ])(
      'lists what needs attention, $situation',
      ({ batteryLevel = 20, expected, hidden = [], limit = 60 }) => {
        const result = findConcerns(
          hass,
          findWatched(hass, { hiddenDevices: hidden, ignoredDevices: [], ignoredDomains: [] }),
          {
            batteryLevel,
            humidityLimits: [{ area: 'bath', limit }],
          }
        )

        const names = result.map(({ name }) => name)

        expect(names).toEqual(expected)
      }
    )

    it('leads to the battery and says the place', () => {
      const [, concern] = findConcerns(
        hass,
        findWatched(hass, { hiddenDevices: [], ignoredDevices: [], ignoredDomains: [] }),
        {
          batteryLevel: 20,
          humidityLimits: [],
        }
      )

      expect(concern).toMatchObject({
        entityId: 'sensor.contact',
        level: Level.Danger,
        name: 'Contact',
        note: 'Office',
        text: '9%',
      })
    })

    it('finds nothing in a home that is well', () => {
      const states = {
        'binary_sensor.leak': { ...leak, state: 'off' },
        'light.lamp': { ...lamp, state: 'on' },
        'sensor.bath': { ...humidity, state: 'unavailable' },
        'sensor.contact': { ...contact, state: '90' },
        'sensor.remote': { ...remote, state: 'unknown' },
      }

      const home = { ...hass, states }

      const result = findConcerns(
        home,
        findWatched(home, { hiddenDevices: [], ignoredDevices: [], ignoredDomains: [] }),
        {
          batteryLevel: 20,
          humidityLimits: [],
        }
      )

      expect(result).toEqual([])
    })
  })
})
