import { clsx } from 'clsx'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { SharedPeriod } from '../../../shared/controllers/period'
import { createConfigForm } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { formatName } from '../../../shared/utils/format'
import { describePeriod } from '../../../shared/utils/period'
import css, { styles } from './Heading.css'
import { headingSchema } from './Heading.schema'
import type { HeadingConfig } from './Heading.types'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-heading': Heading
  }
}

@customElement('porcelain-heading')
export class Heading extends Card<HeadingConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = headingSchema
  protected override readonly cardSize = 1
  protected override readonly gridOptions: GridOptions = { columns: 'full', rows: 'auto' }

  readonly #period = new SharedPeriod(this)

  static getConfigForm(): ConfigForm {
    return createConfigForm({ name: 'name', required: true, selector: { text: {} } })
  }

  static getStubConfig(): HeadingConfig {
    return { name: 'Porcelain' }
  }

  protected override render(): TemplateResult {
    // Within a section it needs the distance that Home Assistant puts between two sections.
    const { name, period, plain } = this.config
    const isFollowing = !!this.parentElement?.parentElement?.previousElementSibling

    return html`
      <div
        class=${clsx(css.heading, plain && css.headingPlain, !plain && isFollowing && css.headingFollowing)}
      >
        <h2>${formatName(this.hass, undefined, name)}</h2>
        ${
          period
            ? html`<small class=${css.headingPeriod}
                >${describePeriod(this.hass, this.#period.read(this.hass)).title}</small
              >`
            : nothing
        }
      </div>
    `
  }
}
