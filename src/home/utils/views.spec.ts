import { describe, expect, it } from 'bun:test'
import { createTestEntity, createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { buildHome } from './home'
import type { HomeConfig } from './home.types'

describe('the views of Home', () => {
  const createLamp = (entityId: string, mode: string) =>
    createTestEntity({
      attributes: { supported_color_modes: [mode] },
      entity_id: entityId,
      state: 'on',
    })

  const hass = createTestHass({
    areas: { office: { area_id: 'office', name: 'Office' } },
    entities: {
      'light.a_desk': { area_id: 'office', entity_id: 'light.a_desk' },
      'light.b_shelf': { area_id: 'office', entity_id: 'light.b_shelf' },
      'light.c_hall': { area_id: 'office', entity_id: 'light.c_hall' },
      'light.d_hidden': { area_id: 'office', entity_id: 'light.d_hidden', hidden: true },
      'switch.kettle': { area_id: 'office', entity_id: 'switch.kettle' },
    },
    states: {
      'light.a_desk': createLamp('light.a_desk', 'color_temp'),
      'light.b_shelf': createLamp('light.b_shelf', 'hs'),
      'light.c_hall': createLamp('light.c_hall', 'brightness'),
      'light.d_hidden': createLamp('light.d_hidden', 'hs'),
      'switch.kettle': createTestEntity({ entity_id: 'switch.kettle', state: 'off' }),
    },
  })

  /**
   * What each device of the office is shown as: a dial, a slider, a switch or a small tile.
   */
  const showOffice = (config: HomeConfig, favorites: string[] = []) => {
    const { views } = buildHome(hass, config, { favorites, meters: {} })
    const sections = views[0]?.sections ?? []
    const office = sections.find(({ cards }) => cards[0]?.heading === 'Office')

    return Object.fromEntries(
      (office?.cards.slice(1) ?? []).map(card => {
        const kinds: Record<string, string> = {
          'custom:porcelain-dial': 'dial',
          'custom:porcelain-tile': 'switch',
        }
        const isSlider =
          card.grid_options?.rows === 2 && card.features?.[0]?.type === 'light-brightness'

        return [card.entity, kinds[card.type] ?? (isSlider ? 'slider' : 'tile')]
      })
    )
  }

  const chosen = (entity: string, view: 'auto' | 'dial' | 'slider' | 'switch') => ({
    device_views: [{ entity, view }],
  })

  it('gives one lamp a dial by itself', () => {
    const result = showOffice({})

    expect(result).toEqual({
      'light.a_desk': 'dial',
      'light.b_shelf': 'tile',
      'light.c_hall': 'tile',
    })
  })

  it('shows a chosen dial in place of the automatic one', () => {
    const result = showOffice(chosen('light.b_shelf', 'dial'))

    expect(result).toMatchObject({ 'light.a_desk': 'tile', 'light.b_shelf': 'dial' })
  })

  it.each([
    ['cannot show a dial', 'light.c_hall'],
    ['does not exist', 'light.gone'],
    ['is hidden', 'light.d_hidden'],
  ])('keeps the automatic dial when the device chosen for one %s', (_, entity) => {
    const result = showOffice(chosen(entity, 'dial'), ['light.d_hidden'])

    expect(result).toMatchObject({ 'light.a_desk': 'dial' })
  })

  it('shows several dials in one room', () => {
    const result = showOffice({
      device_views: [
        { entity: 'light.a_desk', view: 'dial' },
        { entity: 'light.b_shelf', view: 'dial' },
      ],
    })

    expect(result).toMatchObject({ 'light.a_desk': 'dial', 'light.b_shelf': 'dial' })
  })

  it('shows all lights in the view for all lights, as far as they can', () => {
    const result = showOffice({ light_view: 'dial' })

    expect(result).toEqual({
      'light.a_desk': 'dial',
      'light.b_shelf': 'dial',
      'light.c_hall': 'tile',
      'switch.kettle': 'tile',
    })
  })

  it('lets a device of its own choice beat the view for all lights', () => {
    const result = showOffice({ light_view: 'slider', ...chosen('light.a_desk', 'switch') })

    expect(result).toMatchObject({ 'light.a_desk': 'switch', 'light.b_shelf': 'slider' })
  })

  it('leaves a device automatic when it cannot show its view', () => {
    const result = showOffice(chosen('light.c_hall', 'dial'))

    expect(result).toMatchObject({ 'light.c_hall': 'tile' })
  })

  it('shows a plug as a switch', () => {
    const result = showOffice({
      device_views: [
        { entity: 'light.a_desk', view: 'switch' },
        { entity: 'switch.kettle', view: 'switch' },
      ],
    })

    expect(result).toMatchObject({ 'switch.kettle': 'switch' })
  })

  it('takes the older lamp in place of the automatic one', () => {
    const result = showOffice({ lamp: 'light.b_shelf' })

    expect(result).toMatchObject({ 'light.a_desk': 'tile', 'light.b_shelf': 'dial' })
  })

  it('keeps the dial of the older lamp that can only be dimmed', () => {
    const result = showOffice({ lamp: 'light.c_hall' })

    expect(result).toMatchObject({ 'light.c_hall': 'dial' })
  })

  it('lets the list beat the older lamp', () => {
    const result = showOffice({ lamp: 'light.a_desk', ...chosen('light.a_desk', 'slider') })

    expect(result).toMatchObject({ 'light.a_desk': 'slider' })
  })

  it('sets a switch beside a dial as high as its neighbours need', () => {
    const result = showOffice(chosen('light.b_shelf', 'switch'))

    expect(result).toEqual({
      'light.a_desk': 'dial',
      'light.b_shelf': 'switch',
      'light.c_hall': 'tile',
      'switch.kettle': 'tile',
    })
  })

  it('shows a favorite with its slider', () => {
    const { views } = buildHome(hass, chosen('light.a_desk', 'slider'), {
      favorites: ['light.a_desk'],
      meters: {},
    })

    const favorite = views[0]?.sections[1]?.cards[1]

    expect(favorite).toMatchObject({ features: [{ type: 'light-brightness' }], type: 'tile' })
  })
})
