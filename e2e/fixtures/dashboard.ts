import type { Locator, Page } from '@playwright/test'
import { sumBy } from 'es-toolkit'
import { z } from 'zod/mini'
import type { HomeAssistant } from './home-assistant'
import { startEditing } from './start-editing'

const cardsSchema = z.object({
  views: z.array(z.object({ sections: z.array(z.object({ cards: z.array(z.unknown()) })) })),
})

const homeSchema = z.object({ strategy: z.record(z.string(), z.unknown()) })

/**
 * The gap between two cards that stand beside and above each other.
 */
const gap = { x: 16, y: 12 }

/**
 * A dashboard of one test only, so that tests can change and save it beside each other.
 */
export class Dashboard {
  readonly #home: HomeAssistant
  readonly #page: Page
  readonly path: string

  constructor(page: Page, home: HomeAssistant, path: string) {
    this.#home = home
    this.#page = page
    this.path = path
  }

  /**
   * Opens a page with one section that holds these cards.
   */
  async openCards(...cards: object[]): Promise<void> {
    await this.#home.createDashboard(this.path, {
      views: [{ sections: [{ cards, type: 'grid' }], type: 'sections' }],
    })

    await this.#page.goto(`/${this.path}/0`)
  }

  /**
   * Opens the Home of Porcelain with these options.
   */
  async openHome(options: object = {}): Promise<void> {
    await this.#home.createDashboard(this.path, {
      strategy: { ...options, type: 'custom:porcelain-home' },
    })

    await this.#page.goto(`/${this.path}/home`)
  }

  async startEditing(): Promise<void> {
    await startEditing(this.#page)
  }

  async stopEditing(): Promise<void> {
    await this.#page.getByRole('button', { exact: true, name: 'Done' }).click()
  }

  /**
   * The cards as Home Assistant has saved them.
   */
  async readCards(): Promise<unknown[]> {
    const { views } = cardsSchema.parse(await this.#home.readDashboard(this.path))

    return views.flatMap(({ sections }) => sections.flatMap(({ cards }) => cards))
  }

  /**
   * The options of Home as Home Assistant has saved them.
   */
  async readHomeOptions(): Promise<Record<string, unknown>> {
    return homeSchema.parse(await this.#home.readDashboard(this.path)).strategy
  }

  /**
   * One room of Home. A section has no role and no name, so it is found by its element.
   */
  findRoom(name: string): Locator {
    return this.#page.locator('hui-section', {
      has: this.#page.getByRole('heading', { exact: true, name }),
    })
  }

  /**
   * How much of a room its cards fill, with the gaps between them: 1 leaves no hole, and more than 1
   * means that cards cover each other.
   */
  async measureFill(name: string): Promise<number> {
    const room = this.findRoom(name)
    const area = await room.boundingBox()
    // A card has no role, so it is found by its element.
    const cards = await room.locator('ha-card').all()
    const boxes = await Promise.all(cards.map(card => card.boundingBox()))
    const measure = (box: { height: number; width: number } | null) =>
      box ? (box.width + gap.x) * (box.height + gap.y) : 0

    return sumBy(boxes, measure) / measure(area)
  }
}
