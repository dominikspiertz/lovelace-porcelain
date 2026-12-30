/**
 * Writes the pictures of README.md to docs/readme/, all of them from the test home. Start it fresh
 * with `bun run e2e:reset`, then `bun run screenshots`, so that no earlier test has switched a lamp.
 */
import type { Browser, Page } from '@playwright/test'
import { chromium } from '@playwright/test'

const baseUrl = process.env.HOME_ASSISTANT_URL ?? 'http://127.0.0.1:8124'
const folder = 'docs/readme'

/**
 * Charts draw once their history has arrived, which nothing on the page announces.
 */
const settleMs = 3000

// The heights end between two rows, as far as a page that scrolls can.
const desktop = { height: 862, width: 1200 }
const phone = { height: 796, width: 390 }
const tablet = { height: 1226, width: 820 }

/**
 * Page around a single card, so that its corners and shadow stay whole.
 */
const margin = 10

type Scheme = 'light' | 'dark'

interface Shot {
  path: string
  scale?: number
  scheme: Scheme
  viewport: { height: number; width: number }
}

interface Picture {
  height: number
  image: Buffer
}

const open = async (browser: Browser, shot: Shot): Promise<Page> => {
  const context = await browser.newContext({
    // biome-ignore lint/style/useNamingConvention: the name of Playwright
    baseURL: baseUrl,
    colorScheme: shot.scheme,
    deviceScaleFactor: shot.scale ?? 1,
    locale: 'en-GB',
    timezoneId: 'Europe/Berlin',
    viewport: shot.viewport,
  })

  // Without the sidebar the dashboard has the whole width.
  await context.addInitScript(() => localStorage.setItem('dockedSidebar', '"always_hidden"'))
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('heading', { name: 'Favorites' }).waitFor()
  await page.goto(shot.path)
  await page.evaluate(() => document.fonts.ready)

  return page
}

const capture = async (browser: Browser, shot: Shot, ready: string): Promise<Buffer> => {
  const page = await open(browser, shot)
  await page.getByRole('heading', { name: ready }).first().waitFor()
  await Bun.sleep(settleMs)
  const image = await page.screenshot()
  await page.context().close()

  return image
}

const captureDial = async (browser: Browser, shot: Shot, name: string): Promise<Buffer> => {
  const page = await open(browser, shot)
  // A dial begins with its first mode, the other is one tap away. The lamp stays as it is.
  await page.getByText(name, { exact: true }).click()
  await page.getByRole('slider', { name }).waitFor()
  await Bun.sleep(settleMs)
  // A dial has no role of its own, so it is found by its element.
  const box = await page.locator('porcelain-dial').boundingBox()

  if (!box) {
    throw new Error(`no dial on ${shot.path}`)
  }

  const clip = {
    height: box.height + 2 * margin,
    width: box.width + 2 * margin,
    x: box.x - margin,
    y: box.y - margin,
  }

  const image = await page.screenshot({ animations: 'disabled', clip })
  await page.context().close()

  return image
}

/**
 * Sets pictures side by side on a transparent ground, so that one file fits a light and a dark page.
 */
const compose = async (browser: Browser, name: string, pictures: Picture[]): Promise<void> => {
  const page = await browser.newPage({ viewport: { height: 100, width: 100 } })

  const images = pictures
    .map(
      ({ height, image }) =>
        `<img height="${height}" src="data:image/png;base64,${image.toString('base64')}">`
    )
    .join('')

  await page.setContent(`<style>
      body { align-items: flex-end; display: inline-flex; gap: 24px; margin: 0; padding: 2px; }
      img { border-radius: 28px; box-shadow: 0 0 0 1px rgb(128 128 128 / 35%); }
    </style>${images}`)
  await page.locator('body').screenshot({ omitBackground: true, path: `${folder}/${name}.png` })
  await page.close()
}

const chrome = await chromium.launch()

const home = '/porcelain-home/home'
const climate = '/porcelain-home/climate'
const phones: Picture[] = []
const dials: Picture[] = []

for (const scheme of ['light', 'dark'] as const) {
  const onDesktop = { path: home, scheme, viewport: desktop }
  await Bun.write(`${folder}/home-${scheme}.png`, await capture(chrome, onDesktop, 'Office'))

  const onTablet = { path: home, scheme, viewport: tablet }
  const onPhone = { path: home, scale: 2, scheme, viewport: phone }
  const phoneHome = await capture(chrome, onPhone, 'Favorites')

  await compose(chrome, `devices-${scheme}`, [
    { height: 1000, image: await capture(chrome, onTablet, 'Favorites') },
    { height: 760, image: phoneHome },
  ])

  const onClimate = { ...onPhone, path: climate }
  phones.push(
    { height: 780, image: phoneHome },
    { height: 780, image: await capture(chrome, onClimate, 'History') }
  )
}

await compose(chrome, 'modes', phones)

// Tall enough that the card is in view without scrolling.
const card = { path: home, scale: 1.5, viewport: { height: 1600, width: phone.width } }

dials.push(
  { height: 600, image: await captureDial(chrome, { ...card, scheme: 'light' }, 'Warmth') },
  { height: 600, image: await captureDial(chrome, { ...card, scheme: 'dark' }, 'Glow') }
)

await compose(chrome, 'dials', dials)
await chrome.close()
