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

// The screen of a computer with its sidebar. Energy and Climate are as tall as what they show.
const homeScreen = { height: 900, width: 1440 }
const energyWindow = { height: 912, width: 1440 }
const climateWindow = { height: 770, width: 1440 }

/**
 * A drawn phone or tablet, in the points of the real thing: an iPhone 16 (71.6 x 147.6 mm around a
 * screen of 393 x 852) and an 11-inch iPad Air (178.5 x 247.6 mm around 820 x 1180). The corners of
 * the body have the radius of the screen plus the bezel, so that both bend around the same point.
 * The page of Home Assistant sits between the status area at the top and the home bar at the bottom.
 */
const hardware = {
  phone: { bezel: 19.7, bottom: 34, radius: 55, screen: { height: 852, width: 393 }, top: 59 },
  tablet: { bezel: 53.6, bottom: 20, radius: 18, screen: { height: 1180, width: 820 }, top: 24 },
}

type Kind = keyof typeof hardware

const viewportOf = (kind: Kind) => {
  const { bottom, screen, top } = hardware[kind]

  return { height: screen.height - top - bottom, width: screen.width }
}

const tablet = viewportOf('tablet')
const phone = viewportOf('phone')

/**
 * The width of the cards that are cut out on their own.
 */
const cardWidth = 390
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

/**
 * A page as a device shows it, with the colors of its theme for the rest of the screen.
 */
interface Screen extends Picture {
  background: string
  ink: string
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

const capture = async (browser: Browser, shot: Shot, ready: string): Promise<Screen> => {
  const page = await open(browser, shot)
  await page.getByRole('heading', { name: ready }).first().waitFor()
  await shot.prepare?.(page)
  await Bun.sleep(settleMs)
  const image = await page.screenshot({ animations: 'disabled' })
  const colors = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)

    return {
      background: style.getPropertyValue('--primary-background-color'),
      ink: style.getPropertyValue('--primary-text-color'),
    }
  })
  await page.context().close()

  return { ...shot.viewport, ...colors, image }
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
      .window, .device { box-shadow: 0 30px 70px rgb(0 0 0 / 28%), 0 0 0 1px rgb(128 128 128 / 55%); }
      .window { border-radius: 12px; overflow: hidden; }
      .bar { background: #e4e4e6; display: flex; gap: 9px; height: 44px; align-items: center; padding-left: 18px; }
      .bar i { background: #b4b4ba; border-radius: 50%; height: 13px; width: 13px; }
      .screen { display: grid; }
      .screen img { display: block; grid-area: 1 / 1; }
      /* In a split window light is above the slant, dark below it. */
      .screen img + img { clip-path: polygon(68% 0, 100% 0, 100% 100%, 32% 100%); }
      .device { background: #17171a; }
      /* The metal rim of the body. */
      .device::after { border-radius: inherit; box-shadow: inset 0 0 0 2px #55555c; content: ''; inset: 0; position: absolute; }
      .display { overflow: hidden; position: relative; }
      .display img, .display svg { display: block; left: 0; position: absolute; width: 100%; }
      /* A page runs out softly above the home bar. */
      .fade { left: 0; position: absolute; width: 100%; }
      .display svg { font: 600 17px -apple-system, sans-serif; top: 0; }
      .camera { background: #2b2d38; border-radius: 50%; position: absolute; }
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

const battery = (x: number, y: number): string =>
  `<rect x="${x}" y="${y}" width="24" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4"/>
  <rect x="${x + 2}" y="${y + 2}" width="17" height="8" rx="2" fill="currentColor"/>
  <rect x="${x + 25.5}" y="${y + 4}" width="1.5" height="4" rx="0.7" fill="currentColor" opacity="0.4"/>`

const signal = (x: number, y: number): string =>
  [4, 6, 9, 12]
    .map(
      (height, index) =>
        `<rect x="${x + index * 5}" y="${y - height}" width="3.2" height="${height}" rx="1" fill="currentColor"/>`
    )
    .join('')

/**
 * What the device itself draws over its screen: the time, the battery, the home bar and, on a phone,
 * the island of the camera.
 */
const drawStatus = (kind: Kind): string => {
  const { height, width } = hardware[kind].screen
  const bar = kind === 'phone' ? 140 : 300
  const parts =
    kind === 'phone'
      ? `<rect x="${(width - 126) / 2}" y="11" width="126" height="37" rx="18.5" fill="#000"/>
        <text x="66" y="36" text-anchor="middle" fill="currentColor">09:30</text>
        ${signal(294, 36)}${battery(322, 24)}`
      : `<text x="26" y="17" fill="currentColor" font-size="13">09:30</text>
        ${signal(width - 76, 17)}${battery(width - 50, 5)}`

  return `<svg viewBox="0 0 ${width} ${height}">${parts}
    <rect x="${(width - bar) / 2}" y="${height - 13}" width="${bar}" height="5" rx="2.5" fill="currentColor"/>
  </svg>`
}

/**
 * How large a device is when its body is that wide.
 */
const sizeOf = (kind: Kind, width: number): { height: number; scale: number } => {
  const { bezel, screen } = hardware[kind]
  const scale = width / (screen.width + 2 * bezel)

  return { height: (screen.height + 2 * bezel) * scale, scale }
}

const drawDevice = (kind: Kind, picture: Screen, { width, x, y }: Place): string => {
  const { bezel, bottom, radius, screen, top } = hardware[kind]
  const { scale } = sizeOf(kind, width)
  // The front camera of the tablet sits in the middle of a long side.
  const camera =
    kind === 'tablet'
      ? `<b class="camera" style="height:${12 * scale}px;width:${12 * scale}px;right:${(bezel / 2 - 6) * scale}px;top:calc(50% - ${6 * scale}px)"></b>`
      : ''

  return `<div class="device" style="left:${x}px;top:${y}px;padding:${bezel * scale}px;border-radius:${(radius + bezel) * scale}px">
    <div class="display" style="background:${picture.background};color:${picture.ink};border-radius:${radius * scale}px;height:${screen.height * scale}px;width:${screen.width * scale}px">
      <img style="top:${top * scale}px" src="${source(picture)}">
      <i class="fade" style="background:linear-gradient(transparent, ${picture.background});bottom:${bottom * scale}px;height:${30 * scale}px"></i>
      ${drawStatus(kind)}
    </div>${camera}
  </div>`
}

const composeStage = async (
  browser: Browser,
  name: string,
  { parts, size }: Stage
): Promise<void> => {
  await render(
    browser,
    name,
    `<div class="stage" style="width:${size.width}px;height:${size.height}px">${parts.join('')}</div>`
  )
}

/**
 * The same three devices in light and in dark.
 */
interface Theme {
  desktop: Picture
  phone: Screen
  tablet: Screen
}

interface Stage {
  parts: string[]
  size: { height: number; width: number }
}

const drawScreen = (picture: Picture, { width, x, y }: Place): string =>
  `<div class="window" style="left:${x}px;top:${y}px;width:${width}px">
    <div class="bar"><i></i><i></i><i></i></div>
    <div class="screen"><img width="${width}" src="${source(picture)}"></div>
  </div>`

/**
 * A device that stands on a line.
 */
const stand = (
  kind: Kind,
  picture: Screen,
  { baseline, width, x }: { baseline: number; width: number; x: number }
): string => drawDevice(kind, picture, { width, x, y: baseline - sizeOf(kind, width).height })

/**
 * The first picture: light over dark, the devices side by side on one line and nothing covered. The
 * width of a tablet or phone is that of its body.
 */
const layoutRows = (themes: Theme[]): Stage => ({
  parts: themes.flatMap(({ desktop, phone: small, tablet: medium }, index) => {
    const baseline = index * 1030 + 974

    return [
      drawScreen(desktop, { width: 1440, x: 40, y: baseline - 944 }),
      stand('tablet', medium, { baseline, width: 600, x: 1525 }),
      stand('phone', small, { baseline, width: 326, x: 2170 }),
    ]
  }),
  size: { height: 2060, width: 2546 },
})

// The same three on a page as narrow as a phone.
const layoutRowsNarrow = (themes: Theme[]): Stage => ({
  parts: themes.flatMap(({ desktop, phone: small, tablet: medium }, index) => {
    const top = index * 1380
    const baseline = top + 1350

    return [
      drawScreen(desktop, { width: 860, x: 20, y: top + 20 }),
      stand('tablet', medium, { baseline, width: 510, x: 15 }),
      stand('phone', small, { baseline, width: 342, x: 541 }),
    ]
  }),
  size: { height: 2760, width: 900 },
})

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

// The first picture: a computer, a tablet and a phone, in light and in dark.
const takeTheme = async (scheme: Scheme): Promise<Theme> => ({
  desktop: await capture(chrome, { path: home, scheme, viewport: homeScreen }, 'Office'),
  phone: await takePhone(scheme, home, 'Favorites', showAll),
  tablet: await takeTablet(scheme, climate, 'History'),
})

const heroThemes = [await takeTheme('light'), await takeTheme('dark')]

await composeStage(chrome, 'hero', layoutRows(heroThemes))
await composeStage(chrome, 'hero-narrow', layoutRowsNarrow(heroThemes))

// The Energy and Climate views as a computer shows them, and as a phone does.
const energyShots = await takeWindow(energy, energyWindow, 'Used')
const climateShots = await takeWindow(climate, climateWindow, 'History')

for (const [name, shots, viewport] of [
  ['energy', energyShots, energyWindow],
  ['climate', climateShots, climateWindow],
] as const) {
  await composeStage(chrome, name, {
    parts: [drawWindow(...shots, { width: viewport.width, x: 50, y: 30 })],
    size: { height: viewport.height + 44 + 110, width: viewport.width + 100 },
  })
}

for (const [name, path, ready, down] of [
  ['energy-narrow', energy, 'Used', 850],
  ['climate-narrow', climate, 'History', 520],
] as const) {
  const parts = [
    drawDevice('phone', await takePhone('light', path, ready), { width: 416, x: 20, y: 20 }),
    drawDevice('phone', await takePhone('dark', path, ready, scrollDown(down)), {
      width: 416,
      x: 444,
      y: 40,
    }),
  ]

  await composeStage(chrome, name, { parts, size: { height: 930, width: 880 } })
}

// Tablets get a picture of their own.
const tablets = [
  drawDevice('tablet', await takeTablet('light', home, 'Favorites'), { width: 850, x: 40, y: 30 }),
  drawDevice('tablet', await takeTablet('dark', energy, 'Used'), { width: 850, x: 910, y: 70 }),
]

await composeStage(chrome, 'tablet', { parts: tablets, size: { height: 1340, width: 1800 } })

// Single cards. All sections stand one below the other, and all are in view.
const cardsShot = (scheme: Scheme, prepare?: Shot['prepare']): Shot => ({
  path: `/${cardsPath}/0`,
  prepare,
  scale: 1.5,
  scheme,
  viewport: { height: 4200, width: cardWidth },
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
const card = { path: home, scale: 1.5, viewport: { height: 2600, width: cardWidth } }

const dials = [
  await captureDial(chrome, { ...card, scheme: 'light' }, 'Warmth'),
  await captureDial(chrome, { ...card, scheme: 'dark' }, 'Glow'),
]

await composeColumns(
  chrome,
  'dials',
  dials.map(image => [{ height: 600, image, width: cardWidth }])
)

await deleteCardsPage()
await setProfile(null)
await chrome.close()
