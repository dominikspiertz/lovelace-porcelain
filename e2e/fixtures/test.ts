import { AxeBuilder } from '@axe-core/playwright'
import { test as base } from '@playwright/test'
import en from '../../src/shared/i18n/en.json' with { type: 'json' }
import { languages } from '../../src/shared/i18n/i18n'
import { testPrefix } from '../home-assistant/dashboards'
import { CardEditor } from './card-editor'
import { CardPicker } from './card-picker'
import { Dashboard } from './dashboard'
import { findMisfits } from './find-misfits'
import { HomeAssistant } from './home-assistant'
import { HomeOptions } from './home-options'
import { waitForLaunchScreen } from './wait-until-opened'

/**
 * The dialogs of Home Assistant that show an editor of Porcelain, by their element.
 */
type Dialog = 'dialog-dashboard-strategy-editor' | 'hui-dialog-edit-card'

interface TestFixtures {
  cardEditor: CardEditor
  cardPicker: CardPicker
  dashboard: Dashboard
  /**
   * Every known accessibility fault of the page as it is now, or only of the open dialog.
   */
  findFaults: (dialog?: Dialog) => Promise<string[]>
  /**
   * Every text on the page that does not fit where it stands.
   */
  findMisfits: () => Promise<string[]>
  homeOptions: HomeOptions
}

interface WorkerFixtures {
  homeAssistant: HomeAssistant
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  cardEditor: async ({ page }, use) => {
    await use(new CardEditor(page))
  },
  cardPicker: async ({ page }, use) => {
    await use(new CardPicker(page))
  },
  dashboard: async ({ homeAssistant, page }, use, { testId, repeatEachIndex }) => {
    // The number stands first: a path that begins like another one would be deleted with it.
    const path = `${testPrefix}${repeatEachIndex}-${testId}`
    await use(new Dashboard(page, homeAssistant, path))
    await homeAssistant.deleteDashboard(path)
  },
  findFaults: async ({ page }, use) => {
    await use(async dialog => {
      const builder = new AxeBuilder({ page })

      if (dialog) {
        builder.include({ fromShadowDom: ['home-assistant', dialog] })
      }

      // What lies under the mouse after a click looks different.
      await page.mouse.move(-1, -1)

      const { violations } = await builder
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        // Home Assistant itself forbids zooming with two fingers.
        .disableRules('meta-viewport')
        .analyze()

      return violations.flatMap(({ help, nodes }) =>
        nodes.map(
          ({ any, target }) =>
            `${help}: ${target.join(' ')} ${any.map(({ message }) => message).join(' ')}`
        )
      )
    })
  },
  findMisfits: async ({ page }, use) => {
    await use(() => findMisfits(page))
  },
  homeAssistant: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the needed fixtures from here.
    async ({}, use) => {
      const homeAssistant = await HomeAssistant.connect()
      await use(homeAssistant)
      homeAssistant.close()
    },
    { scope: 'worker' },
  ],
  homeOptions: async ({ locale, page }, use) => {
    const texts = Object.entries(languages).find(([code]) => code === locale)?.[1] ?? en
    await use(new HomeOptions(page, texts.lightView))
  },
  // Every full load of Home Assistant begins with its launch screen, so the wait belongs to the page:
  // it then holds for each way a test opens or reloads a dashboard.
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page)
    const reload = page.reload.bind(page)

    page.goto = async (url, options) => {
      const response = await goto(url, options)
      await waitForLaunchScreen(page)

      return response
    }

    page.reload = async options => {
      const response = await reload(options)
      await waitForLaunchScreen(page)

      return response
    }

    await use(page)
  },
})
