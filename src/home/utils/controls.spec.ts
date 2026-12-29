import { describe, expect, it } from 'bun:test'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { groupControlsByArea } from './controls'

describe('controls', () => {
  describe('groupControlsByArea', () => {
    const hass = createTestHass({
      devices: {
        lamp: { area_id: 'office', id: 'lamp' },
        robot: { id: 'robot' },
        strip: { area_id: 'office', id: 'strip' },
      },
      entities: {
        'input_boolean.guests': { entity_id: 'input_boolean.guests' },
        'light.lamp': { device_id: 'lamp', entity_id: 'light.lamp' },
        'media_player.radio': { area_id: 'office', entity_id: 'media_player.radio' },
        'switch.lamp_led': { device_id: 'lamp', entity_id: 'switch.lamp_led' },
        'switch.lamp_setting': {
          device_id: 'lamp',
          entity_category: 'config',
          entity_id: 'switch.lamp_setting',
        },
        'switch.strip_one': { device_id: 'strip', entity_id: 'switch.strip_one' },
        'switch.strip_two': { device_id: 'strip', entity_id: 'switch.strip_two' },
        'switch.unwanted': { area_id: 'office', entity_id: 'switch.unwanted', hidden: true },
        'vacuum.robot': { device_id: 'robot', entity_id: 'vacuum.robot' },
      },
      states: {
        'input_boolean.guests': createTestEntity({
          entity_id: 'input_boolean.guests',
          state: 'on',
        }),
        'light.lamp': createTestEntity({ entity_id: 'light.lamp', state: 'on' }),
        'media_player.radio': createTestEntity({ entity_id: 'media_player.radio', state: 'on' }),
        'switch.lamp_led': createTestEntity({ entity_id: 'switch.lamp_led', state: 'on' }),
        'switch.lamp_setting': createTestEntity({ entity_id: 'switch.lamp_setting', state: 'on' }),
        'switch.strip_one': createTestEntity({
          attributes: { friendly_name: 'Socket B' },
          entity_id: 'switch.strip_one',
          state: 'on',
        }),
        'switch.strip_two': createTestEntity({
          attributes: { friendly_name: 'Socket A' },
          entity_id: 'switch.strip_two',
          state: 'on',
        }),
        'switch.unwanted': createTestEntity({ entity_id: 'switch.unwanted', state: 'on' }),
        'vacuum.robot': createTestEntity({ entity_id: 'vacuum.robot', state: 'docked' }),
      },
    })

    it.each([
      [
        'the main controls of a room by name',
        'office',
        ['light.lamp', 'switch.strip_two', 'switch.strip_one'],
      ],
      ['a device without a room, but no helper without one', '', ['vacuum.robot']],
    ])('keeps %s', (_, area, expected) => {
      const controls = groupControlsByArea(hass).get(area)
      const ids = controls?.map(({ entity_id: id }) => id)

      expect(ids).toEqual(expected)
    })

    it('leaves out a hidden device', () => {
      const controls = groupControlsByArea(hass, ['robot']).get('')
      expect(controls).toBeUndefined()
    })
  })
})
