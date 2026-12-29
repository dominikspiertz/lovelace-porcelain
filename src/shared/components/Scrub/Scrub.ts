import { clamp } from 'es-toolkit'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { styles as base } from '../../theme/base.css'
import { moveByKey } from '../../utils/slider'
import css, { styles } from './Scrub.css'

/**
 * So many presses of a page key lead from one end of a chart to the other.
 */
const pagesPerChart = 7

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-scrub': Scrub
  }
}

/**
 * The transparent layer over a chart. Reports the slot under the mouse, a finger or the keys in a
 * `scrub` event, and none when nobody points at the chart any more.
 */
@customElement('porcelain-scrub')
export class Scrub extends LitElement {
  static override styles = [base, styles]

  @property({ type: Number }) count = 1
  @property({ type: Number }) index?: number
  @property() label = ''
  @property() text = ''

  #show(index: number | undefined): void {
    if (index !== this.index) {
      // Composed: the climate hears it through its charts, and moves all of them at once.
      this.dispatchEvent(
        new CustomEvent('scrub', { bubbles: true, composed: true, detail: { index } })
      )
    }
  }

  #onKeyDown(event: KeyboardEvent): void {
    const max = this.count - 1
    const page = Math.ceil(this.count / pagesPerChart)
    const index = moveByKey(event.key, this.index ?? max, { max, page, step: 1 })

    // The first slot is 0.
    if (index !== undefined) {
      event.preventDefault()
      this.#show(index)
    } else if (event.key === 'Escape') {
      this.#show(undefined)
    }
  }

  #onPointer({ clientX }: PointerEvent): void {
    const { left, width } = this.getBoundingClientRect()
    this.#show(clamp(Math.floor(((clientX - left) / width) * this.count), 0, this.count - 1))
  }

  protected override render(): TemplateResult {
    const { count, index } = this
    // The first slot is 0.
    const isPointed = index !== undefined

    return html`
      <div
        class=${css.scrub}
        role="slider"
        tabindex="0"
        aria-label=${this.label}
        aria-valuemin="1"
        aria-valuemax=${count}
        aria-valuenow=${(index ?? count - 1) + 1}
        aria-valuetext=${this.text}
        @blur=${() => this.#show(undefined)}
        @keydown=${this.#onKeyDown}
        @pointercancel=${() => this.#show(undefined)}
        @pointerdown=${this.#onPointer}
        @pointerleave=${() => this.#show(undefined)}
        @pointermove=${this.#onPointer}
      >
        ${
          isPointed
            ? html`
              <span
                class=${css.scrubLine}
                style=${styleMap({ insetInlineStart: `${((index + 0.5) / count) * 100}%` })}
              ></span>
            `
            : nothing
        }
      </div>
    `
  }
}
