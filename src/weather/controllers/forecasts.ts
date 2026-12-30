import type { LitElement, ReactiveController } from 'lit'
import type { Forecast, ForecastMessage, ForecastType } from '../../shared/utils/weather.types'
import type { ForecastTarget } from './forecasts.types'

/**
 * The forecasts of one entity, as Home Assistant sends them while the element is on the page.
 * Without a target, for example while the entity is unavailable, there are none.
 */
export class Forecasts implements ReactiveController {
  readonly #host: LitElement
  readonly #readTarget: () => ForecastTarget | undefined
  #data: Partial<Record<ForecastType, Forecast[]>> = {}
  #key = ''
  #types: ForecastType[] = []
  #stops: Promise<() => Promise<void>>[] = []

  constructor(host: LitElement, readTarget: () => ForecastTarget | undefined) {
    this.#host = host
    this.#readTarget = readTarget
    host.addController(this)
  }

  get daily(): Forecast[] {
    return this.#data.daily ?? []
  }

  /**
   * Days are asked for and Home Assistant has not answered yet.
   */
  get awaitsDaily(): boolean {
    return this.#isAwaited('daily')
  }

  get awaitsHourly(): boolean {
    return this.#isAwaited('hourly')
  }

  get hourly(): Forecast[] {
    return this.#data.hourly ?? []
  }

  #isAwaited(type: ForecastType): boolean {
    return this.#types.includes(type) && !this.#data[type]
  }

  hostConnected(): void {
    this.#host.requestUpdate()
  }

  hostDisconnected(): void {
    this.#stop()
  }

  hostUpdate(): void {
    // An element that has left the page still draws when something changes.
    const target = this.#host.isConnected ? this.#readTarget() : undefined
    const key = target ? `${target.entity} ${target.types.join()}` : ''

    if (key === this.#key) {
      return
    }

    this.#stop()
    this.#key = key
    this.#types = target?.types ?? []

    for (const type of target?.types ?? []) {
      this.#subscribe(target as ForecastTarget, type)
    }
  }

  #stop(): void {
    for (const stop of this.#stops) {
      // Nothing is left to end where the connection is gone or the subscription failed.
      stop.then(unsubscribe => unsubscribe()).catch(() => undefined)
    }

    this.#stops = []
    this.#data = {}
    this.#key = ''
    this.#types = []
  }

  #subscribe({ connection, entity }: ForecastTarget, type: ForecastType): void {
    const key = this.#key

    const stop = connection.subscribeMessage<ForecastMessage>(
      ({ forecast }) => {
        // A message can still arrive for an entity that the card has left.
        if (key === this.#key) {
          this.#data = { ...this.#data, [type]: forecast ?? [] }
          this.#host.requestUpdate()
        }
      },
      { entity_id: entity, forecast_type: type, type: 'weather/subscribe_forecast' }
    )

    this.#stops.push(stop)
    // The card shows the current weather without a forecast, so a refusal needs no message. It
    // only must not be waited for.
    stop.catch(() => {
      if (key === this.#key) {
        this.#data = { ...this.#data, [type]: [] }
        this.#host.requestUpdate()
      }
    })
  }
}
