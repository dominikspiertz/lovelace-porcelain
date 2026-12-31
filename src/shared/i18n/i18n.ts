import i18next from 'i18next'
import de from './de.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }
import es from './es.json' with { type: 'json' }
import fr from './fr.json' with { type: 'json' }
import type { TextKey } from './i18n.types'
import it from './it.json' with { type: 'json' }
import nl from './nl.json' with { type: 'json' }
import pl from './pl.json' with { type: 'json' }
import zhHans from './zh-Hans.json' with { type: 'json' }

/**
 * Every language by the code that Home Assistant uses for it.
 */
export const languages = { de, en, es, fr, it, nl, pl, 'zh-Hans': zhHans }

i18next.init({
  // A regional code first takes its base language: es-419 reads es. Without one, it reads English.
  fallbackLng: 'en',
  initAsync: false,
  // Lit escapes every text that it writes into the page.
  interpolation: { escapeValue: false },
  resources: Object.fromEntries(
    Object.entries(languages).map(([code, translation]) => [code, { translation }])
  ),
})

/**
 * Home Assistant writes the language of the person on the page.
 */
export const t = (key: TextKey, values?: Record<string, number | string>): string =>
  i18next.t(key, { ...values, lng: document.documentElement.lang })

/**
 * Texts in a row, with the comma of the language.
 */
export const joinTexts = (...texts: string[]): string => texts.join(t('separator'))

/**
 * One o'clock, which Spanish and Italian give an article of its own.
 */
const oneOClockPattern = /^0?1(?!\d)/u

/**
 * A clock time to follow "from": Spanish and Italian put an article before it.
 */
export const clockFrom = (time: string): string =>
  t(oneOClockPattern.test(time) ? 'clockFromOne' : 'clockFrom', { time })

/**
 * A clock time to follow "until", with its article.
 */
export const clockTo = (time: string): string =>
  t(oneOClockPattern.test(time) ? 'clockToOne' : 'clockTo', { time })

/**
 * The numbers that Italian says with a vowel first: 1, 8, 11 and the eighties.
 */
const vowelNumberPattern = /^(?:1|11|8\d?)(?!\d)/u

/**
 * A limit to follow "above": Italian puts an article before it.
 */
export const limitAfterArticle = (limit: string): string =>
  t(vowelNumberPattern.test(limit) ? 'limitAfterShortArticle' : 'limitAfterArticle', { limit })

/**
 * A text and what it stands for, with the colon of the language.
 */
export const labelText = (label: string, text: string): string => t('labelled', { label, text })
