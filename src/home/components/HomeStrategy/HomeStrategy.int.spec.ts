import { describe, expect, it, spyOn } from 'bun:test'
import type { Hass } from '../../../shared/utils/hass.types'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { HomeEditor } from '../HomeEditor/HomeEditor'
import { HomeStrategy } from './HomeStrategy'

describe('the Home dashboard', () => {
  const home = {
    areas: { office: { area_id: 'office', name: 'Office' } },
    entities: {
      'light.desk': { area_id: 'office', entity_id: 'light.desk' },
      'switch.fan': { area_id: 'office', entity_id: 'switch.fan', hidden: true },
      'switch.kettle': { area_id: 'office', entity_id: 'switch.kettle' },
    },
    states: {
      'light.desk': createTestEntity({
        attributes: { supported_color_modes: ['color_temp'] },
        entity_id: 'light.desk',
        state: 'on',
      }),
      'sensor.meter': createTestEntity({ entity_id: 'sensor.meter', state: '1000' }),
      'sensor.power': createTestEntity({ entity_id: 'sensor.power', state: '250' }),
      'switch.fan': createTestEntity({ entity_id: 'switch.fan', state: 'off' }),
      'switch.kettle': createTestEntity({ entity_id: 'switch.kettle', state: 'off' }),
    },
  }

  const energyPreferences = {
    energy_sources: [{ stat_energy_from: 'sensor.meter', stat_rate: 'sensor.power', type: 'grid' }],
  }

  it('shows the favorites of the overview, and the meters of the energy settings', async () => {
    const hass = createTestHass(home)

    spyOn(hass, 'callWS')
      .mockResolvedValueOnce({ value: { favorite_entities: ['switch.kettle'] } })
      .mockResolvedValueOnce(energyPreferences)

    const { views } = await HomeStrategy.generate({}, hass)

    expect(views).toMatchObject([
      {
        badges: [{ entity: 'sensor.power' }],
        header: { card: { type: 'custom:porcelain-greeting' } },
        sections: [
          { cards: [{ type: 'custom:porcelain-attention' }] },
          {
            cards: [
              { heading: 'Favorites' },
              { entity: 'switch.kettle', type: 'custom:porcelain-tile' },
            ],
          },
          {
            cards: [
              { heading: 'Office' },
              { entity: 'light.desk', type: 'custom:porcelain-dial' },
              { entity: 'switch.kettle', type: 'tile' },
            ],
          },
          {
            cards: [
              { heading: 'Energy' },
              { entity: 'sensor.power', type: 'custom:porcelain-power' },
              { entity: 'sensor.meter', type: 'custom:porcelain-energy' },
            ],
          },
        ],
      },
      { path: 'energy' },
    ])
  })

  it('suggests what a person uses most when nobody chose favorites', async () => {
    const hass = createTestHass(home)

    spyOn(hass, 'callWS')
      .mockResolvedValueOnce({ value: null })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ entities: ['switch.fan', 'switch.gone', 'switch.kettle'] })

    const { views } = await HomeStrategy.generate({}, hass)

    expect(views).toMatchObject([
      {
        sections: [
          {},
          { cards: [{ heading: 'Favorites' }, { entity: 'switch.kettle' }] },
          { cards: [{ heading: 'Office' }, {}, {}] },
        ],
      },
    ])
  })

  it('goes without favorites and meters when Home Assistant knows none', async () => {
    const { views } = await HomeStrategy.generate({}, createTestHass(home))

    expect(views).toMatchObject([
      {
        sections: [
          { cards: [{ type: 'custom:porcelain-attention' }] },
          { cards: [{ heading: 'Office' }, {}, {}] },
        ],
      },
    ])
  })

  it('asks only for the energy settings when the options say the rest', async () => {
    const hass = createTestHass(home)
    const callWs = spyOn(hass, 'callWS')

    const options = {
      energy_entity: 'sensor.meter',
      favorites: ['switch.kettle'],
      power_entity: 'sensor.power',
    }

    await HomeStrategy.generate(options, hass)

    expect(callWs.mock.calls).toEqual([[{ type: 'energy/get_prefs' }]])
  })

  it('refuses a dial for something that is not a light', async () => {
    const result = HomeStrategy.generate({ lamp: 'switch.kettle' }, createTestHass(home))
    await expect(result).rejects.toThrow('Not a matching entity id')
  })

  it('waits while Home Assistant is still starting', async () => {
    const config: Hass['config'] = {
      currency: 'EUR',
      state: 'NOT_RUNNING',
      time_zone: 'Europe/Berlin',
    }

    const { views } = await HomeStrategy.generate({}, createTestHass({ ...home, config }))

    expect(views).toEqual([{ sections: [{ cards: [{ type: 'starting' }] }], type: 'sections' }])
  })

  it.each([
    ['stays when only a state changes', { states: {} }, false],
    ['is built again when a room changes', { areas: {} }, true],
    ['is built again when a device changes', { devices: {} }, true],
    ['is built again when the language changes', { locale: { language: 'de' } }, true],
  ])('%s', (_, change, expected) => {
    const hass = createTestHass(home)
    const result = HomeStrategy.shouldRegenerate({}, hass, { ...hass, ...change })

    expect(result).toBe(expected)
  })

  it('is edited with a form of its own', () => {
    const result = HomeStrategy.getConfigElement()
    expect(result).toBeInstanceOf(HomeEditor)
  })

  it('is offered under its name when a person adds a dashboard', () => {
    const result = HomeStrategy.getCreateSuggestions()
    expect(result).toEqual({ icon: 'mdi:home', title: 'Home' })
  })
})
