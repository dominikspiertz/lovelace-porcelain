/**
 * Writes the pictures of README.md to docs/readme/, all of them from the test home. Start it fresh
 * with `bun run e2e:reset`, then `bun run screenshots`: the home then starts in its state for
 * pictures (see model.py), with every state there is. Afterwards `bun run e2e:reset` again, so that
 * the tests get their usual home back.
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

// The whole view of a computer with its sidebar, each as tall as what it shows.
const homeWindow = { height: 1920, width: 1440 }
const energyWindow = { height: 912, width: 1440 }
const climateWindow = { height: 770, width: 1440 }
const tablet = { height: 1194, width: 834 }
const phone = { height: 844, width: 390 }
const socketAddress = /\/api\/websocket$/u
const showAllName = /^Show all/u

/**
 * Page around a single card, so that its corners and shadow stay whole.
 */
const margin = 10

/**
 * A dashboard for the pictures of single cards, there only while they are taken.
 */
const cardsPath = 'porcelain-pictures'

/**
 * The dashboard of the test home with one device of every kind, which a home would not have.
 */
const allKindsPath = 'porcelain-devices'

type Scheme = 'light' | 'dark'

interface Shot {
  path: string
  /**
   * Prepares the loaded page, such as opening a list.
   */
  prepare?: (page: Page) => Promise<void>
  scale?: number
  scheme: Scheme
  viewport: { height: number; width: number }
}

interface Picture {
  height: number
  image: Buffer
  width: number
}

interface Message {
  entity_ids?: string[]
  id?: number
  result?: unknown
  type?: string
}

/**
 * Power of the last 24 hours as the made-up home would have had it: a test home that has just started
 * has no history of states yet, and only its statistics are written into the past.
 */
const createPowerHistory = (): { lu: number; s: string }[] =>
  Array.from({ length: 96 }, (_, index) => {
    const hour = (new Date().getHours() + index / 4) % 24
    const peak = (middle: number, width: number) => Math.exp(-(((hour - middle) / width) ** 2))
    const watts = 190 + 620 * peak(7, 1.2) + 380 * peak(13, 1.5) + 760 * peak(20, 2)

    return {
      lu: Date.now() / 1000 - (96 - index) * 900,
      s: String(Math.round(watts + 40 * Math.sin(index * 2.3))),
    }
  })

/**
 * Answers the question for the history of states in place of Home Assistant.
 */
const fillPowerHistory = async (page: Page): Promise<void> => {
  await page.routeWebSocket(socketAddress, socket => {
    const server = socket.connectToServer()
    const asked = new Map<number, string[]>()

    const read = (data: string | Buffer): Message[] => [JSON.parse(String(data))].flat()

    socket.onMessage(data => {
      for (const { entity_ids: ids, id, type } of read(data)) {
        if (type === 'history/history_during_period' && id !== undefined && ids) {
          asked.set(id, ids)
        }
      }

      server.send(data)
    })

    server.onMessage(data => {
      for (const message of read(data)) {
        const ids = asked.get(message.id ?? -1)

        if (ids) {
          message.result = Object.fromEntries(ids.map(id => [id, createPowerHistory()]))
        }

        socket.send(JSON.stringify(message))
      }
    })
  })
}

/**
 * How the made-up user reads numbers, dates and times: as in most of Europe, with the euro sign after
 * the amount. Without it Home Assistant follows the English of the pictures.
 */
const setProfile = async (value: object | null): Promise<void> => {
  const connection = await signIn()
  await connection.sendMessagePromise({ key: 'language', type: 'frontend/set_user_data', value })
  connection.close()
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

  const page = await context.newPage()
  await fillPowerHistory(page)
  await page.goto('/')
  await page.getByRole('heading', { name: 'Favorites' }).waitFor()
  await page.goto(shot.path)
  await page.evaluate(() => document.fonts.ready)

  return page
}

const capture = async (browser: Browser, shot: Shot, ready: string): Promise<Picture> => {
  const page = await open(browser, shot)
  await page.getByRole('heading', { name: ready }).first().waitFor()
  await shot.prepare?.(page)
  await Bun.sleep(settleMs)
  const image = await page.screenshot({ animations: 'disabled' })
  await page.context().close()

  return { ...shot.viewport, image }
}

const showAll = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: showAllName }).first().click()
}

const scrollDown =
  (pixels: number) =>
  async (page: Page): Promise<void> => {
    await page.mouse.move(phone.width / 2, phone.height / 2)
    await page.mouse.wheel(0, pixels)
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
 * One section per card, so that each can be cut out on its own.
 */
const createCardsPage = async (): Promise<void> => {
  const connection = await signIn()
  const { entity } = devices.whiteLamp

  const sections = [
    [{ entity: weather.entity, type: 'custom:porcelain-weather', view: 'today' }],
    [{ entity: weather.entity, type: 'custom:porcelain-weather', view: 'week' }],
    ['switch', 'slider', 'dial'].map(view => ({ entity, type: 'custom:porcelain-tile', view })),
    [{ type: 'custom:porcelain-attention' }],
    [{ type: 'custom:porcelain-rooms' }],
    [{ by: 'device', type: 'custom:porcelain-ranking' }],
    [{ type: 'custom:porcelain-usage' }],
  ].map(cards => ({ cards, type: 'grid' }))

  await saveDashboard(connection, {
    config: { views: [{ sections, type: 'sections' }] },
    isListed: false,
    path: cardsPath,
    title: 'Pictures',
  })

  await deleteDashboards(connection, allKindsPath)
  connection.close()
}

const deleteCardsPage = async (): Promise<void> => {
  const connection = await signIn()
  await deleteDashboards(connection, cardsPath)
  connection.close()
}

/**
 * Cuts one section of that page out, with the size it has there.
 */
const captureSection = async (browser: Browser, shot: Shot, index: number): Promise<Picture> => {
  const page = await open(browser, shot)
  // A section has no role and no name, so it is found by its element.
  const section = page.locator('hui-section').nth(index)
  await section.waitFor()
  await shot.prepare?.(page)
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

  return { height: clip.height, image, width: clip.width }
}

const source = ({ image }: Picture): string => `data:image/png;base64,${image.toString('base64')}`

/**
 * Takes the picture of a page made of others, on a transparent ground, so that one file fits a light
 * and a dark page.
 */
const render = async (browser: Browser, name: string, body: string): Promise<void> => {
  const page = await browser.newPage({ viewport: { height: 100, width: 100 } })

  await page.setContent(`<style>
      body { display: inline-block; margin: 0; }
      .row { align-items: flex-end; display: flex; gap: 24px; padding: 2px; }
      .top { align-items: flex-start; }
      .column { display: flex; flex-direction: column; gap: 8px; }
      .card { border-radius: 28px; box-shadow: 0 0 0 1px rgb(128 128 128 / 35%); }
      .stage { position: relative; }
      .stage > * { position: absolute; }
      .window, .tablet, .phone { box-shadow: 0 30px 70px rgb(0 0 0 / 28%), 0 0 0 1px rgb(128 128 128 / 45%); }
      .window { border-radius: 16px; overflow: hidden; }
      .bar { background: #e4e4e6; display: flex; gap: 9px; height: 44px; align-items: center; padding-left: 18px; }
      .bar i { background: #b4b4ba; border-radius: 50%; height: 13px; width: 13px; }
      .screen { display: grid; }
      .screen img { display: block; grid-area: 1 / 1; }
      /* Light above the slant, dark below it. */
      .screen img + img { clip-path: polygon(68% 0, 100% 0, 100% 100%, 32% 100%); }
      .tablet { background: #17171a; border-radius: 44px; padding: 20px; }
      .tablet img { border-radius: 26px; display: block; }
      .phone { background: #17171a; border-radius: 62px; padding: 13px; }
      .phone img { border-radius: 50px; display: block; }
    </style>${body}`)
  await page.locator('body').screenshot({ omitBackground: true, path: `${folder}/${name}.png` })
  await page.close()
}

interface Place {
  width: number
  x: number
  y: number
}

const drawWindow = (light: Picture, dark: Picture, { width, x, y }: Place): string =>
  `<div class="window" style="left:${x}px;top:${y}px;width:${width}px">
    <div class="bar"><i></i><i></i><i></i></div>
    <div class="screen"><img width="${width}" src="${source(light)}"><img width="${width}" src="${source(dark)}"></div>
  </div>`

const drawDevice = (kind: 'phone' | 'tablet', picture: Picture, { width, x, y }: Place): string =>
  `<div class="${kind}" style="left:${x}px;top:${y}px"><img width="${width}" src="${source(picture)}"></div>`

const composeStage = async (
  browser: Browser,
  name: string,
  size: { height: number; width: number },
  parts: string[]
): Promise<void> => {
  await render(
    browser,
    name,
    `<div class="stage" style="width:${size.width}px;height:${size.height}px">${parts.join('')}</div>`
  )
}

/**
 * Cards side by side, each column from the top.
 */
const composeColumns = async (
  browser: Browser,
  name: string,
  columns: Picture[][],
  align = 'top'
): Promise<void> => {
  const markup = columns
    .map(
      column =>
        `<div class="column">${column
          .map(picture => `<img class="card" height="${picture.height}" src="${source(picture)}">`)
          .join('')}</div>`
    )
    .join('')

  await render(browser, name, `<div class="row ${align}">${markup}</div>`)
}

const chrome = await chromium.launch()

const home = '/porcelain-home/home'
const climate = '/porcelain-home/climate'
const energy = '/porcelain-home/energy'

await setProfile({
  date_format: 'DMY',
  first_weekday: 'monday',
  language: 'en-GB',
  number_format: 'decimal_comma',
  time_format: '24',
  time_zone: 'local',
})
await createCardsPage()

const schemes = ['light', 'dark'] as const

const takeWindow = async (
  path: string,
  viewport: Shot['viewport'],
  ready: string
): Promise<[Picture, Picture]> => {
  const [light, dark] = await Promise.all(
    schemes.map(scheme => capture(chrome, { path, scheme, viewport }, ready))
  )

  return [light as Picture, dark as Picture]
}

const takePhone = (scheme: Scheme, path: string, ready: string, prepare?: Shot['prepare']) =>
  capture(chrome, { path, prepare, scale: 2, scheme, viewport: phone }, ready)

const takeTablet = (scheme: Scheme, path: string, ready: string) =>
  capture(chrome, { path, scheme, viewport: tablet }, ready)

// The first picture: a computer, a tablet and a phone.
const homeShots = await takeWindow(home, homeWindow, 'Office')
const phoneHome = await takePhone('light', home, 'Favorites', showAll)
const tabletClimate = await takeTablet('dark', climate, 'History')

await composeStage(chrome, 'hero', { height: 2080, width: 2300 }, [
  drawWindow(...homeShots, { width: 1440, x: 50, y: 40 }),
  drawDevice('tablet', tabletClimate, { width: 740, x: 1470, y: 190 }),
  drawDevice('phone', phoneHome, { width: 390, x: 1600, y: 1130 }),
])

// On a narrow page the computer would be too small to read.
const phoneEnergy = await takePhone('dark', energy, 'Used')

await composeStage(chrome, 'hero-narrow', { height: 960, width: 880 }, [
  drawDevice('phone', phoneHome, { width: 390, x: 20, y: 20 }),
  drawDevice('phone', phoneEnergy, { width: 390, x: 444, y: 60 }),
])

// The Energy and Climate views as a computer shows them, and as a phone does.
const energyShots = await takeWindow(energy, energyWindow, 'Used')
const climateShots = await takeWindow(climate, climateWindow, 'History')

for (const [name, shots, viewport] of [
  ['energy', energyShots, energyWindow],
  ['climate', climateShots, climateWindow],
] as const) {
  await composeStage(
    chrome,
    name,
    { height: viewport.height + 44 + 110, width: viewport.width + 100 },
    [drawWindow(...shots, { width: viewport.width, x: 50, y: 30 })]
  )
}

for (const [name, path, ready, down] of [
  ['energy-narrow', energy, 'Used', 850],
  ['climate-narrow', climate, 'History', 520],
] as const) {
  await composeStage(chrome, name, { height: 930, width: 880 }, [
    drawDevice('phone', await takePhone('light', path, ready), { width: 390, x: 20, y: 20 }),
    drawDevice('phone', await takePhone('dark', path, ready, scrollDown(down)), {
      width: 390,
      x: 444,
      y: 40,
    }),
  ])
}

// Tablets get a picture of their own.
await composeStage(chrome, 'tablet', { height: 1340, width: 1800 }, [
  drawDevice('tablet', await takeTablet('light', home, 'Favorites'), { width: 834, x: 50, y: 30 }),
  drawDevice('tablet', await takeTablet('dark', energy, 'Used'), { width: 834, x: 912, y: 70 }),
])

// Single cards. All sections stand one below the other, and all are in view.
const cardsShot = (scheme: Scheme, prepare?: Shot['prepare']): Shot => ({
  path: `/${cardsPath}/0`,
  prepare,
  scale: 1.5,
  scheme,
  viewport: { height: 4200, width: 390 },
})

const views: Picture[] = []

for (const scheme of schemes) {
  const section = (index: number, prepare?: Shot['prepare']) =>
    captureSection(chrome, cardsShot(scheme, prepare), index)

  await composeColumns(chrome, `weather-${scheme}`, [[await section(0)], [await section(1)]])
  views.push(await section(2))

  const attention = await section(3, showAll)
  const rooms = await section(4)
  const ranking = await section(5)
  const usage = await section(6)

  await composeColumns(chrome, `states-${scheme}`, [[attention], [ranking, rooms], [usage]])
  await composeColumns(chrome, `states-narrow-${scheme}`, [[attention, rooms, ranking]])
}

await composeColumns(chrome, 'views', [[views[0] as Picture], [views[1] as Picture]], 'top')

// Tall enough that the card is in view without scrolling, below the weather and the rooms before it.
const card = { path: home, scale: 1.5, viewport: { height: 2600, width: phone.width } }

const dials = [
  await captureDial(chrome, { ...card, scheme: 'light' }, 'Warmth'),
  await captureDial(chrome, { ...card, scheme: 'dark' }, 'Glow'),
]

await composeColumns(
  chrome,
  'dials',
  dials.map(image => [{ height: 600, image, width: phone.width }])
)
await deleteCardsPage()
await setProfile(null)
await chrome.close()
