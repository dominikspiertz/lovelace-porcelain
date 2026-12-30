import type { Page } from '@playwright/test'

/**
 * A text of Home Assistant in the language of the page.
 */
export const findName = async (page: Page, key: string): Promise<string> => {
  const name = await page.waitForFunction(
    text =>
      document
        .querySelector<Element & { hass?: { localize: (key: string) => string } }>('home-assistant')
        ?.hass?.localize(text),
    key
  )

  return (await name.jsonValue()) ?? ''
}

/**
 * Presses the pencil, which a narrow page keeps in its menu.
 */
export const startEditing = async (page: Page): Promise<void> => {
  const name = await findName(page, 'ui.panel.lovelace.menu.configure_ui')
  const pencil = page.getByRole('button', { name })
  const menu = page.getByRole('button', {
    name: await findName(page, 'ui.panel.lovelace.editor.menu.open'),
  })
  await pencil.or(menu).waitFor()

  if (await menu.isVisible()) {
    await menu.click()
    await page.getByRole('menuitem', { name }).click()
  } else {
    await pencil.click()
  }
}
