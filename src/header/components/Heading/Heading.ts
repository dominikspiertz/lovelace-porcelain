import { clsx } from 'clsx'
import type { TemplateResult } from 'lit'
import { html } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import type { GridOptions } from '../../../shared/components/Card/Card.types'
import { createConfigForm } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { formatName } from '../../../shared/utils/format'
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

  static getConfigForm(): ConfigForm {
    return createConfigForm({ name: 'name', required: true, selector: { text: {} } })
  }

  static getStubConfig(): HeadingConfig {
    return { name: 'Porcelain' }
  }

  protected override render(): TemplateResult {
    // Within a section it needs the distance that Home Assistant puts between two sections.
    const isFollowing = !!this.parentElement?.parentElement?.previousElementSibling

    return html`
      <h2 class=${clsx(css.heading, isFollowing && css.headingFollowing)}>
        ${formatName(this.hass, undefined, this.config.name)}
      </h2>
    `
  }
}
