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

/**
 * The launch screen of Home Assistant lies over the page while that already counts as visible, and
 * fades out before it is removed. A scan would then measure the texts of both.
 */
export const waitForLaunchScreen = async (page: Page): Promise<void> => {
  // It has no role, so it is found by its id.
  await expect(page.locator('#ha-launch-screen')).toHaveCount(0)
}
