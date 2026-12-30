import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('Home in the test home', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/porcelain-home/home')
  })

  test('shows the dial of the chosen lamp', async ({ page }) => {
    const dial = page.getByRole('slider', { name: 'Warmth' })
    await expect(dial).toHaveAttribute('aria-valuetext', /^\d+ Kelvin$/u)
  })

  test('colors the warmth scale from cold to warm', async ({ page }) => {
    // A tick has no role and no name, so it is found by its element.
    const ticks = page.getByRole('slider', { name: 'Warmth' }).locator('line')

    // The made-up lamps reach from 2200 to 4000 Kelvin.
    await expect(ticks.first()).toHaveCSS('stroke', 'rgb(255, 206, 166)')
    await expect(ticks.last()).toHaveCSS('stroke', 'rgb(255, 146, 39)')
  })

  // The browsers share one kettle.
  test('switches a device', { lock: 'kettle' }, async ({ page }) => {
    const kettle = page.getByRole('switch', { name: 'Kettle' })
    const wasOn = await kettle.isChecked()

    await kettle.click()

    await expect(kettle).toBeChecked({ checked: !wasOn })
  })

  test('draws its icons for the cards of Home Assistant', async ({ page }) => {
    // An icon has no role and no name, so the card around it is found by its element.
    const icon = page.locator('hui-tile-card', { hasText: 'Kettle' }).locator('ha-tile-icon path')
    await expect(icon).toHaveAttribute('d', /^M[\d.]+ [\d.]+m/u)
  })

  test('shows its text in its own font', async ({ page }) => {
    const countLoaded = () =>
      page.evaluate(
        () =>
          [...document.fonts].filter(
            ({ family, status }) => family.includes('Porcelain Geist') && status === 'loaded'
          ).length
      )

    await expect.poll(countLoaded).toBeGreaterThan(0)
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no known accessibility fault in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.getByRole('table').waitFor()

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        // Home Assistant itself forbids zooming with two fingers.
        .disableRules('meta-viewport')
        .analyze()

      expect(violations).toEqual([])
    })
  }
})

test.describe('the dial of a lamp with color', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/porcelain-color/0')
  })

  // The browsers share one LED strip.
  test('sets its color', { lock: 'led-strip' }, async ({ page }) => {
    const dial = page.getByRole('slider', { name: 'Color' })
    await expect(dial).toHaveAttribute('aria-valuetext', /^\d+°$/u)
    const isRed = (await dial.getAttribute('aria-valuetext')) === '0°'

    await dial.press(isRed ? 'End' : 'Home')
    // Only a new page shows what the lamp itself reports.
    await page.reload()

    await expect(dial).toHaveAttribute('aria-valuetext', isRed ? '360°' : '0°')
  })

  test('turns white and stays accessible', { lock: 'led-strip' }, async ({ page }) => {
    const dial = page.getByRole('slider', { name: 'Color' })
    const white = page.getByRole('button', { exact: true, name: 'White' })

    await white.click()
    // Only a new page shows what the lamp itself reports.
    await page.reload()

    await expect(dial).toHaveAttribute('aria-valuetext', 'White')
    await expect(white).toHaveAttribute('aria-pressed', 'true')
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      // Home Assistant itself forbids zooming with two fingers.
      .disableRules('meta-viewport')
      .analyze()
    expect(violations).toEqual([])

    // The other tests expect the strip to shine in a color.
    await dial.press('Home')
    await page.reload()
    await expect(dial).toHaveAttribute('aria-valuetext', '0°')
  })

  test('has room for the white button on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ height: 812, width: 375 })
    const white = page.getByRole('button', { exact: true, name: 'White' })
    // A tick has no role and no name, so it is found by its element.
    const ticks = page.getByRole('slider', { name: 'Color' }).locator('line')
    await ticks.first().waitFor()

    const button = await white.boundingBox()
    const tops = await ticks.evaluateAll(lines =>
      lines.map(line => line.getBoundingClientRect().top)
    )

    expect(button?.width).toBeGreaterThanOrEqual(44)
    expect(button?.height).toBeGreaterThanOrEqual(44)
    expect((button?.y ?? 0) + (button?.height ?? 0)).toBeLessThanOrEqual(Math.min(...tops))
  })

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no known accessibility fault in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.getByRole('slider', { name: 'Color' }).waitFor()

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        // Home Assistant itself forbids zooming with two fingers.
        .disableRules('meta-viewport')
        .analyze()

      expect(violations).toEqual([])
    })
  }
})

test.describe('Home on a tablet', () => {
  test.use({ viewport: { height: 1000, width: 800 } })

  test('leaves no gap beside the rooms', async ({ page }) => {
    await page.goto('/porcelain-home/home')
    const rooms = page.getByRole('table')

    // Half of the page would be less than 400.
    await expect.poll(async () => (await rooms.boundingBox())?.width).toBeGreaterThan(600)
  })
})

test.describe('Climate on a phone', () => {
  test.use({ viewport: { height: 500, width: 390 } })

  test('leaves a room in the normal range without a warning color after scrolling', async ({
    page,
  }) => {
    await page.goto('/porcelain-home/climate')
    // The curve has no role and no name, so it is found by its element.
    const curve = page.locator('porcelain-climate-chart').nth(1).locator('porcelain-trace').nth(2)
    // At the foot of the window, far from where the drawing begins.
    await curve.evaluate(element => element.scrollIntoView({ block: 'end' }))
    await expect(curve.locator('path').first()).toHaveAttribute('d', /^M/u)

    const image = (await curve.screenshot()).toString('base64')

    // Amber and red have far more red than blue, the text color and the newest dot do not.
    const coloredPixels = await page.evaluate(async data => {
      const picture = new Image()
      picture.src = `data:image/png;base64,${data}`
      await picture.decode()
      const canvas = new OffscreenCanvas(picture.width, picture.height)
      const context = canvas.getContext('2d')
      context?.drawImage(picture, 0, 0)
      const pixels = context?.getImageData(0, 0, picture.width, picture.height).data ?? []

      return pixels.filter((red, index) => index % 4 === 0 && red - (pixels[index + 2] ?? red) > 60)
        .length
    }, image)

    expect(coloredPixels).toBe(0)
  })
})
