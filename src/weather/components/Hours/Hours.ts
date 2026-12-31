import { clsx } from 'clsx'
import { curveMonotoneX, line } from 'd3-shape'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing, svg } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { renderSkeleton, renderSkeletonBlock } from '../../../shared/components/Skeleton/Skeleton'
import { t } from '../../../shared/i18n/i18n'
import base, { styles as baseStyles } from '../../../shared/theme/base.css'
import type { Hass } from '../../../shared/utils/hass.types'
import { findConditionIcon } from '../../utils/conditions'
import { hoursAhead, isHourly } from '../../utils/forecast'
import type { Hour } from '../../utils/forecast.types'
import { formatAmount, formatCondition, formatDegrees, formatHour } from '../../utils/format'
import css, { styles } from './Hours.css'
import '../../../shared/components/Icon/Icon'

const size = 100

/**
 * A round line of this length is a dot. Safari would squeeze one that has no length at all.
 */
const dot = 'h0.01'

/**
 * A flat day stays flat: a change of less than this many degrees does not fill the height.
 */
const leastSpan = 2

/**
 * A drizzle stays a short bar: less than this per hour never fills the height.
 */
const leastAmount = 1

const snowPattern = /snow|hail/u

/**
 * AM, PM or what a language writes for them: such a label is wider than a narrow column.
 */
const periodPattern = /\p{L}/u

interface Column {
  depth: number | undefined
  hasCurve: boolean
  /** The most rain of all hours, where any of them has an amount. */
  highest: number | undefined
  index: number
  isThinned: boolean
  label: string
}

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-hours': Hours
  }
}

/**
 * The next hours beside each other: the temperature as one curve, the condition and the rain.
 */
@customElement('porcelain-hours')
export class Hours extends LitElement {
  static override styles = [baseStyles, styles]

  @property({ attribute: false }) entity?: HassEntityState
  @property({ attribute: false }) hass?: Hass
  @property({ attribute: false }) hours: Hour[] = []
  /** The forecast has not arrived yet. */
  @property({ type: Boolean }) isLoading = false

  /**
   * Where each temperature stands in the height of the curve, from 0 at its top to 1.
   */
  #findDepths(): (number | undefined)[] {
    const values = this.hours.map(({ temperature }) => temperature)
    const known = values.filter(value => value !== undefined)
    const low = Math.min(...known)
    const high = Math.max(...known)
    const span = Math.max(high - low, leastSpan)

    return values.map(value =>
      value === undefined ? undefined : 0.5 - (value - (high + low) / 2) / span
    )
  }

  #renderCurve(depths: (number | undefined)[]): TemplateResult {
    const toX = (index: number) => ((index + 0.5) / depths.length) * size

    const draw = line<number | undefined>()
      .defined(depth => depth !== undefined)
      .x((_, index) => toX(index))
      .y(depth => (depth ?? 0) * size)
      .curve(curveMonotoneX)

    const [first] = depths

    return html`
      <svg
        class=${css.hoursCurve}
        viewBox="0 0 ${size} ${size}"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path class=${css.hoursLine} d=${draw(depths)?.replaceAll('Z', dot) ?? ''} />
        ${
          first === undefined
            ? nothing
            : svg`<path class=${clsx(css.hoursLine, css.hoursLineNow)} d="M${toX(0)} ${first * size}${dot}" />`
        }
      </svg>
    `
  }

  #renderRain({ precipitation }: Hour, highest: number, unit?: string): TemplateResult {
    const hass = this.hass as Hass

    // Now is a moment, and the hour around it has begun: no amount of its own.
    if (precipitation === undefined) {
      return html`<span class=${css.hoursRain}></span>`
    }

    return html`
      <span class=${css.hoursRain}>
        <span
          class=${clsx(css.hoursBar, precipitation === 0 && css.hoursBarDry)}
          style="--pc-share: ${precipitation / Math.max(highest, leastAmount)}"
          aria-hidden="true"
        ></span>
        <span class=${base.visuallyHidden}>${formatAmount(hass, precipitation, unit)}</span>
      </span>
    `
  }

  #renderColumn(hour: Hour, column: Column): TemplateResult {
    const { depth, hasCurve, highest, index, isThinned, label } = column
    const entity = this.entity as HassEntityState
    const hass = this.hass as Hass
    const unit = entity.attributes.precipitation_unit
    const icon = findConditionIcon(hour.condition)
    // Not the first and the last: their room would leave the card.
    const isNamed = index % 2 === 0 && index > 0 && index < this.hours.length - 1
    const isWide = isThinned && isNamed
    const isSpoken = isThinned && !(isNamed || hour.isNow)

    return html`
            <li
              class=${clsx(css.hoursColumn, isWide && css.hoursColumnWide)}
              style="--pc-column: ${index + 1}"
            >
              ${
                hasCurve
                  ? html`
                    <span class=${css.hoursHigh}>
                      ${
                        depth === undefined
                          ? nothing
                          : html`
                            <span class=${css.hoursDegrees} style="--pc-depth: ${depth}">
                              ${formatDegrees(hass, hour.temperature ?? 0)}
                            </span>
                          `
                      }
                    </span>
                  `
                  : nothing
              }
              <span class=${css.hoursSign}>
                ${
                  icon
                    ? html`
                      <porcelain-icon .name=${icon}></porcelain-icon>
                      <span class=${base.visuallyHidden}>
                        ${formatCondition(hass, entity, hour.condition ?? '')}
                      </span>
                    `
                    : nothing
                }
              </span>
              ${highest === undefined ? nothing : this.#renderRain(hour, highest, unit)}
              <small
                class=${clsx(
                  css.hoursTime,
                  hour.isNow && css.hoursNow,
                  isSpoken && [base.visuallyHidden, css.hoursTimeSpoken]
                )}
              >
                ${label}
              </small>
            </li>
          `
  }

  /**
   * Now and the hours to come, each as high as with its temperature, sign and amount.
   */
  #renderPlaceholder(): TemplateResult {
    const count = hoursAhead + 1

    return html`
      <div class=${css.hours} aria-hidden="true">
        <ul class=${css.hoursList} style="--pc-count: ${count}">
          ${Array.from(
            { length: count },
            (_, index) => html`
              <li class=${css.hoursColumn} style="--pc-column: ${index + 1}">
                <span class=${css.hoursHigh}>
                  <span class=${css.hoursDegrees} style="--pc-depth: 0.5">${renderSkeleton(2)}</span>
                </span>
                <span class=${css.hoursSign}>${renderSkeletonBlock()}</span>
                <span class=${css.hoursRain}></span>
                <small class=${css.hoursTime}>${renderSkeleton(2)}</small>
              </li>
            `
          )}
        </ul>
        <small class=${css.hoursLegend}>${renderSkeleton(24)}</small>
      </div>
    `
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.isLoading) {
      return this.#renderPlaceholder()
    }

    const { entity, hass, hours } = this

    if (!(entity && hass)) {
      return nothing
    }

    const unit = entity.attributes.precipitation_unit
    const depths = this.#findDepths()
    const amounts = hours.map(hour => hour.precipitation).filter(value => value !== undefined)
    const highest = Math.max(0, ...amounts)
    const hasCurve = depths.some(depth => depth !== undefined)
    const labels = hours.map(hour => (hour.isNow ? t('nowShort') : formatHour(hass, hour.time)))
    // Then a narrow card names every second hour only, over the room of three columns.
    const isThinned = hours.some(
      (hour, index) => !hour.isNow && periodPattern.test(labels[index] ?? '')
    )
    const isSnow = hours.some(hour => hour.precipitation && snowPattern.test(hour.condition ?? ''))

    return html`
      <div class=${css.hours}>
        <ul class=${css.hoursList} style="--pc-count: ${hours.length}">
          ${hours.map((hour, index) =>
            this.#renderColumn(hour, {
              depth: depths[index],
              hasCurve,
              highest: amounts.length > 0 ? highest : undefined,
              index,
              isThinned,
              label: labels[index] ?? '',
            })
          )}
        </ul>
        ${hasCurve ? this.#renderCurve(depths) : nothing}
        ${
          amounts.length > 0 && isHourly(hours)
            ? html`
              <small class=${css.hoursLegend}>
                ${t(isSnow ? 'precipitationPerHour' : 'rainPerHour', {
                  max: formatAmount(hass, highest, unit),
                })}
              </small>
            `
            : nothing
        }
      </div>
    `
  }
}
