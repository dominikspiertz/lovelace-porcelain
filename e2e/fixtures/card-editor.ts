import type { Locator, Page } from '@playwright/test'
import { waitUntilOpened } from './wait-until-opened'

// The field is named after its label and its value.
const viewName = /^View(?: |$)/u

/**
 * The dialog with the options of the only card of a dashboard.
 */
export class CardEditor {
  readonly #page: Page
  readonly view: Locator

  constructor(page: Page) {
    this.#page = page
    this.view = page.getByRole('button', { name: viewName })
  }

  /**
   * Home Assistant shows the button only under the mouse, but the keyboard always reaches it.
   */
  async open(): Promise<void> {
    await this.#page.getByRole('button', { exact: true, name: 'Edit card' }).press('Enter')
    await this.#page.getByRole('tab', { name: 'Config' }).waitFor()
    await waitUntilOpened(this.#page)
  }

  async chooseView(name: string): Promise<void> {
    await this.view.click()
    await this.#page.getByRole('menuitem', { exact: true, name }).click()
  }

  async save(): Promise<void> {
    const save = this.#page.getByRole('button', { exact: true, name: 'Save' })
    await save.click()
    await save.waitFor({ state: 'hidden' })
  }
}
