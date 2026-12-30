import type { Page } from '@playwright/test'

interface Home {
  areas: Record<string, { name: string }>
  devices: Record<string, { name: string | null }>
  states: Record<string, { attributes: { friendly_name?: string } }>
}

interface Span {
  left: number
  right: number
}

/**
 * A text of the page with all that surrounds it, from the inside out.
 */
interface MeasuredText extends Span {
  holders: (Span & { cuts: boolean })[]
  /**
   * How many lines each of its words stands on.
   */
  lines: number[]
  tags: string[]
  words: string
}

/**
 * Where a text of Porcelain can stand.
 */
const hosts = /^(?:HA-CARD|HUI-HEADING-CARD|HA-FORM|PORCELAIN-.*)$/u

/**
 * Less is rounding.
 */
const tolerance = 1

const listNames = async (page: Page): Promise<(string | null | undefined)[]> =>
  await page.evaluate(() => {
    const { hass } = document.querySelector('home-assistant') as Element & { hass: Home }

    return [
      ...Object.values(hass.states).map(({ attributes }) => attributes.friendly_name),
      ...[...Object.values(hass.areas), ...Object.values(hass.devices)].map(({ name }) => name),
    ]
  })

/**
 * Runs in the page, so it can use nothing from outside.
 */
const measureTexts = (): MeasuredText[] => {
  const listAncestors = (node: Node): Element[] => {
    const { parentNode } = node
    const host = parentNode instanceof ShadowRoot ? parentNode.host : node.parentElement
    const parent = (node instanceof Element && node.assignedSlot) || host

    return parent ? [parent, ...listAncestors(parent)] : []
  }

  const listTexts = (node: Node): Text[] =>
    node instanceof Text
      ? [node]
      : [node, ...(node instanceof Element && node.shadowRoot ? [node.shadowRoot] : [])]
          .flatMap(({ childNodes }) => [...childNodes])
          .flatMap(listTexts)

  const measure = (text: Text, start = 0, end = text.length): DOMRect[] => {
    const range = document.createRange()
    range.setStart(text, start)
    range.setEnd(text, end)

    return [...range.getClientRects()].filter(({ width }) => width > 0)
  }

  const isShown = ({ parentElement: parent }: Text): boolean =>
    !parent || parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })

  return listTexts(document.body)
    .filter(text => text.data.trim() && isShown(text) && measure(text).length > 0)
    .map(text => {
      const ancestors = listAncestors(text)
      const boxes = measure(text)

      return {
        holders: ancestors
          .map(element => ({
            box: element.getBoundingClientRect(),
            style: getComputedStyle(element),
          }))
          .filter(({ style }) => style.display !== 'contents' && style.display !== 'inline')
          .map(({ box, style }) => ({
            cuts: style.overflowX !== 'visible',
            left: box.left,
            right: box.right,
          })),
        left: Math.min(...boxes.map(({ left }) => left)),
        lines: [...text.data.matchAll(/[\p{Script=Latin}\d]+/gu)].map(
          ({ 0: word, index }) =>
            new Set(measure(text, index, index + word.length).map(({ top }) => Math.round(top)))
              .size
        ),
        right: Math.max(...boxes.map(({ right }) => right)),
        tags: ancestors.map(({ tagName }) => tagName),
        words: text.data.trim().replace(/\s+/gu, ' '),
      }
    })
}

const findFault = ({ holders, left, lines, right }: MeasuredText): string | undefined => {
  // The nearest box that a text leaves: what lies around it is then left as well.
  const holder = holders.find(box => left < box.left - tolerance || right > box.right + tolerance)

  if (holder) {
    return holder.cuts ? 'cut off' : 'reaches out'
  }

  return lines.some(count => count > 1) ? 'broken word' : undefined
}

/**
 * A text that only a screen reader gets stands in a box of one pixel.
 */
const isForReaders = ({ holders }: MeasuredText): boolean =>
  holders.some(({ cuts, left, right }) => cuts && right - left <= 1)

/**
 * Every text of Porcelain and of the cards it uses that does not fit where it stands: cut off by a
 * box, reaching out of its box, or broken in the middle of a word. Left out are the names that a home
 * gives its devices and rooms, and the tiles of Home Assistant, which shorten a long state themselves.
 */
export const findMisfits = async (page: Page): Promise<string[]> => {
  // Until its font has arrived, a text has another width.
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const names = await listNames(page)
  const texts = await page.evaluate(measureTexts)

  return texts
    .filter(({ tags }) => tags.some(tag => hosts.test(tag)) && !tags.includes('HUI-TILE-CARD'))
    .filter(text => !(names.includes(text.words) || isForReaders(text)))
    .flatMap(text => {
      const fault = findFault(text)

      return fault ? [`${fault}: ${text.words}`] : []
    })
}
