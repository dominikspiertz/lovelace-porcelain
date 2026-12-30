import { Task, TaskStatus } from '@lit/task'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import { renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import { createEntity, emptyValue } from '../../../shared/utils/format'
import { formatWholeMoney } from '../../../shared/utils/numbers'
import { fetchEnergy } from '../../../shared/utils/statistics'
import { formatUse } from '../../utils/format'
import { fetchSetup } from '../../utils/setup'
import { findStandbyInterval, standbyDays, toStandby } from '../../utils/standby'
import css, { styles } from './Standby.css'
import { standbySchema } from './Standby.schema'
import '../Figure/Figure'

const about = '≈\u00a0'

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-standby': Standby
  }
}

/**
 * An estimate of what runs all the time, and what that adds up to.
 */
@customElement('porcelain-standby')
export class Standby extends Card {
  static override styles = [...Card.styles, styles]

  protected readonly schema = standbySchema
  protected override readonly cardSize = 4

  readonly #standby = new Task(this, {
    args: (): [] => [],
    task: async () => {
      const setup = await fetchSetup(this.hass)
      const ids = [...setup.grid, ...(setup.grid.length > 0 ? [] : setup.devices)].flatMap(
        ({ cost, id }) => (cost ? [id, cost] : [id])
      )
      const statistics = await fetchEnergy(this.hass, {
        ids,
        ...findStandbyInterval(this.hass),
      })

      return { standby: toStandby(this.hass, setup, statistics) }
    },
  })
  // An estimate over 30 days hardly moves within an hour.
  protected readonly refresh = new Refresh(this, () => this.#standby.run(), 60)

  static getStubConfig(): object {
    return {}
  }

  #describeEmpty(): string {
    const { status, value } = this.#standby

    if (status === TaskStatus.ERROR) {
      return this.hass.localize('ui.components.history_charts.error')
    }

    return value ? t('tooFewDays') : ''
  }

  protected override render(): TemplateResult {
    const { hass } = this
    const standby = this.#standby.value?.standby
    const isLoading = !this.#standby.value && this.#standby.status !== TaskStatus.ERROR
    const parts = standby
      ? hass.formatEntityStateToParts(createEntity(standby.watts.toFixed(0), 'W'))
      : []
    const findPart = (type: string): string => parts.find(part => part.type === type)?.value ?? ''

    const loadingRows = isLoading
      ? [t('aDay'), t('aYear'), t('costYear')].map(label => [label, renderSkeleton(7)] as const)
      : []
    const rows = standby
      ? [
          [t('aDay'), formatUse(hass, standby.perDay)],
          [t('aYear'), formatUse(hass, standby.perYear)],
          ...(standby.costPerYear === undefined
            ? []
            : [[t('costYear'), formatWholeMoney(hass, standby.costPerYear)]]),
        ].map(([label, value]) => [label, `${about}${value}`] as const)
      : loadingRows

    return html`
      <ha-card aria-busy=${isLoading ? 'true' : nothing}>
        <porcelain-figure
          .label=${t('estimate')}
          .note=${t('lastDays', { days: standbyDays })}
          .unit=${findPart('unit')}
          .value=${
            standby ? `${about}${findPart('value')}` : isLoading ? renderSkeleton(5) : emptyValue
          }
        ></porcelain-figure>
        ${
          rows.length > 0
            ? html`<dl class=${css.standbyList}>
                ${rows.map(
                  ([label, value]) => html`
                    <div class=${css.standbyRow}>
                      <dt class=${css.standbyLabel}>${label}</dt>
                      <dd class=${css.standbyValue}>${value}</dd>
                    </div>
                  `
                )}
              </dl>`
            : nothing
        }
        ${standby || isLoading ? nothing : html`<p class=${css.standbyMessage}>${this.#describeEmpty()}</p>`}
      </ha-card>
    `
  }
}
