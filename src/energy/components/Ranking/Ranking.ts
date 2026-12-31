import { Task, TaskStatus } from '@lit/task'
import { clsx } from 'clsx'
import { fireEvent } from 'custom-card-helpers'
import { groupBy, sum } from 'es-toolkit'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { styleMap } from 'lit/directives/style-map.js'
import { Card } from '../../../shared/components/Card/Card'
import { renderSkeleton, renderSkeletonBlock } from '../../../shared/components/Skeleton/Skeleton'
import { SharedPeriod } from '../../../shared/controllers/period'
import { Refresh } from '../../../shared/controllers/refresh'
import { t } from '../../../shared/i18n/i18n'
import { formatDate } from '../../../shared/utils/dates'
import { createConfigForm } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { formatMoney } from '../../../shared/utils/numbers'
import type { PeriodUnit } from '../../../shared/utils/period.types'
import { judgeChange, renderChange } from '../../utils/change'
import { formatUse } from '../../utils/format'
import { findReport, loadReport } from '../../utils/load'
import { findMeterArea, nameMeter } from '../../utils/names'
import { sumAll } from '../../utils/report'
import type { Report } from '../../utils/report.types'
import css, { styles } from './Ranking.css'
import { rankingSchema } from './Ranking.schema'
import type { RankingConfig, RankingRow } from './Ranking.types'
import { RankingGroup } from './Ranking.types'

/**
 * So many rows are shown before somebody asks for all.
 */
const shortList = 5

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-ranking': Ranking
  }
}

/**
 * The rooms or the devices that used the most in the chosen period.
 */
@customElement('porcelain-ranking')
export class Ranking extends Card<RankingConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = rankingSchema
  protected override readonly cardSize = 7
  @state() private isAll = false

  /** How many rows were drawn last, so that the placeholders take the same room. */
  #drawn = { hasMore: false, rows: shortList }
  readonly #period = new SharedPeriod(this)
  readonly #report = new Task(this, {
    args: (): [PeriodUnit, number] => {
      const { offset, unit } = this.#period.read(this.hass)

      return [unit, offset]
    },
    task: async ([unit, offset]) => await loadReport(this.hass, { offset, unit }),
  })
  protected readonly refresh = new Refresh(this, () => this.#report.run())

  static getConfigForm(): ConfigForm {
    return createConfigForm({
      name: 'by',
      selector: {
        select: {
          mode: 'dropdown',
          options: [
            { label: t('device'), value: RankingGroup.Device },
            { label: t('room'), value: RankingGroup.Room },
          ],
        },
      },
    })
  }

  static getStubConfig(): object {
    return {}
  }

  #findDevices({ users }: Report): RankingRow[] {
    const { hass } = this

    return users.flatMap(({ meter, stale, now, ...use }) => {
      if (now === undefined) {
        return []
      }

      const area = hass.areas[findMeterArea(hass, meter.id) ?? '']?.name
      const until =
        stale === undefined
          ? undefined
          : t('until', {
              time: t('dateTo', {
                time: formatDate(hass, stale, {
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  month: 'short',
                }),
              }),
            })

      return {
        ...use,
        entityId: hass.states[meter.id] ? meter.id : undefined,
        name: nameMeter(
          hass,
          meter,
          users.map(user => user.meter)
        ),
        note: [area, until].filter(Boolean).join(' · '),
        now,
      }
    })
  }

  #findRooms({ users }: Report): RankingRow[] {
    const { hass } = this
    const rooms = groupBy(
      users.filter(({ now }) => now !== undefined),
      ({ meter }) => findMeterArea(hass, meter.id) ?? ''
    )

    return Object.entries(rooms).map(([areaId, uses]) => ({
      before: sumAll(uses.map(({ before }) => before)),
      cost: sumAll(uses.map(({ cost }) => cost)),
      name: hass.areas[areaId]?.name ?? t('noRoom'),
      now: sum(uses.map(({ now }) => now ?? 0)),
    }))
  }

  #findRows(report: Report): RankingRow[] {
    const { by } = this.config
    const rows = by === RankingGroup.Room ? this.#findRooms(report) : this.#findDevices(report)

    return rows.toSorted((a, b) => b.now - a.now)
  }

  #renderRow(row: RankingRow, peak: number, report: Report): TemplateResult {
    const { hass } = this
    const { before, cost, entityId, isRest, name, note, now } = row
    const change = renderChange(hass, judgeChange(now, before, report.choice.unit))
    const isChanging = report.setup.grid.some(({ price }) => price.kind === 'sensor')
    // A device has no recorded money of its own.
    const isEstimate = isChanging && report.setup.devices.length > 0

    const content = html`
      <span class=${css.rankingLine}>
        <strong>${name}</strong>
        <span class=${css.rankingUse}>${formatUse(hass, now)}</span>
      </span>
      <span class=${clsx(css.rankingLine, css.rankingFacts)}>
        <small>${note ?? ''}</small>
        <span class=${css.rankingMoney}>
          ${cost === undefined ? nothing : html`<small>${isEstimate ? '≈\u00a0' : ''}${formatMoney(hass, cost)}</small>`}
          ${change === nothing ? nothing : html`<small class=${css.rankingChange}>${change}</small>`}
        </span>
      </span>
      <span class=${css.rankingTrack}>
        <span
          class=${clsx(css.rankingBar, isRest && css.rankingBarRest)}
          style=${styleMap({ inlineSize: `${peak > 0 ? (Math.max(0, now) / peak) * 100 : 0}%` })}
        ></span>
      </span>
    `

    return html`
      <li>
        ${
          entityId
            ? html`<button
                type="button"
                class=${css.rankingRow}
                @click=${() => fireEvent(this, 'hass-more-info', { entityId })}
              >
                ${content}
              </button>`
            : html`<div class=${css.rankingRow}>${content}</div>`
        }
      </li>
    `
  }

  #renderPlaceholder(): TemplateResult {
    const { hasMore, rows } = this.#drawn

    return html`
      <ha-card aria-busy="true">
        <ul class=${css.ranking}>
          ${Array.from(
            { length: rows },
            () => html`
              <li aria-hidden="true">
                <div class=${css.rankingRow}>
                  <span class=${css.rankingLine}>
                    <strong>${renderSkeleton(14)}</strong>
                    <span class=${css.rankingUse}>${renderSkeleton(8)}</span>
                  </span>
                  <span class=${clsx(css.rankingLine, css.rankingFacts)}>
                    <small>${renderSkeleton(8)}</small>
                    <span class=${css.rankingMoney}><small>${renderSkeleton(10)}</small></span>
                  </span>
                  <span class=${css.rankingTrack}>${renderSkeletonBlock()}</span>
                </div>
              </li>
            `
          )}
        </ul>
        ${
          hasMore
            ? html`<div class=${css.rankingMore} aria-hidden="true">${renderSkeleton(10)}</div>`
            : nothing
        }
      </ha-card>
    `
  }

  #describeEmpty(): string {
    const { status, value } = this.#report

    if (status === TaskStatus.ERROR) {
      return this.hass.localize('ui.components.history_charts.error')
    }

    return value ? t('noData') : ''
  }

  protected override render(): TemplateResult {
    const choice = this.#period.read(this.hass)
    const { status, value } = this.#report
    const report = findReport(this.hass, choice, value)

    if (!report && status !== TaskStatus.ERROR) {
      return this.#renderPlaceholder()
    }

    const rows = report ? this.#findRows(report) : []
    const rest = report?.rest

    if (!report || rows.length === 0) {
      return html`<ha-card><p>${this.#describeEmpty()}</p></ha-card>`
    }

    const restRow: RankingRow[] =
      this.config.by === RankingGroup.Room && rest?.now !== undefined
        ? [{ ...rest, isRest: true, name: t('notMeasured'), now: rest.now }]
        : []
    const shown = [...(this.isAll ? rows : rows.slice(0, shortList)), ...restRow]
    const peak = Math.max(...shown.map(({ now }) => now))
    this.#drawn = { hasMore: rows.length > shortList, rows: shown.length }

    return html`
      <ha-card>
        <ul class=${css.ranking}>
          ${shown.map(row => this.#renderRow(row, peak, report))}
        </ul>
        ${
          rows.length > shortList
            ? html`<button
                type="button"
                class=${css.rankingMore}
                @click=${() => {
                  this.isAll = !this.isAll
                }}
              >
                ${this.isAll ? t('showLess') : t('showAll', { count: rows.length + restRow.length })}
              </button>`
            : nothing
        }
      </ha-card>
    `
  }
}
