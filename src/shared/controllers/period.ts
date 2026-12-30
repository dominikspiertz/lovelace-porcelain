import type { LitElement, ReactiveController } from 'lit'
import type { Hass } from '../utils/hass.types'
import type { PeriodChoice } from '../utils/period.types'
import { PeriodUnit } from '../utils/period.types'

const initial: PeriodChoice = { offset: 0, unit: PeriodUnit.Week }

/**
 * One choice per connection to Home Assistant, so that all cards of the page show the same period.
 */
const choices = new WeakMap<Hass['connection'], PeriodChoice>()
const hosts = new Set<LitElement>()

export class SharedPeriod implements ReactiveController {
  readonly #host: LitElement

  constructor(host: LitElement) {
    this.#host = host
    host.addController(this)
  }

  hostConnected(): void {
    hosts.add(this.#host)
    this.#host.requestUpdate()
  }

  hostDisconnected(): void {
    hosts.delete(this.#host)
  }

  read({ connection }: Hass): PeriodChoice {
    return choices.get(connection) ?? initial
  }

  choose({ connection }: Hass, choice: PeriodChoice): void {
    choices.set(connection, choice)

    for (const host of hosts) {
      host.requestUpdate()
    }
  }
}
