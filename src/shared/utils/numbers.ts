import type { Hass } from './hass.types'

/**
 * The languages that Home Assistant's frontend takes for each number format of a profile.
 */
const formatLocales: Record<string, string[] | undefined> = {
  comma_decimal: ['en-US', 'en'],
  decimal_comma: ['de', 'es', 'it'],
  none: ['en-US'],
  quote_decimal: ['de-CH'],
  space_comma: ['fr', 'sv', 'cs'],
}

/**
 * Money and percent as Home Assistant writes numbers. Its own formatter always writes two decimals
 * of money, and a price has up to four, a year's estimate none.
 */
const format = (hass: Hass, value: number, options: Intl.NumberFormatOptions): string => {
  const { language, number_format: chosen = 'language' } = hass.locale
  const locales = chosen === 'system' ? undefined : (formatLocales[chosen] ?? language)

  return new Intl.NumberFormat(locales, {
    ...options,
    ...(chosen === 'none' && { useGrouping: false }),
  }).format(value)
}

const money = ({ config }: Hass): Intl.NumberFormatOptions => ({
  currency: config.currency,
  style: 'currency',
})

export const formatMoney = (hass: Hass, amount: number): string => format(hass, amount, money(hass))

export const formatWholeMoney = (hass: Hass, amount: number): string =>
  format(hass, amount, { ...money(hass), maximumFractionDigits: 0, minimumFractionDigits: 0 })

export const formatPrice = (hass: Hass, price: number): string =>
  `${format(hass, price, { ...money(hass), maximumFractionDigits: 4 })}/kWh`

export const formatPercent = (hass: Hass, percent: number): string =>
  format(hass, percent / 100, { maximumFractionDigits: 0, style: 'percent' })
