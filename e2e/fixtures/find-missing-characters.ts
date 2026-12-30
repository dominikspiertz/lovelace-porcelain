import type { Page } from '@playwright/test'

const wide = /[\p{Script=Han}\u3000-\u303F\uFF00-\uFFEF]/u

/**
 * The characters of a text that the page cannot draw. One of a Latin language has to come from the
 * font of Porcelain: it then looks different from the same one without that font. A Chinese one comes from
 * the system, but must not be the box that stands for an unknown character.
 */
export const findMissingCharacters = async (page: Page, text: string): Promise<string[]> => {
  const characters = [...new Set(text.replaceAll(/\s/gu, ''))]

  const pictures = await page.evaluate(async list => {
    const size = 48
    const own = '"Porcelain Geist", serif'
    await document.fonts.load(`${size}px ${own}`, list.join(''))
    const canvas = document.createElement('canvas')
    canvas.width = 2 * size
    canvas.height = 2 * size
    const context = canvas.getContext('2d', { willReadFrequently: true })

    const draw = (character: string, family: string): string => {
      context?.clearRect(0, 0, canvas.width, canvas.height)

      if (context) {
        context.font = `${size}px ${family}`
      }

      context?.fillText(character, size / 2, 1.5 * size)

      return canvas.toDataURL()
    }

    // No font has a character here.
    const unknown = draw('\u{5FFFD}', own)

    return list.map(character => {
      const picture = draw(character, own)

      return {
        character,
        isOfPorcelain: picture !== draw(character, 'serif'),
        isUnknown: picture === unknown,
      }
    })
  }, characters)

  return pictures
    .filter(({ character, isOfPorcelain, isUnknown }) =>
      wide.test(character) ? isUnknown : !isOfPorcelain
    )
    .map(({ character }) => character)
}
