import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { iconShapes } from '../../icons/icons'
import type { IconName } from '../../icons/icons.types'
import { styles as base } from '../../theme/base.css'
import css, { styles } from './Icon.css'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-icon': Icon
  }
}

@customElement('porcelain-icon')
export class Icon extends LitElement {
  static override styles = [base, styles]

  @property() name: IconName = 'plug'

  protected override render(): TemplateResult {
    const { body, parts } = iconShapes[this.name]

    return html`
      <svg class=${css.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path class=${css.iconLine} d=${body} />
        <path class=${css.iconLine} d=${parts} />
      </svg>
    `
  }
}
