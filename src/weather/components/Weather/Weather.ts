import { fireEvent } from 'custom-card-helpers'
import type { HassEntityState } from 'home-assistant-js-websocket'
import type { TemplateResult } from 'lit'
import { html, nothing } from 'lit'
import { customElement } from 'lit/decorators.js'
import { Card } from '../../../shared/components/Card/Card'
import { renderSkeleton, renderSkeletonText } from '../../../shared/components/Skeleton/Skeleton'
import { Refresh } from '../../../shared/controllers/refresh'
import { clockFrom, clockTo, t } from '../../../shared/i18n/i18n'
import type { TextKey } from '../../../shared/i18n/i18n.types'
import { createConfigForm, createWeatherViewField, nameField } from '../../../shared/utils/editor'
import type { ConfigForm } from '../../../shared/utils/editor.types'
import { findExample, isReachable } from '../../../shared/utils/entities'
import { emptyValue, formatName, formatState } from '../../../shared/utils/format'
import type { Hass } from '../../../shared/utils/hass.types'
import { findForecastTypes } from '../../../shared/utils/weather'
import { weatherViews } from '../../../shared/utils/weather.types'
import { Forecasts } from '../../controllers/forecasts'
import { findConditionIcon } from '../../utils/conditions'
import { findDays, findHours, findRainOutlook, readValue } from '../../utils/forecast'
import type { Day, Hour, RainOutlook } from '../../utils/forecast.types'
import { formatAmount, formatCurrent, formatDegrees, formatTime } from '../../utils/format'
import css, { styles } from './Weather.css'
import { weatherSchema } from './Weather.schema'
import type { WeatherConfig } from './Weather.types'
import '../../../shared/components/Icon/Icon'
import '../Days/Days'
import '../Hours/Hours'

/**
 * The parts of a forecast that have not arrived.
 */
interface AwaitedParts {
  day: boolean
  hours: boolean
  outlook: boolean
  week: boolean
}

declare global {
  interface HTMLElementTagNameMap {
    'porcelain-weather': Weather
  }
}

@customElement('porcelain-weather')
export class Weather extends Card<WeatherConfig> {
  static override styles = [...Card.styles, styles]

  protected readonly schema = weatherSchema

  /**
   * The hours move on although nothing in the house changes.
   */
  protected readonly refresh = new Refresh(this, () => this.requestUpdate(), 1)

  readonly #forecasts = new Forecasts(this, () => {
    const { entity } = this.config ?? {}
    const state = entity ? this.hass?.states[entity] : undefined
    const types = findForecastTypes(state)

    return entity && isReachable(state) && types.length > 0
      ? { connection: this.hass.connection, entity, types }
      : undefined
  })

  static getConfigForm(): ConfigForm {
    return createConfigForm(
      { name: 'entity', required: true, selector: { entity: { domain: 'weather' } } },
      createWeatherViewField('view', weatherViews),
      nameField
    )
  }

  static getStubConfig(hass: Hass): WeatherConfig {
    return { entity: findExample(hass, 'weather') }
  }

  protected override get entityIds(): string[] {
    return [this.config.entity]
  }

  override getCardSize(): number {
    return 8
  }

  #renderDetails({ forecast, high, low, precipitation }: Day, unit?: string): TemplateResult {
    const parts = [
      high === undefined ? '' : t('highTemperature', { value: formatDegrees(this.hass, high) }),
      low === undefined ? '' : t('lowTemperature', { value: formatDegrees(this.hass, low) }),
      precipitation === undefined
        ? ''
        : t('amountToday', { value: formatAmount(this.hass, precipitation, unit) }),
    ]

    return html`
      <small data-date=${forecast.datetime}>
        ${parts.filter(Boolean).map(part => html`<span class=${css.weatherDetail}>${part}</span> `)}
      </small>
    `
  }

  /**
   * The same details before their figures, so that the line breaks where it will.
   */
  #renderAwaitedDetails(entity: HassEntityState): TemplateResult {
    const { hass } = this
    const current = readValue(entity.attributes.temperature) ?? 0
    const unit = entity.attributes.precipitation_unit
    const parts = [
      t('highTemperature', { value: formatDegrees(hass, current) }),
      t('lowTemperature', { value: formatDegrees(hass, current) }),
      t('amountToday', { value: formatAmount(hass, 0, unit) }),
    ]

    return html`
      <small>
        ${parts.map(part => html`<span class=${css.weatherDetail}>${renderSkeletonText(part)}</span> `)}
      </small>
    `
  }

  #renderOutlook(entity: HassEntityState): TemplateResult | typeof nothing {
    const outlook = findRainOutlook(this.#forecasts.hourly, Date.now(), entity.state)

    if (!outlook) {
      return nothing
    }

    return html`
      <p class=${css.weatherOutlook}>
        <porcelain-icon class=${css.weatherDrop} name="drop"></porcelain-icon>
        <span>${this.#describeOutlook(outlook)}</span>
      </p>
    `
  }

  #describeOutlook({ text, time }: RainOutlook): string {
    const clock = formatTime(this.hass, time)

    return t(text, { time: text === 'rainFrom' ? clockFrom(clock) : clockTo(clock) })
  }

  #renderCurrent(
    entity: HassEntityState | undefined,
    today?: Day,
    isDayLoading = false
  ): TemplateResult {
    const temperature = isReachable(entity) ? readValue(entity.attributes.temperature) : undefined

    const icon = findConditionIcon(entity?.state)

    return html`
      <div class=${css.weatherCurrent}>
        <div>
          <div class=${css.weatherFigure}>
            ${temperature === undefined ? emptyValue : formatCurrent(this.hass, temperature)}
          </div>
          <div class=${css.weatherCondition}>${formatState(this.hass, entity)}</div>
          ${today && entity ? this.#renderDetails(today, entity.attributes.precipitation_unit) : nothing}
          ${entity && isDayLoading ? this.#renderAwaitedDetails(entity) : nothing}
        </div>
        ${
          icon
            ? html`<porcelain-icon class=${css.weatherSign} .name=${icon}></porcelain-icon>`
            : nothing
        }
      </div>
    `
  }

  #findHours(entity: HassEntityState | undefined, now: number): Hour[] {
    // Without this the week would show the hours until its days arrive, and jump.
    const waitsForDays = this.config.view === 'week' && this.#forecasts.awaitsDaily

    if (!entity || waitsForDays) {
      return []
    }

    return findHours(this.#forecasts.hourly, now, {
      condition: entity.state,
      temperature: readValue(entity.attributes.temperature),
    })
  }

  /**
   * What of the forecast is still on its way. It takes its room already.
   */
  #findAwaited(known: HassEntityState | undefined): AwaitedParts {
    const { view } = this.config
    const { awaitsDaily, awaitsHourly } = this.#forecasts
    const isWeek = !!known && view === 'week' && awaitsDaily

    return {
      day: !!known && view !== 'week' && awaitsDaily,
      hours: !!known && !isWeek && awaitsHourly,
      outlook: !!known && awaitsHourly,
      week: isWeek,
    }
  }

  #renderForecast(
    known: HassEntityState,
    { days, hours, isWeek }: { days: Day[]; hours: Hour[]; isWeek: boolean }
  ): TemplateResult | typeof nothing {
    if (isWeek) {
      return html`<porcelain-days .days=${days} .entity=${known} .hass=${this.hass}></porcelain-days>`
    }

    return hours.length > 0
      ? html`<porcelain-hours .entity=${known} .hass=${this.hass} .hours=${hours}></porcelain-hours>`
      : nothing
  }

  #renderAwaited({ hours, outlook, week }: AwaitedParts): TemplateResult {
    return html`
      ${outlook ? html`<p class=${css.weatherOutlook}>${renderSkeleton(24)}</p>` : nothing}
      ${week ? html`<porcelain-days .isLoading=${true}></porcelain-days>` : nothing}
      ${hours ? html`<porcelain-hours .isLoading=${true}></porcelain-hours>` : nothing}
    `
  }

  protected override render(): TemplateResult {
    const { entity: entityId, name: chosenName, view = 'auto' } = this.config
    const entity = this.hass.states[entityId]
    const name = formatName(this.hass, entity, chosenName, entityId)
    const now = Date.now()
    // A forecast is not what the weather is, so it goes with an entity that does not answer.
    const known = isReachable(entity) ? entity : undefined
    const days = known ? findDays(this.hass, this.#forecasts.daily, now) : []

    const hours = this.#findHours(known, now)
    const awaited = this.#findAwaited(known)

    const isWeek = view === 'week' && days.length > 0
    const isToday = !isWeek && (days.length > 0 || hours.length > 0 || awaited.day)
    const isWeekShown = isWeek || awaited.week
    const nowText: TextKey = isToday ? 'today' : 'nowTitle'
    // Biome takes the key for a secret.
    // biome-ignore lint/security/noSecrets: The key of a text.
    const weekText: TextKey = 'nowAndNextDays'
    const today = isWeekShown ? undefined : days.find(day => day.isToday)

    return html`
      <ha-card aria-busy=${Object.values(awaited).includes(true) ? 'true' : nothing}>
        <div class=${css.weather}>
          <div class=${css.weatherContent}>
            <div>
              <strong>${name}</strong>
              <small>${t(isWeekShown ? weekText : nowText)}</small>
            </div>
            ${this.#renderCurrent(entity, today, awaited.day)}
            ${known ? this.#renderOutlook(known) : nothing}
            ${this.#renderAwaited(awaited)}
            ${known ? this.#renderForecast(known, { days, hours, isWeek }) : nothing}
          </div>
          <button
            type="button"
            class=${css.weatherOpen}
            aria-label=${name}
            ?disabled=${!entity}
            @click=${() => fireEvent(this, 'hass-more-info', { entityId })}
          ></button>
        </div>
      </ha-card>
    `
  }
}
