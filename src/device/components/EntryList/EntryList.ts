import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import base, { styles as baseStyles } from '../../../shared/theme/base.css'
import css, { styles } from './EntryList.css'
import type { Entry } from './EntryList.types'
import '../../../shared/components/Icon/Icon'

const renderBattery = (battery: string): TemplateResult => html`
  <porcelain-icon name="battery"></porcelain-icon>
  <span class=${base.visuallyHidden}>${battery}</span>
`

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-entry-list': EntryList
  }
}

/**
 * Rows of things with their reading, in as many columns as fit.
 */
@customElement('porcelain-entry-list')
export class EntryList extends LitElement {
  static override styles = [baseStyles, styles]

  @property({ attribute: false }) entries: Entry[] = []

  /**
   * How many columns the width makes room for, also those that no entry stands in.
   */
  countColumns(): number {
    const list = this.renderRoot?.querySelector('ul')

    return list ? getComputedStyle(list).gridTemplateColumns.split(' ').length : 1
  }

  protected override render(): TemplateResult {
    return html`
      <ul class=${css.entriesList}>
        ${this.entries.map(
          ({ battery, entityId, level = 'muted', name, note, text }) => html`
            <li class=${css.entriesEntry}>
              <button
                type="button"
                class=${css.entriesRow}
                ?disabled=${!entityId}
                @click=${() => fireEvent(this, 'hass-more-info', { entityId })}
              >
                <span class=${css.entriesSubject}>
                  <strong>${name}</strong>
                  ${note ? html`<small>${note}</small>` : nothing}
                </span>
                <span class=${css.entriesReading} data-level=${level}>
                  ${battery ? renderBattery(battery) : nothing} ${text}
                </span>
              </button>
            </li>
          `
        )}
      </ul>
    `
  }
}
