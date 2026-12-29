import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { styles as base } from '../../../shared/theme/base.css'
import css, { styles } from './Switch.css'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-switch': Switch
  }
}

/**
 * Shows what the entity reports. A click bubbles to the card, which asks the entity to change.
 */
@customElement('porcelain-switch')
export class Switch extends LitElement {
  static override styles = [base, styles]

  @property({ type: Boolean }) isOn = false
  @property() label = ''

  protected override render(): TemplateResult {
    return html`
      <button
        type="button"
        class=${css.switch}
        role="switch"
        aria-checked=${this.isOn}
        aria-label=${this.label}
      >
        <span class=${css.switchTrack}></span>
      </button>
    `
  }
}
