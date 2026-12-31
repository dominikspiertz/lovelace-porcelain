import { afterEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { fireEvent } from 'custom-card-helpers'
import { range } from 'es-toolkit'
import { screen } from 'shadow-dom-testing-library'
import type { Hass } from '../../../shared/utils/hass.types'
import { isBusy } from '../../../shared/utils/testing/busy'
import { createTestEntity, createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import type { Forecast, ForecastMessage } from '../../../shared/utils/weather.types'
import { Weather } from './Weather'

const start = Date.parse('2026-12-30T20:00:00+01:00')

const hourly: Forecast[] = [1, 0.9, 0.8, 1, 0.8, 1.1, 0, 0, 0].map((precipitation, index) => ({
  condition: precipitation ? 'rainy' : 'cloudy',
  datetime: new Date(start + index * 3_600_000).toISOString(),
  precipitation,
  temperature: 8,
}))

const daily: Forecast[] = range(3).map(index => ({
  condition: 'rainy',
  datetime: new Date(Date.parse('2026-12-30T12:00:00+01:00') + index * 86_400_000).toISOString(),
  precipitation: 6.7 + index,
  temperature: 9 - index,
  templow: 8 - 2 * index,
}))

const createHome = (
  { features = 3, state = 'rainy' } = {},
  forecasts: Partial<Record<string, Forecast[] | null>> = { daily, hourly },
  unsubscribe = mock(async () => await Promise.resolve())
): Hass => {
  const hass = createTestHass({
    states: {
      'weather.home': createTestEntity({
        attributes: { friendly_name: 'Home', supported_features: features, temperature: 8.7 },
        entity_id: 'weather.home',
        state,
      }),
    },
  })

  spyOn(hass.connection, 'subscribeMessage').mockImplementation(async (callback, message) => {
    const { forecast_type: type } = message as unknown as { forecast_type: 'daily' | 'hourly' }

    // A type that is left out has not been answered yet.
    if (type in forecasts) {
      callback({ forecast: forecasts[type] ?? null, type } satisfies ForecastMessage as never)
    }

    return await Promise.resolve(unsubscribe)
  })

  return hass
}

const show = async (view: string | undefined, hass: Hass): Promise<Weather> => {
  setSystemTime(new Date('2026-12-30T20:30:00+01:00'))
  const card = new Weather()
  await renderCard(card, { entity: 'weather.home', ...(view && { view }) }, hass)
  await card.updateComplete

  return card
}

describe('<porcelain-weather>', () => {
  afterEach(() => {
    setSystemTime()
    document.documentElement.lang = 'en'
  })

  it.each([
    'Home',
    'Today',
    '8.7°',
    'Rainy',
    'High 9°',
    'Low 8°',
    '6.7 mm today',
    'Rain until 02:00, then mostly dry',
    'Now',
    'Rain per hour, up to 1.1 mm',
  ])('shows %s today', async text => {
    await show(undefined, createHome())

    // The condition also names the icons of the hours, for a screen reader.
    const [result] = screen.getAllByShadowText(text)

    expect(result).toBeInTheDocument()
  })

  it('names the bars of the hours also when none of them brings rain', async () => {
    const dry = hourly.map(hour => ({ ...hour, precipitation: 0 }))

    await show('today', createHome(undefined, { hourly: dry }))
    const result = screen.getByShadowText('Rain per hour, up to 0.0 mm')

    expect(result).toBeInTheDocument()
  })

  it('writes the sentence in the language of the person', async () => {
    document.documentElement.lang = 'de'

    await show('today', createHome())

    expect(screen.getByShadowText('Regen bis 02:00, danach meist trocken')).toBeInTheDocument()
  })

  it.each(['Now and the next days', 'Thu', 'Fri', '7.7 mm', '4°'])(
    'shows %s in the week',
    async text => {
      await show('week', createHome())

      const result = screen.getByShadowText(text)

      expect(result).toBeInTheDocument()
    }
  )

  it('has no hours in the week', async () => {
    await show('week', createHome())

    const result = screen.queryByShadowText('Now')

    expect(result).not.toBeInTheDocument()
  })

  it('waits for the days before it shows the hours in their place', async () => {
    await show('week', createHome(undefined, { hourly }))

    const result = screen.queryByShadowText('02:00', { exact: true })

    expect(result).not.toBeInTheDocument()
  })

  it('shows today where the entity has no days for a week', async () => {
    await show('week', createHome({ features: 2 }, { hourly }))

    const result = screen.getByShadowText('Today')

    expect(result).toBeInTheDocument()
  })

  it.each(['High 9°', 'Rain until 02:00'])('has no %s without daily', async text => {
    await show('today', createHome({ features: 2 }, { daily: null, hourly: [] }))

    const result = screen.queryByShadowText(text, { exact: false })

    expect(result).not.toBeInTheDocument()
  })

  it('shows only the current weather without any forecast', async () => {
    await show(undefined, createHome({ features: 0 }))

    const result = screen.getByShadowText('Now')

    expect(result).toBeInTheDocument()
  })

  it('leaves out rain that the forecast lacks', async () => {
    const dry = hourly.map(({ precipitation: _, ...hour }) => hour)

    await show('today', createHome({ features: 2 }, { hourly: dry }))

    expect(screen.queryByShadowText('mm', { exact: false })).not.toBeInTheDocument()
  })

  it('has no low in a week without one', async () => {
    const highs = daily.map(({ precipitation: _, templow: __, ...day }) => day)

    await show('week', createHome({ features: 1 }, { daily: highs }))

    expect(screen.queryByShadowText('6°')).not.toBeInTheDocument()
  })

  it('shows a dash while the entity does not answer', async () => {
    await show('week', createHome({ state: 'unavailable' }))

    const result = screen.getByShadowText('–')

    expect(result).toBeInTheDocument()
  })

  it('says that the entity is missing', async () => {
    await show(undefined, createTestHass())

    const result = screen.getByShadowText('Entity not found')

    expect(result).toBeInTheDocument()
  })

  it('opens the details of Home Assistant', async () => {
    const user = userEvent.setup()
    const onMoreInfo = mock()
    document.body.addEventListener('hass-more-info', onMoreInfo, { once: true })
    await show(undefined, createHome())

    await user.click(screen.getByShadowRole('button', { name: 'Home' }))

    expect(onMoreInfo).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ detail: { entityId: 'weather.home' } })
    )
  })

  it('subscribes to both forecasts once', async () => {
    const hass = createHome()
    const card = await show(undefined, hass)

    card.requestUpdate()
    await card.updateComplete

    expect(hass.connection.subscribeMessage).toHaveBeenCalledTimes(2)
  })

  it('ends its subscriptions when it leaves the page', async () => {
    const unsubscribe = mock(async () => await Promise.resolve())
    const card = await show(undefined, createHome({}, { daily, hourly }, unsubscribe))

    card.remove()
    await Promise.resolve()

    expect(unsubscribe).toHaveBeenCalledTimes(2)
  })

  it('subscribes anew when it comes back', async () => {
    const hass = createHome()
    const card = await show(undefined, hass)

    card.remove()
    document.body.append(card)
    await card.updateComplete

    expect(hass.connection.subscribeMessage).toHaveBeenCalledTimes(4)
  })

  it('subscribes to nothing after it has left the page', async () => {
    const hass = createHome()
    const card = await show(undefined, hass)

    card.remove()
    card.requestUpdate()
    await card.updateComplete

    expect(hass.connection.subscribeMessage).toHaveBeenCalledTimes(2)
  })

  it('shows the current weather when Home Assistant refuses a forecast', async () => {
    const hass = createHome()
    spyOn(hass.connection, 'subscribeMessage').mockRejectedValue(new Error('not found'))

    await show(undefined, hass)

    expect(screen.getByShadowText('8.7°')).toBeInTheDocument()
  })

  it('moves on with the hours after a phone has slept', async () => {
    const card = await show(undefined, createHome({ state: 'cloudy' }))
    setSystemTime(new Date('2026-12-31T03:30:00+01:00'))

    fireEvent(globalThis.window, 'connection-status', 'connected')
    await card.updateComplete

    expect(screen.getByShadowText('No rain until 05:00')).toBeInTheDocument()
  })

  it('says that it is loading until the forecast is there', async () => {
    await show(undefined, createHome({}, {}))

    const result = isBusy()

    expect(result).toBe(true)
  })

  it('holds the room of the days until they arrive', async () => {
    await show('week', createHome({}, {}))

    const result = screen.getByShadowText('Now and the next days')

    expect(result).toBeInTheDocument()
  })

  it('stops loading when the forecast is refused', async () => {
    const hass = createHome()
    spyOn(hass.connection, 'subscribeMessage').mockRejectedValue(new Error('not found'))
    const card = await show(undefined, hass)

    await new Promise(resolve => setTimeout(resolve))
    await card.updateComplete
    const result = isBusy()

    expect(result).toBe(false)
  })
})
