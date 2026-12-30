import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { fireEvent } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Dial } from './Dial'

describe('<porcelain-dial>', () => {
  // A twentieth of this range, which is one press of an arrow key, is 100 Kelvin.
  const lamp = createTestEntity({
    attributes: {
      brightness: 128,
      color_temp_kelvin: 3200,
      friendly_name: 'Desk lamp',
      max_color_temp_kelvin: 4200,
      min_color_temp_kelvin: 2200,
      supported_color_modes: ['color_temp'],
    },
    entity_id: 'light.desk',
    state: 'on',
  })

  const config = { entity: 'light.desk' }

  it('shows the warmth that the lamp reports', async () => {
    const hass = createTestHass({ states: { 'light.desk': lamp } })

    await renderCard(new Dial(), config, hass)
    const slider = screen.getByShadowRole('slider', { name: 'Warmth' })

    expect(slider).toHaveAttribute('aria-valuetext', '3200 Kelvin')
  })

  it('tells the hue of a color lamp in degrees', async () => {
    const attributes = { ...lamp.attributes, hs_color: [210, 100], supported_color_modes: ['hs'] }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })

    await renderCard(new Dial(), config, hass)
    const slider = screen.getByShadowRole('slider', { name: 'Color' })

    expect(slider).toHaveAttribute('aria-valuetext', '210°')
  })

  it('writes the digits of the hue into the knob, without the degree sign', async () => {
    const attributes = { ...lamp.attributes, hs_color: [210, 100], supported_color_modes: ['hs'] }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })

    await renderCard(new Dial(), config, hass)
    const number = screen.getByShadowText('210')

    expect(number).toBeInTheDocument()
  })

  it('says that a color lamp shines white instead of naming a hue', async () => {
    const attributes = {
      ...lamp.attributes,
      color_mode: 'color_temp',
      hs_color: [28, 66],
      supported_color_modes: ['color_temp', 'hs'],
    }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })

    await renderCard(new Dial(), config, hass)
    const slider = screen.getByShadowRole('slider', { name: 'Color' })

    expect(slider).toHaveAttribute('aria-valuetext', 'White')
  })

  it('writes White into the knob of a color lamp that shines white', async () => {
    const attributes = {
      ...lamp.attributes,
      color_mode: 'white',
      supported_color_modes: ['hs', 'white'],
    }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })

    await renderCard(new Dial(), config, hass)
    const caption = screen.getByShadowText('White')

    expect(caption).toBeInTheDocument()
  })

  it.each([
    ['with white diodes', ['color_temp', 'hs'], { color_temp_kelvin: 4000 }],
    ['that only mixes colors', ['hs'], { hs_color: [0, 0] }],
  ])('turns a color lamp %s white', async (_, modes, data) => {
    const user = userEvent.setup()
    const attributes = { ...lamp.attributes, hs_color: [210, 100], supported_color_modes: modes }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })
    const callService = spyOn(hass, 'callService')
    await renderCard(new Dial(), config, hass)

    await user.click(screen.getByShadowRole('button', { name: 'White' }))

    expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_on', {
      ...data,
      entity_id: 'light.desk',
    })
  })

  it('keeps the white within what the lamp can do', async () => {
    const user = userEvent.setup()
    const attributes = {
      ...lamp.attributes,
      hs_color: [210, 100],
      max_color_temp_kelvin: 3500,
      supported_color_modes: ['color_temp', 'hs'],
    }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })
    const callService = spyOn(hass, 'callService')
    await renderCard(new Dial(), config, hass)

    await user.click(screen.getByShadowRole('button', { name: 'White' }))

    expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_on', {
      color_temp_kelvin: 3500,
      entity_id: 'light.desk',
    })
  })

  it('shows the white button as pressed while the lamp shines white', async () => {
    const attributes = { ...lamp.attributes, hs_color: [0, 0], supported_color_modes: ['hs'] }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })

    await renderCard(new Dial(), config, hass)
    const button = screen.getByShadowRole('button', { name: 'White' })

    expect(button).toHaveAttribute('aria-pressed', 'true')
  })

  it('sets the color of a color lamp, red at the start included', async () => {
    const user = userEvent.setup()
    const attributes = { ...lamp.attributes, hs_color: [5, 100], supported_color_modes: ['xy'] }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })
    const callService = spyOn(hass, 'callService')
    await renderCard(new Dial(), config, hass)
    screen.getByShadowRole('slider', { name: 'Color' }).focus()

    await user.keyboard('{Home}')

    expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_on', {
      entity_id: 'light.desk',
      hs_color: [0, 100],
    })
  })

  it('says that the lamp is missing', async () => {
    await renderCard(new Dial(), config, createTestHass())
    const message = screen.getByShadowText('Entity not found')

    expect(message).toBeInTheDocument()
  })

  it('offers a lamp without warmth only its glow', async () => {
    const attributes = { ...lamp.attributes, supported_color_modes: ['brightness'] }
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, attributes } } })

    await renderCard(new Dial(), config, hass)
    const slider = screen.getByShadowRole('slider', { name: 'Glow' })

    expect(slider).toHaveAttribute('aria-valuetext', '50 Percent')
  })

  it('shows no old value for a lamp that is not reachable', async () => {
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, state: 'unavailable' } } })

    await renderCard(new Dial(), config, hass)
    const slider = screen.getByShadowRole('slider', { name: 'Warmth' })

    expect(slider).toHaveAttribute('aria-valuetext', 'Unavailable')
  })

  it('leaves a lamp that is not reachable alone', async () => {
    const user = userEvent.setup()
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, state: 'unavailable' } } })
    const callService = spyOn(hass, 'callService')
    await renderCard(new Dial(), config, hass)
    screen.getByShadowRole('slider').focus()

    await user.keyboard('{ArrowRight}')

    expect(callService).not.toHaveBeenCalled()
  })

  it.each([
    ['on', 'turn_off'],
    ['off', 'turn_on'],
  ])('switches a lamp that is %s with %s', async (state, service) => {
    const user = userEvent.setup()
    const hass = createTestHass({ states: { 'light.desk': { ...lamp, state } } })
    const callService = spyOn(hass, 'callService')
    await renderCard(new Dial(), config, hass)

    await user.click(screen.getByShadowRole('switch', { name: 'Desk lamp' }))

    expect(callService).toHaveBeenNthCalledWith(1, 'light', service, { entity_id: 'light.desk' })
  })

  it('opens the details of the lamp', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    const hass = createTestHass({ states: { 'light.desk': lamp } })
    await renderCard(new Dial(), config, hass)

    await user.click(screen.getByShadowRole('button', { name: 'Desk lamp' }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'light.desk' } })
    )
  })

  describe('a person at the scale', () => {
    it.each([
      ['{ArrowRight}', 3100],
      ['{ArrowLeft}', 3300],
      ['{PageUp}', 2800],
      ['{Home}', 4200],
      ['{End}', 2200],
    ])('sets the lamp with %s to %d Kelvin', async (key, kelvin) => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      const callService = spyOn(hass, 'callService')
      await renderCard(new Dial(), config, hass)
      screen.getByShadowRole('slider').focus()

      await user.keyboard(key)

      expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_on', {
        color_temp_kelvin: kelvin,
        entity_id: 'light.desk',
      })
    })

    it('sees the chosen value before the lamp has reported it', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      await renderCard(new Dial(), config, hass)
      screen.getByShadowRole('slider').focus()

      await user.keyboard('{ArrowRight}')
      const slider = screen.getByShadowRole('slider')

      expect(slider).toHaveAttribute('aria-valuetext', '3100 Kelvin')
    })

    it('sees the reported value again when the lamp does not obey', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      spyOn(hass, 'callService').mockRejectedValueOnce(new Error('No connection to the lamp'))
      await renderCard(new Dial(), config, hass)
      screen.getByShadowRole('slider').focus()

      await user.keyboard('{ArrowRight}')
      const slider = screen.getByShadowRole('slider')

      expect(slider).toHaveAttribute('aria-valuetext', '3200 Kelvin')
    })

    it('sees what the lamp made of the choice', async () => {
      const user = userEvent.setup()
      const dial = new Dial()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      await renderCard(dial, config, hass)
      screen.getByShadowRole('slider').focus()
      await user.keyboard('{ArrowRight}')

      const attributes = { ...lamp.attributes, color_temp_kelvin: 3125 }
      dial.hass = { ...hass, states: { 'light.desk': { ...lamp, attributes } } }
      await dial.updateComplete
      const slider = screen.getByShadowRole('slider')

      expect(slider).toHaveAttribute('aria-valuetext', '3125 Kelvin')
    })

    it('sets the brightness after a change to glow', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      const callService = spyOn(hass, 'callService')
      await renderCard(new Dial(), config, hass)
      await user.click(screen.getByShadowRole('button', { name: 'Glow' }))
      screen.getByShadowRole('slider', { name: 'Glow' }).focus()

      await user.keyboard('{End}')

      expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_on', {
        brightness_pct: 100,
        entity_id: 'light.desk',
      })
    })
  })

  describe('a mouse on the ring', () => {
    beforeEach(() => {
      // happy-dom has no layout, so the ring gets a place on the page.
      spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 200, 200)
      )
    })

    it('sets the lamp where it lets go', async () => {
      const user = userEvent.setup()
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      const callService = spyOn(hass, 'callService')
      await renderCard(new Dial(), config, hass)
      const target = screen.getByShadowRole('slider')

      await user.pointer([
        // biome-ignore lint/security/noSecrets: This is the syntax of user-event.
        { coords: { clientX: 100, clientY: 0 }, keys: '[MouseLeft>]', target },
        { coords: { clientX: 200, clientY: 100 }, target },
        { coords: { clientX: 200, clientY: 100 }, keys: '[/MouseLeft]', target },
      ])

      // Three o'clock is five sixths of the way from the coldest to the warmest light.
      expect(callService).toHaveBeenNthCalledWith(1, 'light', 'turn_on', {
        color_temp_kelvin: 2550,
        entity_id: 'light.desk',
      })
    })

    it('sets nothing when the system takes the pointer away', async () => {
      const hass = createTestHass({ states: { 'light.desk': lamp } })
      await renderCard(new Dial(), config, hass)
      const slider = screen.getByShadowRole('slider')

      fireEvent.pointerDown(slider, { clientX: 100, clientY: 0, pointerType: 'mouse' })
      fireEvent.pointerCancel(slider)
      await screen.findByShadowText('3200')

      expect(slider).toHaveAttribute('aria-valuetext', '3200 Kelvin')
    })
  })

  describe('the figures below', () => {
    it('shows the state of each sensor under its name', async () => {
      const power = createTestEntity({
        attributes: { unit_of_measurement: 'W' },
        entity_id: 'sensor.power',
        state: '9',
      })

      const hass = createTestHass({ states: { 'light.desk': lamp, 'sensor.power': power } })
      const stats = [{ entity: 'sensor.power', name: 'Power' }]

      await renderCard(new Dial(), { ...config, stats }, hass)
      const reading = screen.getByShadowText('9 W')

      expect(reading).toHaveTextContent('9 W')
    })

    it.each(['unavailable', 'unknown'])('shows a dash for a sensor that is %s', async state => {
      const power = createTestEntity({ entity_id: 'sensor.power', state })
      const hass = createTestHass({ states: { 'light.desk': lamp, 'sensor.power': power } })
      const stats = [{ entity: 'sensor.power', name: 'Power' }]

      await renderCard(new Dial(), { ...config, stats }, hass)
      const reading = screen.getByShadowText('–')

      expect(reading).toBeInTheDocument()
    })
  })
})
