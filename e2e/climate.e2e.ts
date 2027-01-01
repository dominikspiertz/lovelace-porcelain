import { expect } from '@playwright/test'
import { test } from './fixtures/test'

test.describe('on a phone', () => {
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

test('keeps the readings of all rooms in their columns', async ({ dashboard, page }) => {
  // The kitchen of the test home has no humidity sensor.
  await dashboard.openCards({ type: 'custom:porcelain-rooms' })
  await expect(page.getByRole('row', { name: /^Kitchen.*No sensor/u })).toBeVisible()
  const rows = await page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader') })
    .all()

  for (const column of [0, 1]) {
    const boxes = await Promise.all(
      rows.map(row => row.getByRole('cell').nth(column).boundingBox())
    )
    const edges = new Set(boxes.map(box => Math.round((box?.x ?? 0) + (box?.width ?? 0))))

    expect(edges.size, `column ${column} ends at ${[...edges].join(', ')}px`).toBe(1)
  }
})
