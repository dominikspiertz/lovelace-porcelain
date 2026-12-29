import { afterEach, describe, expect, it, setSystemTime } from 'bun:test'
import { fireEvent } from 'custom-card-helpers'
import { screen } from 'shadow-dom-testing-library'
import { createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Greeting } from './Greeting'

describe('<porcelain-greeting>', () => {
  afterEach(() => {
    setSystemTime()
    document.documentElement.lang = 'en'
  })

  it.each([
    ['04:59', 'Good evening'],
    ['05:00', 'Good morning'],
    ['12:00', 'Good afternoon'],
    ['18:00', 'Good evening'],
  ])('greets at %s in Berlin with %s', async (time, greeting) => {
    setSystemTime(new Date(`2026-12-29T${time}:00+01:00`))

    await renderCard(new Greeting(), {}, createTestHass())
    const title = screen.getByShadowRole('heading', { level: 1 })

    expect(title).toHaveTextContent(greeting)
  })

  it('shows the day', async () => {
    setSystemTime(new Date('2026-12-29T12:00:00Z'))

    await renderCard(new Greeting(), {}, createTestHass())
    const day = screen.getByShadowText('Tuesday, December 29')

    expect(day).toBeInTheDocument()
  })

  it('greets in the language of the person', async () => {
    setSystemTime(new Date('2026-12-29T19:00:00Z'))
    document.documentElement.lang = 'de'

    await renderCard(new Greeting(), {}, createTestHass({ locale: { language: 'de' } }))
    const title = screen.getByShadowRole('heading', { level: 1 })

    expect(title).toHaveTextContent('Guten Abend')
  })

  it('greets anew when a phone wakes up later', async () => {
    setSystemTime(new Date('2026-12-29T08:00:00Z'))
    await renderCard(new Greeting(), {}, createTestHass())
    setSystemTime(new Date('2026-12-29T19:00:00Z'))

    fireEvent(globalThis.window, 'connection-status', 'connected')
    const title = await screen.findByShadowRole('heading', { name: 'Good evening' })

    expect(title).toBeInTheDocument()
  })

  it('waits while Home Assistant is not reachable', async () => {
    const greeting = new Greeting()
    setSystemTime(new Date('2026-12-29T08:00:00Z'))
    await renderCard(greeting, {}, createTestHass())
    setSystemTime(new Date('2026-12-29T19:00:00Z'))

    fireEvent(globalThis.window, 'connection-status', 'disconnected')
    await greeting.updateComplete
    const title = screen.getByShadowRole('heading', { level: 1 })

    expect(title).toHaveTextContent('Good morning')
  })
})
