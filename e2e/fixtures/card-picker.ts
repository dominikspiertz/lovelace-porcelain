import type { Locator, Page } from '@playwright/test'

const porcelainName = /^Porcelain /u

/**
 * The dialog in which Home Assistant offers cards for an entity.
 */
export class CardPicker {
  readonly #page: Page
  /**
   * What Porcelain offers for the chosen entity.
   */
  readonly suggestions: Locator

  constructor(page: Page) {
    this.#page = page
    this.suggestions = page.getByRole('button', { name: porcelainName })
  }

  async open(): Promise<void> {
    await this.#page.getByRole('button', { exact: true, name: 'Add card' }).click()
  }

  async chooseEntity({ listed, name }: { listed: string; name: string }): Promise<void> {
    await this.#page.getByPlaceholder('Search entities').fill(name)
    await this.#page.getByRole('button', { name: listed }).click()
    // Stands above the suggestions, also when none of them is from Porcelain.
    await this.#page.getByText('Suggestions', { exact: true }).waitFor()
  }

  findSuggestion(name: string): Locator {
    return this.#page.getByRole('button', { exact: true, name })
  }
}
