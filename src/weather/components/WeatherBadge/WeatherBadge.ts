import { fireEvent } from 'custom-card-helpers'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import type { z } from 'zod/mini'
import { Card } from '../../../shared/components/Card/Card'
import { isReachable } from '../../../shared/utils/entities'
import { emptyValue, formatName, formatReading, formatState } from '../../../shared/utils/format'
import { findConditionIcon } from '../../utils/conditions'
import { readValue } from '../../utils/forecast'
import css, { styles } from './WeatherBadge.css'
import { weatherBadgeSchema } from './WeatherBadge.schema'
import '../../../shared/components/Icon/Icon'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-weather-badge': WeatherBadge
  }
}

/**
 * The weather beside the greeting of Home. A badge of our own, since the one of Home Assistant takes
 * a fixed icon, which would not follow the weather.
 */
@customElement('porcelain-weather-badge')
export class WeatherBadge extends Card<z.output<typeof weatherBadgeSchema>> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = weatherBadgeSchema

  protected override get entityIds(): string[] {
    return [this.config.entity]
  }

  protected override render(): TemplateResult {
    const { entity: entityId } = this.config
    const entity = this.hass.states[entityId]
    const icon = findConditionIcon(entity?.state)

    const temperature = isReachable(entity) ? readValue(entity.attributes.temperature) : undefined

    const text =
      temperature === undefined
        ? emptyValue
        : formatReading(
            this.hass,
            temperature,
            entity?.attributes.temperature_unit ?? '°C',
            Number.isInteger(temperature) ? 0 : 1
          )

    const name = formatName(this.hass, entity, undefined, entityId)

    return html`
      <ha-card class=${css.badge}>
        <button
          type="button"
          class=${css.badgeOpen}
          aria-label="${name}, ${formatState(this.hass, entity)}, ${text}"
          ?disabled=${!entity}
          @click=${() => fireEvent(this, 'hass-more-info', { entityId })}
        >
          ${
            icon
              ? html`<porcelain-icon class=${css.badgeSign} .name=${icon}></porcelain-icon>`
              : nothing
          }
          <span>${text}</span>
        </button>
      </ha-card>
    `
  }
}
