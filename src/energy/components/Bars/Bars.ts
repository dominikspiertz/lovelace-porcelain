import { clsx } from 'clsx'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { findPlaceholderShare } from '../../../shared/components/Skeleton/Skeleton'
import base, { styles as baseStyles } from '../../../shared/theme/base.css'
import css, { styles } from './Bars.css'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-bars': Bars
  }
}

/**
 * One bar per value, measured against the highest. A missing value stays visible as a gap.
 */
@customElement('porcelain-bars')
export class Bars extends LitElement {
  static override styles = [baseStyles, styles]

  /**
   * Drawn as a line across the bars.
   */
  @property({ type: Number }) average = 0
  /**
   * The bar that somebody reads right now.
   */
  @property({ type: Number }) index?: number
  /**
   * How many of the newest bars stand out.
   */
  @property({ type: Number }) recent = 1
  /** Grey bars, one for each value that is on its way. */
  @property({ type: Boolean }) isLoading = false
  @property({ attribute: false }) values: (number | undefined)[] = []

  #findClass(value: number | undefined, index: number): string | undefined {
    // Zero is a value, not a gap.
    if (value === undefined) {
      return css.barsBarGap
    }

    if (index === this.index) {
      return css.barsBarShown
    }

    return index >= this.values.length - this.recent ? css.barsBarRecent : undefined
  }

  protected override render(): TemplateResult {
    const { average, values } = this
    const peak = Math.max(0, ...values.map(value => value ?? 0))

    const toShare = (value: number): string =>
      `${peak > 0 ? (Math.max(0, value) / peak) * 100 : 0}%`

    if (this.isLoading) {
      return html`
        <div class=${css.bars} aria-hidden="true">
          ${values.map(
            (_, index) => html`
              <span
                class=${clsx(base.skeleton, css.barsPlaceholder)}
                style=${styleMap({ blockSize: `${findPlaceholderShare(index)}%` })}
              ></span>
            `
          )}
        </div>
      `
    }

    return html`
      <div class=${css.bars} aria-hidden="true">
        ${values.map(
          (value, index) => html`
            <span
              class=${clsx(css.barsBar, this.#findClass(value, index))}
              style=${styleMap({ blockSize: toShare(value ?? 0) })}
            ></span>
          `
        )}
        ${
          average > 0
            ? html`
              <span
                class=${css.barsAverage}
                style=${styleMap({ insetBlockEnd: toShare(average) })}
              ></span>
            `
            : nothing
        }
      </div>
    `
  }
}
