import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { t } from '../../i18n/i18n'
import type { TextKey } from '../../i18n/i18n.types'
import { styles as base } from '../../theme/base.css'
import css, { styles } from './Segments.css'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-segments': Segments
  }
}

/**
 * A row of buttons of which one is pressed. Reports the pressed one in a `segment` event.
 */
@customElement('porcelain-segments')
export class Segments extends LitElement {
  static override styles = [base, styles]

  @property({ type: Boolean }) disabled = false
  @property() label = t('timeRange')
  @property({ attribute: false }) options: TextKey[] = []
  @property() selected?: TextKey

  #select(detail: TextKey): void {
    if (detail !== this.selected) {
      this.dispatchEvent(new CustomEvent('segment', { detail }))
    }
  }

  protected override render(): TemplateResult {
    return html`
      <div class=${css.segments} role="group" aria-label=${this.label}>
        ${this.options.map(
          option => html`
            <button
              type="button"
              class=${css.segmentsButton}
              aria-pressed=${option === this.selected}
              ?disabled=${this.disabled}
              @click=${() => this.#select(option)}
            >
              <span class=${css.segmentsLabel}>${t(option)}</span>
            </button>
          `
        )}
      </div>
    `
  }
}
