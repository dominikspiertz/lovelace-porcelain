import { describe, expect, it } from 'bun:test'
import { screen } from 'shadow-dom-testing-library'
import { createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import { renderCard } from '../../../shared/utils/testing/render-card'
import { Heading } from './Heading'

describe('<porcelain-heading>', () => {
  it.each([
    ['one text for everybody', 'Garden', 'Garden'],
    ['the text in the language of the person', { de: 'Garten', en: 'Garden' }, 'Garten'],
  ])('shows %s', async (_, name, text) => {
    await renderCard(new Heading(), { name }, createTestHass({ locale: { language: 'de' } }))
    const heading = screen.getByShadowRole('heading', { level: 2 })

    expect(heading).toHaveTextContent(text)
  })

  it('names the chosen period beside it', async () => {
    await renderCard(new Heading(), { name: 'Rooms', period: true, plain: true }, createTestHass())

    const result = screen.getByShadowText('This week')

    expect(result).toBeInTheDocument()
  })

  it('refuses to be without a text', () => {
    const chooseNothing = () => new Heading().setConfig({})
    expect(chooseNothing).toThrow('name')
  })
})
