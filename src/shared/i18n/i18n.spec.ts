import { afterEach, describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import { mapValues, uniq, xor } from 'es-toolkit'
import en from './en.json' with { type: 'json' }
import { clockFrom, clockTo, joinTexts, labelText, limitAfterArticle, t } from './i18n'

type Texts = Record<string, string>

const codes = [...new Glob('*.json').scanSync(import.meta.dir)]
  .map(file => file.slice(0, -'.json'.length))
  .sort((a, b) => a.localeCompare(b))
const files: [string, Texts][] = await Promise.all(
  codes.map(async code => [code, (await import(`./${code}.json`)).default])
)

const plural = /_(?:zero|one|two|few|many|other)$/u
const english: Texts = en
const bases = uniq(Object.keys(english).map(key => key.replace(plural, '')))

/**
 * A plural text has one key per form that the language knows.
 */
const listKeys = (code: string): string[] =>
  bases.flatMap(base =>
    base in english
      ? [base]
      : new Intl.PluralRules(code).resolvedOptions().pluralCategories.map(form => `${base}_${form}`)
  )

/**
 * What a translation has to take over as it is: values and the targets of links.
 */
const listPlaceholders = (text = ''): string[] =>
  (text.match(/\{+[^{}]*\}+|\]\([^)]*\)/gu) ?? []).sort((a, b) => a.localeCompare(b))

/**
 * The singular may write its number itself, unless the language also uses it for other numbers.
 */
const writesNumber = (code: string, key: string, text: string): boolean => {
  const rules = new Intl.PluralRules(code)
  const isOnlyOne = [0, 1, 21, 101].every(
    count => (rules.select(count) === 'one') === (count === 1)
  )

  return key.endsWith('_one') && isOnlyOne && listPlaceholders(text).length === 0
}

describe('i18n', () => {
  afterEach(() => {
    document.documentElement.lang = 'en'
  })

  describe.each(files)('%s', (code, texts) => {
    it('has every text and no other', () => {
      const result = xor(Object.keys(texts), listKeys(code))

      expect(result).toEqual([])
    })

    it('keeps the placeholders of the English texts', () => {
      const result = mapValues(texts, (text, key) =>
        writesNumber(code, key, text) ? 'as English' : listPlaceholders(text)
      )

      expect(result).toEqual(
        mapValues(texts, (text, key) =>
          writesNumber(code, key, text)
            ? 'as English'
            : listPlaceholders(english[plural.test(key) ? key.replace(plural, '_other') : key])
        )
      )
    })

    it('leaves no text empty', () => {
      const result = Object.keys(texts).filter(key => !texts[key]?.trim())

      expect(result).toEqual([])
    })

    it('is offered to Home Assistant', () => {
      document.documentElement.lang = code

      const result = t('yesterday')

      expect(result).toBe(texts.yesterday ?? '')
    })
  })

  describe('clockTo', () => {
    it.each([
      ['en', '01:00', '01:00'],
      ['es', '17:00', 'las 17:00'],
      ['es', '01:00', 'la 01:00'],
      ['es', '1:00 p. m.', 'la 1:00 p. m.'],
      ['es', '10:00', 'las 10:00'],
      ['it', '17:00', 'alle 17:00'],
      ['it', '1:00 PM', 'all’1:00 PM'],
      ['it', '11:00', 'alle 11:00'],
    ])('writes %s before %s', (language, time, expected) => {
      document.documentElement.lang = language

      const result = clockTo(time)

      expect(result).toBe(expected)
    })
  })

  describe('clockFrom', () => {
    it.each([
      ['es', '17:00', 'las 17:00'],
      ['es', '1:00 a. m.', 'la 1:00 a. m.'],
      ['it', '17:00', 'dalle 17:00'],
      ['it', '01:00', 'dall’01:00'],
    ])('writes %s before %s', (language, time, expected) => {
      document.documentElement.lang = language

      const result = clockFrom(time)

      expect(result).toBe(expected)
    })
  })

  describe('limitAfterArticle', () => {
    it.each([
      ['en', '80%', '80%'],
      ['it', '70%', 'il 70%'],
      ['it', '80%', 'l’80%'],
      ['it', '85 %', 'l’85 %'],
      ['it', '8%', 'l’8%'],
      ['it', '11%', 'l’11%'],
      ['it', '18%', 'il 18%'],
      ['it', '100%', 'il 100%'],
    ])('writes %s before %s', (language, limit, expected) => {
      document.documentElement.lang = language

      const result = limitAfterArticle(limit)

      expect(result).toBe(expected)
    })
  })

  describe('joinTexts', () => {
    it.each([
      ['en', 'A, B'],
      ['zh-Hans', 'A、B'],
    ])('puts the comma of %s between texts', (language, expected) => {
      document.documentElement.lang = language

      const result = joinTexts('A', 'B')

      expect(result).toBe(expected)
    })
  })

  describe('labelText', () => {
    it.each([
      ['en', 'A: B'],
      ['fr', 'A\u00a0: B'],
      ['zh-Hans', 'A：B'],
    ])('puts the colon of %s after a label', (language, expected) => {
      document.documentElement.lang = language

      const result = labelText('A', 'B')

      expect(result).toBe(expected)
    })
  })

  describe('t', () => {
    it.each([
      ['German for a regional code', 'de-DE', 'Wärme'],
      ['Spanish for Latin America', 'es-419', 'Calidez'],
      ['Simplified Chinese', 'zh-Hans', '色温'],
      ['English rather than Simplified Chinese for Traditional', 'zh-Hant', 'Warmth'],
      ['English for a language it does not know', 'sv', 'Warmth'],
    ])('writes %s', (_, language, expected) => {
      document.documentElement.lang = language

      const result = t('warmth')

      expect(result).toBe(expected)
    })

    it.each([
      [1, '1 urządzenie'],
      [3, '3 urządzenia'],
      [5, '5 urządzeń'],
    ])('counts %i devices in Polish', (count, expected) => {
      document.documentElement.lang = 'pl'

      const result = t('deviceCount', { count })

      expect(result).toBe(expected)
    })
  })
})
