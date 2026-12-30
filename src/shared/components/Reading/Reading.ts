import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, LitElement } from 'lit'
import { customElement, property } from 'lit/decorators.js'
import { t } from '../../i18n/i18n'
import base, { styles } from '../../theme/base.css'
import { readNumber } from '../../utils/entities'
import { findHumidityLevel } from '../../utils/humidity'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-reading': Reading
  }
}

/**
 * The state of a sensor, colored where humidity is off. Screen readers get that as a hidden word.
 */
@customElement('porcelain-reading')
export class Reading extends LitElement {
  static override styles = styles

  @property({ attribute: false }) entity?: HassEntityState
  @property({ type: Number }) limit?: number
  @property() text = ''

  protected override render(): TemplateResult | string {
    const isHumidity = this.entity?.attributes.device_class === 'humidity'
    const percent = isHumidity ? readNumber(this.entity) : undefined
    // 0 % is a reading too.
    const level = percent === undefined ? undefined : findHumidityLevel(percent, this.limit)

    return level
      ? html`<span data-level=${level.level}>${this.text}<span class=${base.visuallyHidden}>${t('separator')}${t(level.label)}</span></span>`
      : this.text
  }
}
