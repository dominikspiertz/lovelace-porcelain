import { afterEach, describe, expect, it } from 'bun:test'
import { xor } from 'es-toolkit'
import de from './de.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }
import { t } from './i18n'

describe('i18n', () => {
  afterEach(() => {
    document.documentElement.lang = 'en'
  })

  it('has every text in both languages', () => {
    const missing = xor(Object.keys(de), Object.keys(en))
    expect(missing).toEqual([])
  })

  describe('t', () => {
    it.each([
      ['German', 'de-DE', 'Wärme'],
      ['English for a language it does not know', 'sv', 'Warmth'],
    ])('writes %s', (_, language, expected) => {
      document.documentElement.lang = language

      const result = t('warmth')

      expect(result).toBe(expected)
    })
  })
})
