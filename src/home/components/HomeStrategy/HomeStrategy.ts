import { customElement } from 'lit/decorators.js'
import { t } from '../../../shared/i18n/i18n'
import { fetchPreferences } from '../../../shared/utils/energy-preferences'
import type { EnergyPreferences } from '../../../shared/utils/energy-preferences.types'
import type { Hass } from '../../../shared/utils/hass.types'
import { hasSameRegistry } from '../../../shared/utils/hass-changes'
import { parseConfig } from '../../../shared/utils/schemas'
import { buildHome, energyPath } from '../../utils/home'
import { homeSchema } from '../../utils/home.schema'
import type { EnergyTab, HomeChoice, HomeConfig } from '../../utils/home.types'
import { findMeters } from '../../utils/meters'
import type { DashboardSuggestion } from './HomeStrategy.types'
import '../HomeEditor/HomeEditor'

/**
 * One row on a tablet and a square of four on a phone.
 */
const suggestedFavorites = 4

/**
 * Not every home has the energy settings or the usage prediction, and Home goes without them then.
 */
async function fetchOptional<T>(
  hass: Hass,
  message: Parameters<Hass['callWS']>[0]
): Promise<T | undefined> {
  return await hass.callWS<T>(message).catch(() => undefined)
}

/**
 * The Energy view of this dashboard. Home Assistant puts the dashboard first in the address.
 */
const findEnergyTab = ({
  device_consumption: devices = [],
  energy_sources: sources = [],
}: EnergyPreferences): EnergyTab | undefined => {
  const grid = sources.filter(({ stat_energy_from: from, type }) => type === 'grid' && from)

  if (grid.length === 0 && devices.length === 0) {
    return
  }

  const [, dashboard = ''] = globalThis.location.pathname.split('/')

  return {
    hasUsers: devices.length > 0 || grid.length > 1,
    path: `/${dashboard || 'lovelace'}/${energyPath}`,
  }
}

const fetchMeters = async (
  hass: Hass,
  config: HomeConfig
): Promise<Pick<HomeChoice, 'energyTab' | 'meters'>> => {
  const energy = config.energy_entity ? [config.energy_entity] : undefined
  const power = config.power_entity ? [config.power_entity] : undefined
  const preferences = await fetchPreferences(hass).catch((): EnergyPreferences => ({}))
  const foundMeters = findMeters(hass, preferences)

  return {
    energyTab: findEnergyTab(preferences),
    meters: { energy: energy ?? foundMeters.energy, power: power ?? foundMeters.power },
  }
}

/**
 * The favorites of the dashboard, otherwise those already chosen on Home Assistant's own overview,
 * otherwise what this person uses most at this time of day.
 */
const fetchFavorites = async (hass: Hass, { favorites }: HomeConfig): Promise<string[]> => {
  if (favorites) {
    return favorites
  }

  const overview = await fetchOptional<{ value?: { favorite_entities?: string[] } | null }>(hass, {
    key: 'home',
    type: 'frontend/get_system_data',
  })

  const overviewFavorites = overview?.value?.favorite_entities

  if (overviewFavorites?.length) {
    return overviewFavorites
  }

  const prediction = await fetchOptional<{ entities?: string[] }>(hass, {
    type: 'usage_prediction/common_control',
  })

  return (prediction?.entities ?? [])
    .filter(id => hass.states[id] && !hass.entities[id]?.hidden)
    .slice(0, suggestedFavorites)
}

declare global {
  interface HTMLElementTagNameMap {
    'll-strategy-dashboard-porcelain-home': HomeStrategy
  }
}

/**
 * Home Assistant finds this class by its tag and never puts it on the page.
 */
@customElement('ll-strategy-dashboard-porcelain-home')
export class HomeStrategy extends HTMLElement {
  static getConfigElement(): HTMLElement {
    return document.createElement('porcelain-home-editor')
  }

  static getCreateSuggestions(): DashboardSuggestion {
    return { icon: 'mdi:home', title: t('home') }
  }

  /**
   * Home follows new rooms and devices, and its headings follow the language.
   */
  static shouldRegenerate(_config: unknown, previous: Hass, next: Hass): boolean {
    return !hasSameRegistry(previous, next) || previous.locale.language !== next.locale.language
  }

  static async generate(options: unknown, hass: Hass): Promise<{ views: object[] }> {
    // Before that most devices are missing, and Home would look as if they were gone.
    if (hass.config.state === 'NOT_RUNNING') {
      return { views: [{ sections: [{ cards: [{ type: 'starting' }] }], type: 'sections' }] }
    }

    const config = parseConfig(homeSchema, options)

    const [favorites, energy] = await Promise.all([
      fetchFavorites(hass, config),
      fetchMeters(hass, config),
    ])

    return buildHome(hass, config, { favorites, ...energy })
  }
}
