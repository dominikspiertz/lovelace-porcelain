import { expect, type Page } from '@playwright/test'

/**
 * A dialog of Home Assistant counts as visible while it still fades in, and a scan would then measure
 * the contrast of half transparent texts. The animation runs on the dialog element itself and is
 * gone from its list once it is over.
 */
export const waitUntilOpened = async (page: Page): Promise<void> => {
  const dialog = page.getByRole('dialog')

  await expect.poll(() => dialog.evaluate(element => element.getAnimations().length)).toBe(0)
}
