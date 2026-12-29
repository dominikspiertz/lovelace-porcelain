import i18next from 'i18next'
import de from './de.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }
import type { TextKey } from './i18n.types'

i18next.init({
  fallbackLng: 'en',
  initAsync: false,
  // Lit escapes every text that it writes into the page.
  interpolation: { escapeValue: false },
  resources: { de: { translation: de }, en: { translation: en } },
})

/**
 * Home Assistant writes the language of the person on the page.
 */
export const t = (key: TextKey, values?: Record<string, number | string>): string =>
  i18next.t(key, { ...values, lng: document.documentElement.lang })
