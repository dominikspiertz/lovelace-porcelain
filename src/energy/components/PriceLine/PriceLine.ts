import { clsx } from 'clsx'
import { navigate } from 'custom-card-helpers'
import { groupBy, uniq } from 'es-toolkit'
import type { TemplateResult } from 'lit'
import { html, LitElement, nothing } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { renderSkeleton } from '../../../shared/components/Skeleton/Skeleton'
import { t } from '../../../shared/i18n/i18n'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import { styles as base } from '../../../shared/theme/base.css'
import { emptyValue } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { formatPrice } from '../../../shared/utils/numbers'
import type { PeriodChoice } from '../../../shared/utils/period.types'
import { PeriodUnit } from '../../../shared/utils/period.types'
import { nameMeter } from '../../utils/names'
import type { EnergyMeter } from '../../utils/setup.types'
import css, { styles } from './PriceLine.css'
import type { PriceRow } from './PriceLine.types'

const settingsPath = '/config/energy/electricity'

const averageTexts: Record<PeriodUnit, TextKey> = {
  [PeriodUnit.Day]: 'averageToday',
  [PeriodUnit.Month]: 'averageThisMonth',
  [PeriodUnit.Week]: 'averageThisWeek',
  [PeriodUnit.Year]: 'averageThisYear',
}

/**
 * Half of the last decimal that a price is written with.
 */
const tolerance = 0.000_05

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-price-line': PriceLine
  }
}

/**
 * Says where the money comes from. It never changes a price: saving would replace all energy
 * settings, so an admin is led to Home Assistant's own page.
 */
@customElement('porcelain-price-line')
export class PriceLine extends LitElement {
  static override styles = [base, styles]

  @property({ attribute: false }) hass!: Hass
  @property({ attribute: false }) meters: EnergyMeter[] = []
  /**
   * What a kWh cost in the shown period.
   */
  @property({ type: Number }) average?: number
  @property({ attribute: false }) choice!: PeriodChoice
  /**
   * The figures of the period are still on their way, and on the first load the meters too.
   */
  @property({ type: Boolean }) isLoading = false
  @state() private isOpen = false

  get #isAdmin(): boolean {
    return !!this.hass.user?.is_admin
  }

  #go(meter?: string): void {
    const page = meter ? `${settingsPath}/grid/${meter}` : settingsPath
    navigate(this, `${page}?historyBack=1`)
  }

  #renderRow({ action, isOpen, label, note, subvalue, value }: PriceRow): TemplateResult {
    const chevron = action
      ? html`<ha-icon
          class=${css.priceLineChevron}
          icon=${isOpen ? 'mdi:chevron-down' : 'mdi:chevron-right'}
        ></ha-icon>`
      : html`<span class=${css.priceLineChevron}></span>`

    // With two figures each stands beside its own name, also for a screen reader.
    const content = subvalue
      ? html`
        <span class=${css.priceLinePair}>
          <span class=${css.priceLineLine}>
            <span>${label}</span> <span class=${css.priceLineFigure}>${value}</span>
          </span>
          <small class=${css.priceLineLine}>
            <span>${note}</span> <span class=${css.priceLineFigure}>${subvalue}</span>
          </small>
        </span>
        ${chevron}
      `
      : html`
        <span class=${css.priceLineName}>
          <span class=${css.priceLineLabel}>${label}</span>
          ${note ? html`<small>${note}</small>` : nothing}
        </span>
        <span class=${css.priceLineValue}>${value} ${chevron}</span>
      `

    return action
      ? html`<button
          type="button"
          class=${clsx(css.priceLineRow, subvalue && css.priceLineRowPair)}
          aria-expanded=${isOpen ?? nothing}
          @click=${action}
        >
          ${content}
        </button>`
      : html`<div class=${clsx(css.priceLineRow, subvalue && css.priceLineRowPair)}>${content}</div>`
  }

  #averageLabel(): string {
    return t(this.choice.offset === 0 ? averageTexts[this.choice.unit] : 'averageThen')
  }

  #toggle = (): void => {
    this.isOpen = !this.isOpen
  }

  /**
   * One row per price with the meters that have it.
   */
  #renderGroups(): TemplateResult[] {
    const { hass } = this

    const groups = groupBy(this.meters, ({ price }) =>
      price.kind === 'fixed' ? `${price.value}` : price.kind
    )

    return Object.values(groups).map(meters => {
      const [first] = meters
      const price = first?.price
      const values = { cost: t('ownSensor'), none: t('noPriceYet'), sensor: t('changingPrice') }

      return this.#renderRow({
        action: this.#isAdmin
          ? () => this.#go(meters.length === 1 ? first?.id : undefined)
          : undefined,
        label:
          meters.length === 1 && first
            ? nameMeter(hass, first, this.meters)
            : t('meterCount', { count: meters.length }),
        value:
          price?.kind === 'fixed' ? formatPrice(hass, price.value) : values[price?.kind ?? 'none'],
      })
    })
  }

  /**
   * Past cost stays as it was recorded, so the note comes before the way to the settings.
   */
  #renderMore(isList: boolean): TemplateResult | typeof nothing {
    if (!this.isOpen) {
      return nothing
    }

    return html`
      <div class=${css.priceLineMore}>
        ${isList ? this.#renderGroups() : nothing}
        <p class=${css.priceLineNote}>${t('priceNote')}</p>
        ${
          !isList && this.#isAdmin
            ? html`<button
                type="button"
                class=${css.priceLineLink}
                @click=${() => this.#go()}
              >
                ${t('changeSettings')}<ha-icon
                  class=${css.priceLineChevron}
                  icon="mdi:chevron-right"
                ></ha-icon>
              </button>`
            : nothing
        }
      </div>
    `
  }

  /**
   * The second line: what was charged, when it is not what is set now, otherwise where the price
   * comes from. It is one line in both cases, since only the figures tell which one it will be.
   */
  #describeSource(prices: number[]): Pick<PriceRow, 'note' | 'subvalue'> {
    const { average, hass } = this

    if (
      average === undefined ||
      (average >= Math.min(...prices) - tolerance && average <= Math.max(...prices) + tolerance)
    ) {
      return { note: t('fromSettings') }
    }

    return { note: this.#averageLabel(), subvalue: formatPrice(hass, average) }
  }

  /**
   * Without any price there is no money, and only an admin can change that.
   */
  #renderMissing(): TemplateResult | typeof nothing {
    return this.#isAdmin
      ? this.#renderRow({
          action: () => this.#go(),
          label: t('price'),
          note: t('noPriceYet'),
          value: html`<span class=${css.priceLineAdd}>${t('addPrice')}</span>`,
        })
      : nothing
  }

  /**
   * A row without a set price to show: a price sensor, or a cost that another sensor records.
   */
  #renderUnset(label: string, value: TemplateResult | string, note?: string): TemplateResult {
    const action = this.#isAdmin ? this.#toggle : undefined

    return html`${this.#renderRow({ action, isOpen: action && this.isOpen, label, note, value })}
    ${this.#renderMore(false)}`
  }

  #describeRow(prices: number[], isList: boolean): { label: string; value: string } {
    const { average, hass } = this
    const [lowest = 0] = prices
    const highest = prices.at(-1) ?? lowest

    if (prices.length > 1) {
      const from = formatPrice(hass, lowest).replace('/kWh', '')

      return {
        label: t('priceCount', { count: prices.length }),
        value: `${from} – ${formatPrice(hass, highest)}`,
      }
    }

    const isCorrected = !isList && average !== undefined && Math.abs(average - lowest) > tolerance

    return { label: t(isCorrected ? 'priceNow' : 'price'), value: formatPrice(hass, lowest) }
  }

  #renderSet(prices: number[], isList: boolean): TemplateResult {
    // Anyone may see which meter has which price.
    const action = isList || this.#isAdmin ? this.#toggle : undefined
    const row = this.#describeRow(prices, isList)

    return html`${this.#renderRow({
      ...row,
      ...this.#describeSource(prices),
      action,
      isOpen: action && this.isOpen,
    })}
    ${this.#renderMore(isList)}`
  }

  #renderContent(): TemplateResult | typeof nothing {
    const { average, hass, meters } = this
    const kinds = uniq(meters.map(({ price }) => price.kind))
    const prices = uniq(
      meters.flatMap(({ price }) => (price.kind === 'fixed' ? [price.value] : []))
    ).toSorted((a, b) => a - b)

    if (kinds.every(kind => kind === 'none')) {
      return meters.length > 0 ? this.#renderMissing() : nothing
    }

    if (kinds.includes('sensor')) {
      const missing = this.isLoading ? renderSkeleton(8) : emptyValue
      const value = average === undefined ? missing : formatPrice(hass, average)

      return this.#renderUnset(t('changingPrice'), value, this.#averageLabel())
    }

    return prices.length === 0
      ? this.#renderUnset(t('costSource'), t('ownSensor'))
      : this.#renderSet(prices, prices.length > 1 || kinds.length > 1)
  }

  protected override render(): TemplateResult {
    if (this.isLoading && this.meters.length === 0) {
      return this.#renderRow({
        label: renderSkeleton(6),
        note: renderSkeleton(20),
        value: renderSkeleton(8),
      })
    }

    return html`${this.#renderContent()}`
  }
}
