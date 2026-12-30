/**
 * Everything Porcelain shares with Home Assistant through the page.
 */
interface PickerEntry {
  readonly description: string
  readonly name: string
  type: string
}

interface CardPickerEntry extends PickerEntry {
  preview: boolean
}

/**
 * Creates Home Assistant's own cards inside another one.
 */
interface CardHelpers {
  createCardElement: (config: {
    [option: string]: unknown
    type: string
  }) => HTMLElement & { hass?: import('./shared/utils/hass.types').Hass }
}

interface StrategyPickerEntry extends PickerEntry {
  strategyType: 'dashboard'
}

interface CustomIconSet {
  getIcon: (name: string) => Promise<{ path: string; viewBox?: string }>
  getIconList: () => Promise<{ name: string }[]>
}

declare var customCards: CardPickerEntry[] | undefined
declare var customIcons: Record<string, CustomIconSet> | undefined
declare var customStrategies: StrategyPickerEntry[] | undefined
declare var loadCardHelpers: (() => Promise<CardHelpers>) | undefined

// biome-ignore lint/style/useNamingConvention: The name comes from custom-card-helpers.
interface HASSDomEvents {
  'card-updated': undefined
  'card-visibility-changed': { value: boolean }
  'connection-status': WindowEventMap['connection-status']['detail']
}

interface WindowEventMap {
  'connection-status': CustomEvent<'connected' | 'disconnected'>
}
