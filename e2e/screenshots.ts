/**
 * Writes the pictures of README.md to docs/readme/, all of them from the test home. Start it fresh
 * with `bun run e2e:reset`, then `bun run screenshots`, so that no earlier test has switched a lamp.
 */
import type { Browser, Page } from '@playwright/test'
import { chromium } from '@playwright/test'
import { signIn } from './home-assistant/connection'
import { deleteDashboards, saveDashboard } from './home-assistant/dashboards'
import { devices, weather } from './home-assistant/devices'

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

/**
 * A dashboard for the pictures of single cards, there only while they are taken.
 */
const cardsPath = 'porcelain-pictures'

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
 * One section per picture, so that each can be cut out with all that belongs together.
 */
const createCardsPage = async (): Promise<void> => {
  const connection = await signIn()
  const { entity } = devices.whiteLamp

  const sections = [
    [{ entity: weather.entity, type: 'custom:porcelain-weather', view: 'today' }],
    [{ entity: weather.entity, type: 'custom:porcelain-weather', view: 'week' }],
    ['switch', 'slider', 'dial'].map(view => ({ entity, type: 'custom:porcelain-tile', view })),
  ].map(cards => ({ cards, type: 'grid' }))

  await saveDashboard(connection, {
    config: { views: [{ sections, type: 'sections' }] },
    isListed: false,
    path: cardsPath,
    title: 'Pictures',
  })

  connection.close()
}

const deleteCardsPage = async (): Promise<void> => {
  const connection = await signIn()
  await deleteDashboards(connection, cardsPath)
  connection.close()
}

/**
 * Cuts one section of that page out, with the height it has there.
 */
const captureSection = async (browser: Browser, shot: Shot, index: number): Promise<Picture> => {
  const page = await open(browser, shot)
  // A section has no role and no name, so it is found by its element.
  const section = page.locator('hui-section').nth(index)
  await section.waitFor()
  await Bun.sleep(settleMs)
  const box = await section.boundingBox()

  if (!box) {
    throw new Error(`no section ${index} on ${shot.path}`)
  }

  const clip = {
    height: box.height + 2 * margin,
    width: box.width + 2 * margin,
    x: box.x - margin,
    y: box.y - margin,
  }

  const image = await page.screenshot({ animations: 'disabled', clip })
  await page.context().close()

  return { height: clip.height, image }
}

/**
 * Sets pictures side by side on a transparent ground, so that one file fits a light and a dark page.
 */
const compose = async (
  browser: Browser,
  name: string,
  pictures: Picture[],
  align = 'flex-end'
): Promise<void> => {
  const page = await browser.newPage({ viewport: { height: 100, width: 100 } })

  const images = pictures
    .map(
      ({ height, image }) =>
        `<img height="${height}" src="data:image/png;base64,${image.toString('base64')}">`
    )
    .join('')

  await page.setContent(`<style>
      body { align-items: ${align}; display: inline-flex; gap: 24px; margin: 0; padding: 2px; }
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
const views: Picture[] = []

await createCardsPage()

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

for (const scheme of ['light', 'dark'] as const) {
  // All three sections stand one below the other, and all are in view.
  const onCards = {
    path: `/${cardsPath}/0`,
    scale: 1.5,
    scheme,
    viewport: { height: 1900, width: 390 },
  }

  await compose(
    chrome,
    `weather-${scheme}`,
    [await captureSection(chrome, onCards, 0), await captureSection(chrome, onCards, 1)],
    'flex-start'
  )

  views.push(await captureSection(chrome, onCards, 2))
}

await compose(chrome, 'views', views)

// Tall enough that the card is in view without scrolling, below the weather and the rooms before it.
const card = { path: home, scale: 1.5, viewport: { height: 2600, width: phone.width } }

dials.push(
  { height: 600, image: await captureDial(chrome, { ...card, scheme: 'light' }, 'Warmth') },
  { height: 600, image: await captureDial(chrome, { ...card, scheme: 'dark' }, 'Glow') }
)

await compose(chrome, 'dials', dials)
await deleteCardsPage()
await chrome.close()
