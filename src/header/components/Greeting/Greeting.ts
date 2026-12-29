import type { TemplateResult } from 'lit'
import { html } from 'lit'
import { customElement } from 'lit/decorators.js'
import { z } from 'zod/mini'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import { formatDate, toZonedDate } from '../../../shared/utils/dates'
import { createConfigForm } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import css, { styles } from './Greeting.css'

/**
 * The hour from which each greeting fits, the latest first. The night belongs to the evening.
 */
const greetings: [hour: number, greeting: TextKey][] = [
  [18, 'evening'],
  [12, 'afternoon'],
  [5, 'morning'],
  [0, 'evening'],
]

const findGreeting = (hour: number): TextKey =>
  greetings.find(([from]) => hour >= from)?.[1] ?? 'evening'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-greeting': Greeting
  }
}

@customElement('porcelain-greeting')
export class Greeting extends Card {
  static override styles = [...Card.styles, styles]

  protected readonly schema = z.object({})
  protected override readonly cardSize = 2
  protected override readonly gridOptions: GridOptions = { columns: 12, rows: 'auto' }
  /**
   * Nothing in the house has to change for a new day.
   */
  protected readonly refresh = new Refresh(this, () => this.requestUpdate(), 1)

  /**
   * It has no options. Without a form, Home Assistant would also hide its own for the layout.
   */
  static getConfigForm(): ConfigForm {
    return createConfigForm()
  }

  protected override render(): TemplateResult {
    const now = toZonedDate(this.hass, Date.now())

    return html`
      <div class=${css.greeting}>
        <small>${formatDate(this.hass, now, { day: 'numeric', month: 'long', weekday: 'long' })}</small>
        <h1>${t(findGreeting(now.getHours()))}</h1>
      </div>
    `
  }
}
