import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { styles as base } from '../../../shared/theme/base.css'
import { emptyValue } from '../../../shared/utils/format'
import css, { styles } from './Figure.css'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-figure': Figure
  }
}

/**
 * A large number with its unit, and the line above it that says what it is and from when.
 */
@customElement('porcelain-figure')
export class Figure extends LitElement {
  static override styles = [base, styles]

  @property() label = ''
  @property({ attribute: false }) note: TemplateResult | string = ''
  @property() unit = ''
  @property({ attribute: false }) value?: TemplateResult | string

  protected override render(): TemplateResult {
    const { label, note, unit, value } = this

    return html`
      <div class=${css.figure}>
        <small>${label}</small>
        <small>${note}</small>
      </div>
      <output class=${css.figureValue} data-level=${value ? 'normal' : 'muted'}
        >${value || emptyValue}<sup class=${css.figureUnit}>${unit}</sup></output
      >
    `
  }
}
