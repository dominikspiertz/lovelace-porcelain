import type { Page } from '@playwright/test'

const name = 'Edit dashboard'

/**
 * Presses the pencil, which a narrow page keeps in its menu.
 */
export const startEditing = async (page: Page): Promise<void> => {
  const pencil = page.getByRole('button', { name })
  const menu = page.getByRole('button', { name: 'Open dashboard menu' })
  await pencil.or(menu).waitFor()

  if (await menu.isVisible()) {
    await menu.click()
    await page.getByRole('menuitem', { name }).click()
  } else {
    await pencil.click()
  }
}
