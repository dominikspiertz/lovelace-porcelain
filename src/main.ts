import { suggestTiles } from './control/utils/suggest'
import type { CardTexts } from './main.types'
import { t } from './shared/i18n/i18n'
import { iconSet } from './shared/icons/icon-set'
import { suggestWeather } from './weather/utils/suggest'
import './climate/components/Climate/Climate'
import './climate/components/Rooms/Rooms'
import './control/components/Dial/Dial'
import './control/components/Tile/Tile'
import './device/components/Attention/Attention'
import './device/components/Devices/Devices'
import './energy/components/Consumers/Consumers'
import './energy/components/Energy/Energy'
import './energy/components/EnergyHistory/EnergyHistory'
import './energy/components/Power/Power'
import './energy/components/Ranking/Ranking'
import './energy/components/Standby/Standby'
import './energy/components/Usage/Usage'
import './header/components/Greeting/Greeting'
import './header/components/Heading/Heading'
import './home/components/HomeStrategy/HomeStrategy'
import './weather/components/Weather/Weather'
import './weather/components/WeatherBadge/WeatherBadge'

/**
 * Cards as long as the home itself are too tall for a preview in the card picker.
 */
const cards: Record<string, CardTexts> = {
  attention: { description: 'cardAttentionInfo', name: 'cardAttention' },
  climate: { description: 'cardClimateInfo', hasPreview: false, name: 'cardClimate' },
  consumers: { description: 'cardConsumersInfo', name: 'cardConsumers' },
  devices: { description: 'cardDevicesInfo', hasPreview: false, name: 'cardDevices' },
  dial: { description: 'cardDialInfo', name: 'cardDial' },
  energy: { description: 'cardEnergyInfo', name: 'cardEnergy' },
  'energy-history': { description: 'cardEnergyHistoryInfo', name: 'cardEnergyHistory' },
  greeting: { description: 'cardGreetingInfo', name: 'cardGreeting' },
  heading: { description: 'cardHeadingInfo', name: 'cardHeading' },
  power: { description: 'cardPowerInfo', name: 'cardPower' },
  ranking: { description: 'cardRankingInfo', name: 'cardRanking' },
  rooms: { description: 'cardRoomsInfo', name: 'cardRooms' },
  standby: { description: 'cardStandbyInfo', name: 'cardStandby' },
  tile: { description: 'cardTileInfo', name: 'cardTile' },
  usage: { description: 'cardUsageInfo', hasPreview: false, name: 'cardUsage' },
  weather: { description: 'cardWeatherInfo', name: 'cardWeather' },
}

const fonts = document.createElement('link')
fonts.href = new URL('fonts.css', import.meta.url).href
fonts.rel = 'stylesheet'
document.head.append(fonts)

// Home Assistant writes the language on the page after it has loaded this file, so the pickers below
// ask for their texts only when somebody opens them.
globalThis.customCards ??= []

globalThis.customCards.push(
  ...Object.entries(cards).map(([type, { description, hasPreview = true, name }]) => ({
    get description() {
      return t(description)
    },
    get name() {
      return `Porcelain ${t(name)}`
    },
    preview: hasPreview,
    type: `porcelain-${type}`,
    ...(type === 'tile' && { getEntitySuggestion: suggestTiles }),
    ...(type === 'weather' && { getEntitySuggestion: suggestWeather }),
  }))
)

globalThis.customStrategies ??= []

globalThis.customStrategies.push({
  get description() {
    return t('homeDescription')
  },
  get name() {
    return `Porcelain ${t('home')}`
  },
  strategyType: 'dashboard',
  type: 'porcelain-home',
})

globalThis.customIcons ??= {}
globalThis.customIcons.porcelain = iconSet
