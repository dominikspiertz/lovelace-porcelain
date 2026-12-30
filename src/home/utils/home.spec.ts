import { describe, expect, it } from 'bun:test'
import { range } from 'es-toolkit'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { buildHome } from './home'
import { countHoles, pageColumns } from './layout'

describe('home', () => {
  describe('buildHome', () => {
    // An office with a lamp that can be dimmed, a hall, and a kitchen with more than fits.
    const switches = [
      'switch.office',
      'switch.hall',
      ...range(10).map(index => `switch.kitchen_${index}`),
    ]

    const hass = createTestHass({
      areas: {
        attic: { area_id: 'attic', name: 'Attic' },
        hall: { area_id: 'hall', name: 'Hall' },
        kitchen: { area_id: 'kitchen', name: 'Kitchen', temperature_entity_id: 'sensor.kitchen' },
        office: { area_id: 'office', name: 'Office' },
      },
      entities: {
        ...Object.fromEntries(
          switches.map(id => [id, { area_id: id.split(/[._]/u)[1], entity_id: id }])
        ),
        'light.desk': { area_id: 'office', entity_id: 'light.desk' },
      },
      panels: { energy: {}, home: {} },
      states: {
        ...Object.fromEntries(
          switches.map(id => [id, createTestEntity({ entity_id: id, state: 'off' })])
        ),
        'light.desk': createTestEntity({
          attributes: { supported_color_modes: ['color_temp'] },
          entity_id: 'light.desk',
          state: 'on',
        }),
        'sensor.kitchen': createTestEntity({
          attributes: { device_class: 'temperature' },
          entity_id: 'sensor.kitchen',
          state: '21',
        }),
      },
    })

    it('starts with what needs attention, then the room with the dial', () => {
      const { views } = buildHome(hass, {}, { favorites: [], meters: {} })
      const sections = views[0]?.sections

      expect(sections).toMatchObject([
        { cards: [{ type: 'custom:porcelain-attention' }] },
        {
          cards: [
            { heading: 'Office' },
            { entity: 'light.desk', type: 'custom:porcelain-dial' },
            { entity: 'switch.office', type: 'tile' },
          ],
        },
        { cards: [{ heading: 'Hall' }, { entity: 'switch.hall' }] },
        { cards: [{ heading: 'Kitchen' }, {}, {}, {}, {}, {}, {}, {}, {}] },
        { cards: [{ heading: 'Climate' }, { type: 'custom:porcelain-rooms' }] },
      ])
    })

    it('gives the dial to a lamp that has color but no warmth', () => {
      const lamp = createTestEntity({
        attributes: { supported_color_modes: ['rgb'] },
        entity_id: 'light.desk',
        state: 'on',
      })
      const colored = { ...hass, states: { ...hass.states, 'light.desk': lamp } }

      const { views } = buildHome(colored, {}, { favorites: [], meters: {} })
      const dial = views[0]?.sections[1]?.cards[1]

      expect(dial).toEqual({ entity: 'light.desk', type: 'custom:porcelain-dial' })
    })

    it('leads from a room to the controls that did not fit', () => {
      const { views } = buildHome(hass, {}, { favorites: [], meters: {} })
      const kitchen = views[0]?.sections[3]?.cards[0]

      expect(kitchen).toMatchObject({
        badges: [{ text: '+2' }],
        tap_action: { navigation_path: expect.stringContaining('areas-kitchen') },
      })
    })

    it('does not lead to a page that this Home Assistant does not have', () => {
      const { views } = buildHome({ ...hass, panels: {} }, {}, { favorites: [], meters: {} })
      const kitchen = views[0]?.sections[3]?.cards[0]

      expect(kitchen).not.toHaveProperty('tap_action')
    })

    it('shows only favorites that exist', () => {
      const favorites = ['switch.hall', 'switch.gone']

      const { views } = buildHome(hass, {}, { favorites, meters: {} })
      const favoritesSection = views[0]?.sections[1]

      expect(favoritesSection).toMatchObject({
        cards: [{ heading: 'Favorites' }, { entity: 'switch.hall' }],
      })
    })

    it('shows energy and climate together', () => {
      const meters = { energy: ['sensor.energy'], power: ['sensor.power'] }

      const { views } = buildHome(hass, {}, { favorites: [], meters })
      const figuresSection = views[0]?.sections.at(-1)

      expect(figuresSection).toMatchObject({
        cards: [
          { heading: 'Energy and climate' },
          { type: 'custom:porcelain-power' },
          { type: 'custom:porcelain-energy' },
          { type: 'custom:porcelain-rooms' },
        ],
      })
    })

    const energyTab = { hasUsers: true, path: '/porcelain/energy' }

    it('gives energy a view with its five sections', () => {
      const meters = { power: ['sensor.power'] }

      const { views } = buildHome(hass, {}, { energyTab, favorites: [], meters })

      expect(views.at(-1)?.sections.map(({ cards }) => cards[1])).toMatchObject([
        {
          entity: 'sensor.power',
          hours_to_show: 24,
          show_figures: true,
          type: 'custom:porcelain-power',
        },
        { type: 'custom:porcelain-usage' },
        { by: 'room', type: 'custom:porcelain-ranking' },
        { by: 'device', type: 'custom:porcelain-ranking' },
        { type: 'custom:porcelain-standby' },
      ])
    })

    it('leaves out the users and the power that one meter cannot show', () => {
      const tab = { ...energyTab, hasUsers: false }

      const { views } = buildHome(hass, {}, { energyTab: tab, favorites: [], meters: {} })

      expect(views.at(-1)?.sections).toHaveLength(2)
    })

    it('leads from the power on Home to the energy view', () => {
      const meters = { power: ['sensor.power'] }

      const { views } = buildHome(hass, {}, { energyTab, favorites: [], meters })

      expect([views[0]?.badges, views[0]?.sections.at(-1)?.cards[1]]).toMatchObject([
        [{ tap_action: { navigation_path: '/porcelain/energy' } }],
        { navigation_path: '/porcelain/energy' },
      ])
    })

    it('puts what changes the air beside its history', () => {
      const thermostat = createTestEntity({
        attributes: { hvac_modes: ['off', 'heat'] },
        entity_id: 'climate.kitchen',
        state: 'heat',
      })

      const home = {
        ...hass,
        entities: {
          ...hass.entities,
          'climate.kitchen': { area_id: 'kitchen', entity_id: 'climate.kitchen' },
        },
        states: { ...hass.states, 'climate.kitchen': thermostat },
      }

      const { views } = buildHome(home, {}, { favorites: [], meters: {} })
      const [, climateView] = views

      expect(climateView).toMatchObject({
        path: 'climate',
        sections: [
          { cards: [{ heading: 'Now' }, { type: 'custom:porcelain-rooms' }] },
          { cards: [{ heading: 'History' }, { type: 'custom:porcelain-climate' }], row_span: 2 },
          { cards: [{ heading: 'Heating and air' }, { entity: 'climate.kitchen' }] },
        ],
      })
    })

    it('builds no climate page when no shown room has a reading', () => {
      const options = { hidden_areas: ['kitchen'] }

      const { views } = buildHome(hass, options, { favorites: [], meters: {} })

      expect(views).toMatchObject([{ path: 'home' }])
    })

    it('leaves no hole between favorites, the dial and the rooms', () => {
      const favorites = ['switch.hall', 'switch.office', 'switch.kitchen_0', 'switch.kitchen_1']

      const { views } = buildHome(hass, {}, { favorites, meters: {} })

      const cells = views[0]?.sections
        .slice(1, -1)
        .map(({ column_span: columns = 1, row_span: rows = 1 }) => ({ columns, rows }))

      const holes = countHoles(cells ?? [], pageColumns)

      expect(holes).toBe(0)
    })

    it('goes without what needs attention when that is switched off', () => {
      const config = { show_attention: false }
      const { views } = buildHome(createTestHass(), config, { favorites: [], meters: {} })
      const sections = views[0]?.sections

      expect(sections).toMatchObject([{ cards: [{ type: 'markdown' }] }])
    })

    it('tells the card what not to report', () => {
      const config = { ignored_devices: ['remote'], ignored_domains: ['light'] }
      const { views } = buildHome(createTestHass(), config, { favorites: [], meters: {} })
      const section = views[0]?.sections[0]

      expect(section).toMatchObject({ cards: [config] })
    })

    describe('the weather', () => {
      const weather = createTestEntity({
        attributes: { supported_features: 3 },
        entity_id: 'weather.home',
        state: 'rainy',
      })

      const rainy = { ...hass, states: { ...hass.states, 'weather.home': weather } }
      const favorites = { favorites: ['switch.hall'], meters: {} }

      it('stands above the favorites on a phone and beside them on a wider page', () => {
        const { views } = buildHome(rainy, {}, favorites)
        const sections = views[0]?.sections.slice(1, 4)

        expect(sections).toMatchObject([
          {
            cards: [{ heading: 'Weather' }, { entity: 'weather.home' }],
            visibility: [{ media_query: '(max-width: 767px)' }],
          },
          { cards: [{ heading: 'Favorites' }, {}] },
          {
            cards: [{ heading: 'Weather' }, { type: 'custom:porcelain-weather' }],
            row_span: 3,
            visibility: [{ media_query: '(min-width: 768px)' }],
          },
        ])
      })

      it('has one place without favorites', () => {
        const { views } = buildHome(rainy, {}, { favorites: [], meters: {} })
        const titles = views[0]?.sections.filter(({ cards }) => cards[0]?.heading === 'Weather')

        expect(titles).toEqual([
          {
            cards: [
              { heading: 'Weather', type: 'heading' },
              { entity: 'weather.home', type: 'custom:porcelain-weather' },
            ],
            row_span: 3,
            type: 'grid',
          },
        ])
      })

      it('takes one row without any forecast', () => {
        const calm = createTestEntity({ entity_id: 'weather.home', state: 'sunny' })
        const home = { ...hass, states: { ...hass.states, 'weather.home': calm } }

        const { views } = buildHome(home, {}, { favorites: [], meters: {} })

        expect(views[0]?.sections[1]).not.toHaveProperty('row_span')
      })

      it('hands the chosen view to the card', () => {
        const { views } = buildHome(rainy, { weather_view: 'week' }, favorites)
        const card = views[0]?.sections[1]?.cards[1]

        expect(card).toMatchObject({ view: 'week' })
      })

      it('shows the chosen entity', () => {
        const home = { ...rainy, states: { ...rainy.states, 'weather.garden': weather } }

        const { views } = buildHome(home, { weather_entity: 'weather.home' }, favorites)
        const card = views[0]?.sections[1]?.cards[1]

        expect(card).toMatchObject({ entity: 'weather.home' })
      })

      it('takes the first entity of the home that is not hidden', () => {
        const home = {
          ...rainy,
          entities: {
            ...rainy.entities,
            'weather.attic': { entity_id: 'weather.attic', hidden: true },
          },
          states: {
            ...rainy.states,
            'weather.attic': weather,
            'weather.zoo': weather,
          },
        }

        const { views } = buildHome(home, {}, favorites)
        const card = views[0]?.sections[1]?.cards[1]

        expect(card).toMatchObject({ entity: 'weather.home' })
      })

      it('becomes a badge before that of the power', () => {
        const meters = { power: ['sensor.power'] }

        const { views } = buildHome(rainy, { weather_view: 'badge' }, { favorites: [], meters })

        expect(views[0]?.badges).toMatchObject([
          { entity: 'weather.home', type: 'custom:porcelain-weather-badge' },
          { entity: 'sensor.power' },
        ])
      })

      it.each([
        ['switched off', rainy, { weather_view: 'off' as const }],
        ['the badge alone', rainy, { weather_view: 'badge' as const }],
        ['missing from the home', hass, {}],
        ['not the chosen one', rainy, { weather_entity: 'weather.gone' }],
      ])('has no section when the weather is %s', (_, home, config) => {
        const { views } = buildHome(home, config, favorites)
        const headings = views[0]?.sections.map(({ cards }) => cards[0]?.heading)

        expect(headings).not.toContain('Weather')
      })
    })

    it('says what is missing in an empty home', () => {
      const { views } = buildHome(createTestHass(), {}, { favorites: [], meters: {} })
      const sections = views[0]?.sections

      expect(sections).toMatchObject([
        { cards: [{ type: 'custom:porcelain-attention' }] },
        { cards: [{ content: expect.any(String), type: 'markdown' }] },
      ])
    })
  })
})
