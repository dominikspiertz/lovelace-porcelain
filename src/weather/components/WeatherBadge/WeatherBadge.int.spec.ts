import { describe, expect, it, mock } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { WeatherBadge } from './WeatherBadge'

const createHome = (state: string, temperature?: number) =>
  createTestHass({
    states: {
      'weather.home': createTestEntity({
        attributes: { friendly_name: 'Home', temperature },
        entity_id: 'weather.home',
        state,
      }),
    },
  })

describe('<porcelain-weather-badge>', () => {
  it.each([
    ['rainy', 8.7, 'Home, Rainy, 8.7 °C'],
    ['sunny', 9, 'Home, Sunny, 9 °C'],
    ['unavailable', undefined, 'Home, Unavailable, –'],
  ])('names the weather while it is %s', async (state, temperature, name) => {
    await renderCard(new WeatherBadge(), { entity: 'weather.home' }, createHome(state, temperature))

    const badge = screen.getByShadowRole('button', { name })

    expect(badge).toBeEnabled()
  })

  it('follows the weather', async () => {
    const badge = new WeatherBadge()
    const hass = createHome('rainy', 8)
    await renderCard(badge, { entity: 'weather.home' }, hass)

    badge.hass = { ...hass, states: createHome('sunny', 12).states }
    await badge.updateComplete

    expect(screen.getByShadowRole('button', { name: 'Home, Sunny, 12 °C' })).toBeEnabled()
  })

  it('opens the details of Home Assistant', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    await renderCard(new WeatherBadge(), { entity: 'weather.home' }, createHome('rainy', 8))

    await user.click(screen.getByShadowRole('button', { name: 'Home, Rainy, 8 °C' }))

    expect(onMoreInfo).toHaveBeenCalledTimes(1)
  })
})
