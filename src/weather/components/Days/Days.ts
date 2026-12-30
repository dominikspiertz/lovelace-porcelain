import { clamp } from 'es-toolkit'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import { t } from '../../../shared/i18n/i18n'
import base, { styles as baseStyles } from '../../../shared/theme/base.css'
import { formatDate } from '../../../shared/utils/dates'
import type { Hass } from '../../../shared/utils/hass.types'
import { findConditionIcon } from '../../utils/conditions'
import { findRange, maxDays, readValue } from '../../utils/forecast'
import type { Day, Range } from '../../utils/forecast.types'
import { formatAmount, formatCondition, formatDegrees } from '../../utils/format'
import css, { styles } from './Days.css'
import '../../../shared/components/Icon/Icon'

/**
 * Where a temperature stands on the scale of all days, in percent.
 */
const place = ({ high, low }: Range, value: number): number =>
  high === low ? 50 : (clamp(value - low, 0, high - low) / (high - low)) * 100

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-days': Days
  }
}

/**
 * One row per day, with a bar from its lowest to its highest temperature.
 */
@customElement('porcelain-days')
export class Days extends LitElement {
  static override styles = [baseStyles, styles]

  @property({ attribute: false }) days: Day[] = []
  @property({ attribute: false }) entity?: HassEntityState
  @property({ attribute: false }) hass?: Hass
  /** The forecast has not arrived yet. */
  @property({ type: Boolean }) isLoading = false

  #renderTrack({ high, isToday, low }: Day, range: Range): TemplateResult {
    const current = readValue(this.entity?.attributes.temperature)

    return html`
      <span class=${css.daysTrack} aria-hidden="true">
        ${
          high === undefined || low === undefined
            ? nothing
            : html`
              <span
                class=${css.daysSpan}
                style="--pc-from: ${place(range, low)}%; --pc-to: ${place(range, high)}%"
              ></span>
            `
        }
        ${
          isToday && current !== undefined
            ? html`<span class=${css.daysDot} style="--pc-at: ${place(range, current)}%"></span>`
            : nothing
        }
      </span>
    `
  }

  #renderPlaceholder(): TemplateResult {
    return html`
      <ul class=${css.days} aria-hidden="true">
        ${Array.from(
          { length: maxDays },
          () => html`
            <li class=${css.daysRow}>
              <strong>${renderSkeleton(3)}</strong>
              <span class=${css.daysSign}></span>
              <small></small>
              <span class=${css.daysLow}>${renderSkeleton(2)}</span>
              <span class=${css.daysTrack}></span>
              <span class=${css.daysNumber}>${renderSkeleton(2)}</span>
            </li>
          `
        )}
      </ul>
    `
  }

  protected override render(): TemplateResult | typeof nothing {
    if (this.isLoading) {
      return this.#renderPlaceholder()
    }

    const { days, entity, hass } = this

    if (!(entity && hass)) {
      return nothing
    }

    const hasAmount = days.some(day => day.precipitation !== undefined)
    // Without any low there is nothing to draw a range from, and the column goes.
    const range = days.some(day => day.low !== undefined) ? findRange(days) : undefined

    return html`
      <ul class=${css.days}>
        ${days.map(day => {
          const { forecast, high, isToday, low, precipitation, time } = day
          const icon = findConditionIcon(forecast.condition)

          return html`
            <li class=${css.daysRow}>
              <strong>
                ${isToday ? t('today') : formatDate(hass, time, { weekday: 'short' })}
              </strong>
              <span class=${css.daysSign}>
                ${
                  icon
                    ? html`
                      <porcelain-icon .name=${icon}></porcelain-icon>
                      <span class=${base.visuallyHidden}>
                        ${formatCondition(hass, entity, forecast.condition ?? '')}
                      </span>
                    `
                    : nothing
                }
              </span>
              <small class=${css.daysNumber}>
                ${
                  hasAmount && precipitation !== undefined
                    ? formatAmount(hass, precipitation, entity.attributes.precipitation_unit)
                    : ''
                }
              </small>
              <span class=${css.daysLow}>
                ${range && low !== undefined ? formatDegrees(hass, low) : ''}
              </span>
              ${range ? this.#renderTrack(day, range) : html`<span></span>`}
              <span class=${css.daysNumber}>
                ${high === undefined ? '' : formatDegrees(hass, high)}
              </span>
            </li>
          `
        })}
      </ul>
    `
  }
}
