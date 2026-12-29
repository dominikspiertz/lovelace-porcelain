import { fireEvent } from 'custom-card-helpers'
import type { ReactiveController } from 'lit'
import type { CardHost } from './row-filler.types'

/**
 * Widens the last card of a section where it would stand alone in its row. A section over three page
 * columns has two on a tablet, and the third card would leave half of the page empty there.
 */
export class RowFiller implements ReactiveController {
  isAlone = false
  readonly #card: HTMLElement
  #columns = ''
  readonly #observer = new ResizeObserver(() => this.#measure())

  constructor(card: CardHost) {
    this.#card = card
    card.addController(this)
  }

  hostConnected(): void {
    this.#observer.observe(this.#card)
  }

  hostDisconnected(): void {
    this.#observer.disconnect()
  }

  #measure(): void {
    const columns = getComputedStyle(this.#card).getPropertyValue('--column-span')

    if (columns === this.#columns) {
      return
    }

    this.#columns = columns
    // Home Assistant puts every card of a section into a cell of its own.
    const cell = this.#card.parentElement?.parentElement
    const firstCell = cell?.parentElement?.firstElementChild

    const isFirstInRow =
      firstCell instanceof HTMLElement &&
      firstCell !== cell &&
      firstCell.offsetLeft === cell?.offsetLeft

    const isAlone = columns === '2' && isFirstInRow && !cell?.nextElementSibling

    if (isAlone !== this.isAlone) {
      this.isAlone = isAlone
      // The section then asks its cards for their width again.
      fireEvent(this.#card, 'card-updated')
    }
  }
}
