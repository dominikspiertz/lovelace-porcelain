import type { Locator, Page } from '@playwright/test'
import { findName, startEditing } from './start-editing'
import { waitUntilOpened } from './wait-until-opened'

// A button of the form is named after its label and its value, a needed one also after a star.
const rowDeviceName = /^Device Select an entity/u
const rowViewName = /^View \*/u

interface Row {
  device: { listed: string; name: string }
  view: string
}

/**
 * The dialog with the options of Home, behind the pencil.
 */
export class HomeOptions {
  readonly #page: Page
  readonly lightView: Locator

  constructor(page: Page, lightViewLabel: string) {
    this.#page = page
    this.lightView = page.getByRole('button', { name: lightViewLabel })
  }

  async open(): Promise<void> {
    await startEditing(this.#page)
    await this.lightView.waitFor()
    await waitUntilOpened(this.#page)
  }

  async chooseLightView(name: string): Promise<void> {
    await this.lightView.click()
    await this.#chooseFromMenu(name)
  }

  /**
   * A row of "Devices with another view".
   */
  findRow(device: string): Locator {
    return this.#page
      .locator('ha-selector-object')
      .getByRole('listitem')
      .filter({ hasText: device })
  }

  async addRow({ device, view }: Row): Promise<void> {
    // The limits for humidity below have such a button as well.
    await this.#page.getByRole('button', { exact: true, name: 'Add' }).first().click()
    await this.#page.getByRole('button', { name: rowDeviceName }).click()
    await this.#page.getByPlaceholder('Search').fill(device.name)
    await this.#page.getByRole('option', { name: device.listed }).click()
    await this.#chooseRowView(view)
    await this.#closeRow('Add')
  }

  async changeRow({ device, view }: Row): Promise<void> {
    await this.findRow(device.name).getByRole('button', { exact: true, name: 'Edit' }).click()
    await this.#chooseRowView(view)
    await this.#closeRow('Save')
  }

  async deleteRow(device: string): Promise<void> {
    await this.findRow(device).getByRole('button', { exact: true, name: 'Delete' }).click()
  }

  async save(): Promise<void> {
    const name = await findName(this.#page, 'ui.common.save')
    await this.#page.getByRole('button', { exact: true, name }).click()
    await this.lightView.waitFor({ state: 'hidden' })
  }

  async #chooseFromMenu(name: string): Promise<void> {
    await this.#page.getByRole('menuitem', { exact: true, name }).click()
  }

  async #chooseRowView(name: string): Promise<void> {
    await this.#page.getByRole('button', { name: rowViewName }).click()
    await this.#chooseFromMenu(name)
  }

  /**
   * The dialog of a row lies above that of the options, so its button is the last one.
   */
  async #closeRow(button: string): Promise<void> {
    await this.#page.getByRole('button', { exact: true, name: button }).last().click()
    await this.#page.getByRole('button', { name: rowViewName }).waitFor({ state: 'hidden' })
  }
}
