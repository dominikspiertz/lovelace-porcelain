import { clsx } from 'clsx'
import { curveMonotoneX, line } from 'd3-shape'
import { clamp } from 'es-toolkit'
import type { SVGTemplateResult, TemplateResult } from 'lit'
import { html, LitElement, nothing, svg } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { styles as base } from '../../../shared/theme/base.css'
import { findHumidityBorders } from '../../../shared/utils/humidity'
import { Level } from '../../../shared/utils/level.types'
import { findExtremes } from '../../utils/readings'
import type { SlotReadings } from '../../utils/readings.types'
import css, { styles } from './Trace.css'

const width = 100

const height = 48

const padding = 5

/**
 * A round line of this length is a dot. Safari would squeeze one that has no length at all.
 */
const dot = 'h0.01'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-trace': Trace
  }
}

/**
 * The readings of one room around their own middle: as a curve, or as one stroke per day from the
 * lowest to the highest. Every trace of a chart has the same span, so a restless room looks restless.
 */
@customElement('porcelain-trace')
export class Trace extends LitElement {
  static override styles = [base, styles]

  @property({ type: Boolean }) isDaily = false
  @property({ type: Boolean }) isLimitShown = false
  @property({ type: Number }) limit?: number
  @property({ attribute: false }) readings: SlotReadings = []
  @property({ type: Number }) span = 1

  readonly #toX = (index: number): number => ((index + 0.5) / this.readings.length) * width

  readonly #toY = (value: number): number => {
    const { high, low } = findExtremes(this.readings) ?? { high: 0, low: 0 }

    return height / 2 - ((value - (high + low) / 2) / this.span) * (height - 2 * padding)
  }

  #drawCurve(): string | undefined {
    const draw = line<SlotReadings[number]>()
      .defined(reading => !!reading)
      .x((_, index) => this.#toX(index))
      .y(reading => this.#toY(reading?.mean ?? 0))
      .curve(curveMonotoneX)

    // d3 closes a reading that stands alone between two gaps.
    return draw(this.readings)?.replaceAll('Z', dot)
  }

  #drawDays(): string {
    return this.readings
      .map((reading, index) =>
        reading
          ? `M${this.#toX(index)} ${this.#toY(reading.high)}V${this.#toY(reading.low)}${dot}`
          : ''
      )
      .join('')
  }

  /**
   * Colors the line itself where the humidity leaves the normal range: once per level, each cut to
   * the heights of that level. Not one gradient: WebKit does not move it along with a line whose
   * stroke does not scale, so it shifts as far as the page is scrolled and colors whole lines.
   */
  #renderLevels(limit: number, path: string): SVGTemplateResult[] {
    // The line reaches a little beyond the drawing, so the outermost levels do too.
    const top = -height
    const bottom = 2 * height

    const edges = [
      top,
      ...findHumidityBorders(limit).map(border => clamp(this.#toY(border), top, bottom)),
      bottom,
    ]

    const levels = [Level.Danger, Level.Warning, 'normal', Level.Warning, Level.Danger]

    return levels.map((level, index) => {
      const from = edges[index] ?? top
      const to = edges[index + 1] ?? bottom

      return svg`
        <clipPath id="level-${index}">
          <rect x=${-width} y=${from} width=${3 * width} height=${to - from} />
        </clipPath>
        <path
          class=${css.traceLine}
          clip-path="url(#level-${index})"
          data-level=${level}
          d=${path}
          stroke="currentColor"
        />
      `
    })
  }

  protected override render(): TemplateResult {
    const { isDaily, isLimitShown, limit, readings } = this
    const newest = readings.at(-1)
    const path = (isDaily ? this.#drawDays() : this.#drawCurve()) ?? ''

    return html`
      <svg
        class=${clsx(css.trace, isDaily && css.traceDaily)}
        viewBox="0 0 ${width} ${height}"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        ${
          limit && isLimitShown
            ? svg`<path class=${clsx(css.traceLine, css.traceLineLimit)} d="M0 ${this.#toY(limit)}H${width}" />`
            : nothing
        }
        ${
          limit
            ? this.#renderLevels(limit, path)
            : svg`<path class=${css.traceLine} stroke="currentColor" d=${path} />`
        }
        ${
          newest && !isDaily
            ? svg`
              <path
                class=${clsx(css.traceLine, css.traceLineNewest)}
                d="M${this.#toX(readings.length - 1)} ${this.#toY(newest.mean)}${dot}"
              />
            `
            : nothing
        }
      </svg>
    `
  }
}
