import { minutesToMilliseconds } from 'date-fns'
import type { LitElement, ReactiveController } from 'lit'

/**
 * Does something again and again while the element is on the page, and at once when the browser has
 * found Home Assistant again: a phone that wakes up gets its connection back a moment later.
 */
export class Refresh implements ReactiveController {
  readonly #host: LitElement
  readonly #minutes: number
  readonly #run: () => void
  #timer?: ReturnType<typeof setInterval>

  constructor(host: LitElement, run: () => void, minutes = 5) {
    this.#host = host
    this.#minutes = minutes
    this.#run = run
    host.addController(this)
  }

  hostConnected(): void {
    this.#timer = setInterval(this.#refresh, minutesToMilliseconds(this.#minutes))
    globalThis.addEventListener('connection-status', this.#onConnection)

    // Back on the page, for example after a look at another tab of the dashboard.
    this.#refresh()
  }

  hostDisconnected(): void {
    clearInterval(this.#timer)
    globalThis.removeEventListener('connection-status', this.#onConnection)
  }

  readonly #onConnection = ({ detail }: WindowEventMap['connection-status']): void => {
    if (detail === 'connected') {
      this.#refresh()
    }
  }

  /**
   * Before the first drawing the element has neither options nor a connection.
   */
  readonly #refresh = (): void => {
    if (this.#host.hasUpdated) {
      this.#run()
    }
  }
}
