import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { styles as base } from '../../theme/base.css'
import css, { styles } from './Stats.css'
import type { Stat } from './Stats.types'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-stats': Stats
  }
}

/**
 * Figures side by side under a chart or a control.
 */
@customElement('porcelain-stats')
export class Stats extends LitElement {
  static override styles = [base, styles]

  @property({ attribute: false }) stats: Stat[] = []

  protected override render(): TemplateResult {
    return html`
      <div class=${css.stats}>
        ${this.stats.map(
          ({ label, value }) => html`
            <div class=${css.statsStat}>
              <small>${label}</small>
              <span class=${css.statsValue}>${value}</span>
            </div>
          `
        )}
      </div>
    `
  }
}
