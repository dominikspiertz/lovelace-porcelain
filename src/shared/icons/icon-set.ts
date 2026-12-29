import { range, round } from 'es-toolkit'
import { iconShapes, isIconName } from './icons'
import type { IconName } from './icons.types'

/**
 * Home Assistant draws the 24 units in 24 pixels, where a thinner line would look pale.
 */
const radius = 0.9

const dotsPerUnit = 4

const middleOfIcon = 12

const linePattern = /M[^M]+/gu

const circle = `m-${radius} 0a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0-${2 * radius} 0`

const findDots = (line: string): DOMPoint[] => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', line)
  const length = path.getTotalLength()
  const count = Math.ceil(length * dotsPerUnit)

  return range(count + 1).map(index => path.getPointAtLength((length * index) / count))
}

/**
 * Home Assistant fills an icon and cannot draw lines, so each line is handed over as a row of dots
 * that melt together. In a tile the icon stands in a circle, where its body belongs in the middle.
 */
const outlineIcon = (name: IconName): Awaited<ReturnType<CustomIconSet['getIcon']>> => {
  const { body, parts } = iconShapes[name]
  const bodyDots = findDots(body)
  // One line at a time, otherwise the dots of a path with several would not begin at each start.
  const partDots = [...parts.matchAll(linePattern)].map(([line]) => line).flatMap(findDots)
  const across = bodyDots.map(({ x }) => x)
  const middle = (Math.min(...across) + Math.max(...across)) / 2

  return {
    path: [...bodyDots, ...partDots]
      .map(({ x, y }) => `M${round(x, 2)} ${round(y, 2)}${circle}`)
      .join(''),
    viewBox: `${round(middle - middleOfIcon, 2)} 0 24 24`,
  }
}

/**
 * Makes `porcelain:kettle` an icon for every card of Home Assistant.
 */
export const iconSet: CustomIconSet = {
  getIcon: async name => (isIconName(name) ? outlineIcon(name) : { path: '' }),
  getIconList: async () => Object.keys(iconShapes).map(name => ({ name })),
}
