import { LitElement } from 'lit'
import { state } from 'lit/decorators.js'
import type { z } from 'zod/mini'
import { styles as base } from '../../theme/base.css'
import { styles as card } from '../../theme/card.css'
import { styles as theme } from '../../theme/theme.css'
import type { Hass } from '../../utils/hass.types'
import { hasSameHome, hasSameLanguage } from '../../utils/hass-changes'
import { parseConfig } from '../../utils/schemas'
import type { CardChanges, GridOptions } from './Card.types'

/**
 * What every card shares: the styles, the checked options and the updates from Home Assistant, which
 * hands over a new object on every state change in the house.
 */
export abstract class Card<T extends object = object> extends LitElement {
  static override styles = [theme, base, card]

  protected abstract readonly schema: z.ZodMiniType<T>
  protected readonly cardSize: number = 6
  protected readonly gridOptions: GridOptions = { columns: 12, min_columns: 6, rows: 'auto' }
  @state() protected config!: T
  #hass!: Hass

  get hass(): Hass {
    return this.#hass
  }

  /**
   * Asks for a drawing only when something the card shows has changed. Not a job for `shouldUpdate`:
   * a history that arrives together with a state of another entity would be refused with it.
   */
  set hass(hass: Hass) {
    const previous = this.#hass
    this.#hass = hass

    const isUnchanged =
      previous &&
      this.config &&
      hasSameHome(previous, hass) &&
      hasSameLanguage(previous, hass) &&
      this.entityIds.every(id => previous.states[id] === hass.states[id])

    if (!isUnchanged) {
      this.requestUpdate('hass', previous)
    }
  }

  /**
   * The entities whose states the card shows.
   */
  protected get entityIds(): string[] {
    return []
  }

  setConfig(config: unknown): void {
    this.config = parseConfig(this.schema, config)
  }

  getCardSize(): number {
    return this.cardSize
  }

  getGridOptions(): GridOptions {
    return this.gridOptions
  }

  /**
   * Looks up the rooms and devices that the card shows. Runs before the first drawing and when the
   * options, a room or a device changed, but not for a state.
   */
  protected readRegistry?(): void

  protected override shouldUpdate(): boolean {
    return !!(this.#hass && this.config)
  }

  protected override willUpdate(changed: CardChanges<T>): void {
    const previous = changed.get('hass')
    const isNewHome = changed.has('hass') && !(previous && hasSameHome(previous, this.#hass))

    if (changed.has('config') || isNewHome) {
      this.readRegistry?.()
    }
  }
}
