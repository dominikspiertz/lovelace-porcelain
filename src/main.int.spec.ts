import { describe, expect, it } from 'bun:test'
import { Climate } from './climate/components/Climate/Climate'
import { Rooms } from './climate/components/Rooms/Rooms'
import { Dial } from './control/components/Dial/Dial'
import { Tile } from './control/components/Tile/Tile'
import { Attention } from './device/components/Attention/Attention'
import { Devices } from './device/components/Devices/Devices'
import { Consumers } from './energy/components/Consumers/Consumers'
import { Energy } from './energy/components/Energy/Energy'
import { EnergyHistory } from './energy/components/EnergyHistory/EnergyHistory'
import { Power } from './energy/components/Power/Power'
import { Ranking } from './energy/components/Ranking/Ranking'
import { Standby } from './energy/components/Standby/Standby'
import { Usage } from './energy/components/Usage/Usage'
import { Greeting } from './header/components/Greeting/Greeting'
import { Heading } from './header/components/Heading/Heading'
import { buildHome } from './home/utils/home'
import { Card } from './shared/components/Card/Card'
import { createTestEntity, createTestHass } from './shared/utils/testing/hass.fixtures'
import { Weather } from './weather/components/Weather/Weather'
import './main'

describe('main', () => {
  describe('the card picker', () => {
    it('offers every card with its name', () => {
      const offers = globalThis.customCards?.map(({ name, type }) => [type, name])

      expect(offers).toEqual([
        ['porcelain-attention', 'Porcelain Attention'],
        ['porcelain-climate', 'Porcelain Climate'],
        ['porcelain-consumers', 'Porcelain Consumers'],
        ['porcelain-devices', 'Porcelain Devices'],
        ['porcelain-dial', 'Porcelain Dial'],
        ['porcelain-energy', 'Porcelain Energy'],
        ['porcelain-energy-history', 'Porcelain Energy history'],
        ['porcelain-greeting', 'Porcelain Greeting'],
        ['porcelain-heading', 'Porcelain Heading'],
        ['porcelain-power', 'Porcelain Power'],
        ['porcelain-ranking', 'Porcelain Energy ranking'],
        ['porcelain-rooms', 'Porcelain Rooms'],
        ['porcelain-standby', 'Porcelain Always running'],
        ['porcelain-tile', 'Porcelain Tile'],
        ['porcelain-usage', 'Porcelain Energy used'],
        ['porcelain-weather', 'Porcelain Weather'],
      ])
    })

    it('describes everything it offers', () => {
      const offers = [...(globalThis.customCards ?? []), ...(globalThis.customStrategies ?? [])]
      const undescribed = offers.filter(({ description }) => !description)

      expect(undescribed).toEqual([])
    })

    it.each([
      ['attention', Attention],
      ['climate', Climate],
      ['consumers', Consumers],
      ['devices', Devices],
      ['dial', Dial],
      ['energy', Energy],
      ['energy-history', EnergyHistory],
      ['greeting', Greeting],
      ['heading', Heading],
      ['power', Power],
      ['ranking', Ranking],
      ['standby', Standby],
      ['usage', Usage],
      ['rooms', Rooms],
      ['tile', Tile],
      ['weather', Weather],
    ])('leads from its offer to the %s card', (name, card) => {
      const element = document.createElement(`porcelain-${name}`)
      expect(element).toBeInstanceOf(card)
    })

    it.each([
      ['dial', Dial, 'light.desk'],
      ['energy', Energy, 'sensor.meter'],
      ['energy history', EnergyHistory, 'sensor.meter'],
      ['power', Power, 'sensor.power'],
      ['tile', Tile, 'switch.kettle'],
      ['weather', Weather, 'weather.home'],
    ])('previews the %s card with an entity of the home', (_, card, entity) => {
      const attributes = { device_class: 'energy' }

      const hass = createTestHass({
        states: {
          'light.desk': createTestEntity({ entity_id: 'light.desk', state: 'on' }),
          'sensor.meter': createTestEntity({ attributes, entity_id: 'sensor.meter', state: '9' }),
          'sensor.power': createTestEntity({
            attributes: { device_class: 'power' },
            entity_id: 'sensor.power',
            state: '250',
          }),
          'switch.kettle': createTestEntity({ entity_id: 'switch.kettle', state: 'off' }),
          'weather.home': createTestEntity({ entity_id: 'weather.home', state: 'sunny' }),
        },
      })

      const options = card.getStubConfig(hass)

      expect(options).toEqual({ entity })
    })
  })

  it.each([
    ['attention', Attention, 'full', 1],
    ['climate', Climate, 'full', 14],
    ['consumers', Consumers, 12, 7],
    ['devices', Devices, 'full', 4],
    ['dial', Dial, 12, 9],
    ['energy', Energy, 12, 6],
    ['energy history', EnergyHistory, 12, 7],
    ['greeting', Greeting, 12, 2],
    ['heading', Heading, 'full', 1],
    ['power', Power, 12, 3],
    ['rooms', Rooms, 12, 1],
    ['tile', Tile, 6, 3],
    ['weather', Weather, 12, 8],
  ])('asks for the room that the %s card needs', (_, card, columns, size) => {
    const element = new card()
    const room = { ...element.getGridOptions(), size: element.getCardSize() }

    expect(room).toMatchObject({ columns, size })
  })

  // A field without a label of its own shows its key here, Home Assistant names it itself.
  it.each([
    [
      'attention',
      Attention,
      [
        'Low battery from',
        'Hidden devices',
        'Devices not in Needs attention',
        'Kinds not in Needs attention',
        'Humidity limits per room',
      ],
    ],
    ['climate', Climate, ['Rooms', 'Humidity limits per room']],
    ['consumers', Consumers, ['Energy sensors', 'Number of devices']],
    ['devices', Devices, ['Low battery from', 'Hidden devices']],
    ['dial', Dial, ['entity', 'name']],
    ['energy', Energy, ['entity', 'Meters to add up', 'name']],
    ['energy history', EnergyHistory, ['entity']],
    ['greeting', Greeting, []],
    ['heading', Heading, ['name']],
    ['power', Power, ['entity', 'Meters to add up', 'name', 'hours_to_show']],
    ['rooms', Rooms, ['Rooms', 'Humidity limits per room']],
    ['weather', Weather, ['entity', 'View', 'name']],
  ])('edits the %s card with the fields %p', (_, card, labels) => {
    const { computeLabel, schema } = card.getConfigForm()
    const fields = schema.map(field => computeLabel(field) ?? field.name)

    expect(fields).toEqual(labels)
  })

  describe('the cards of the dashboard', () => {
    const lamp = createTestEntity({
      attributes: { supported_color_modes: ['color_temp'] },
      entity_id: 'light.desk',
      state: 'on',
    })

    const office = { area_id: 'office', name: 'Office', temperature_entity_id: 'sensor.air' }

    const weather = createTestEntity({ entity_id: 'weather.home', state: 'sunny' })

    const hass = createTestHass({
      areas: { office },
      entities: { 'light.desk': { area_id: 'office', entity_id: 'light.desk' } },
      states: { 'light.desk': lamp, 'weather.home': weather },
    })

    const options = {
      battery_level: 15,
      hidden_areas: ['attic'],
      hidden_devices: ['remote'],
      humidity_limits: [{ area: 'office', limit: 65 }],
    }

    const meters = { energy: ['sensor.meter'], power: ['sensor.power'] }
    const { views } = buildHome(hass, options, { favorites: ['light.desk'], meters })

    const ownCards = views
      .flatMap(({ badges = [], header, sections }) => [
        ...badges,
        ...(header ? [header.card] : []),
        ...sections.flatMap(({ cards }) => cards),
      ])
      .filter(({ type }) => type.startsWith('custom:'))
      .map(({ type, ...config }): [string, object] => [type.replace('custom:', ''), config])

    const badge = buildHome(hass, { weather_view: 'badge' }, { favorites: [], meters: {} })
      .views.flatMap(({ badges = [] }) => badges)
      .map(({ type, ...config }): [string, object] => [type.replace('custom:', ''), config])

    it.each([...ownCards, ...badge])('are created with options that %s accepts', (tag, config) => {
      const card = document.createElement(tag)

      const setOptions = () => {
        if (!(card instanceof Card)) {
          throw new Error(`${tag} is not a card`)
        }

        card.setConfig(config)
      }

      expect(setOptions).not.toThrow()
    })
  })

  it('shows an example of the heading card', () => {
    const options = Heading.getStubConfig()
    expect(options).toEqual({ name: 'Porcelain' })
  })

  it('offers the dashboard with its name', () => {
    const offers = globalThis.customStrategies?.map(({ name, type }) => [type, name])
    expect(offers).toEqual([['porcelain-home', 'Porcelain Home']])
  })
})
