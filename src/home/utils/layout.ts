import { minBy, range, sum } from 'es-toolkit'
import type { Cell } from './layout.types'

/**
 * How the sections of Home fill the page without holes. Home Assistant shows one, two or three page
 * columns, and a section of one column holds 12 grid columns.
 */
export const pageColumns = 3

const tabletColumns = 2

/**
 * One hole counts for more than all the room that wider rooms leave unused.
 */
const holeCost = 1000

export const half = 6

export const wide = 12

/**
 * Every section of controls is as high as two tiles.
 */
const tileRows = 2

const tilesPerColumn = 4

/**
 * The lamp dial with its heading is as high as three such sections with the gaps between them.
 */
export const dialRows = 3

/**
 * The page columns a section needs for its controls, two at most.
 */
export const countColumns = (count: number): number => (count > tilesPerColumn ? 2 : 1)

export const maxTiles = 2 * tilesPerColumn

/**
 * Few tiles in a room over the whole page, set so that they fill two rows there and whole rows on a
 * tablet. Three cannot do both.
 */
const pageWideTiles: Record<number, (number | 'full')[]> = {
  1: ['full'],
  2: ['full', 'full'],
  4: [2 * wide, wide, wide, 2 * wide],
  5: [wide, wide, wide, wide, 2 * wide],
}

/**
 * Every width in which the tiles of a room fill their two rows.
 */
export const findRoomWidths = (count: number): number[] => {
  const canFillPage = count in pageWideTiles || count > tilesPerColumn
  const widest = canFillPage ? pageColumns : pageColumns - 1

  return range(countColumns(count), widest + 1)
}

/**
 * The width of every tile, so that together they fill two rows without a gap. The first ones grow. As
 * many as grow leave an even number of narrow ones, which a phone sets in pairs.
 */
export const findTileWidths = (count: number, columns: number): (number | 'full')[] => {
  const pageWide = columns === pageColumns ? pageWideTiles[count] : undefined

  if (pageWide) {
    return pageWide
  }

  const places = tileRows * 2 * columns
  const wides = places - count

  if (wides <= count) {
    return range(count).map(index => (index < wides ? wide : half))
  }

  // Too few for wide ones alone: one that fills a row counts for four.
  const fulls = Math.min(count, places / 2 - count)

  return range(count).map(index => (index < fulls ? 'full' : wide))
}

/**
 * A narrow tile cuts off a name that is longer than this.
 */
const narrowName = 10

/**
 * Gives the narrow places to the neighbours with the shortest names, so that fewer are cut off. The
 * narrow ones stay in pairs, so the tiles still fill their rows, and no tile changes its place.
 */
export const fitNames = (widths: (number | 'full')[], lengths: number[]): (number | 'full')[] => {
  if (widths.every((width, index) => width !== half || (lengths[index] ?? 0) <= narrowName)) {
    return widths
  }

  let pairs = widths.filter(width => width === half).length / 2
  const fitted = widths.map(width => (width === half ? wide : width))

  // Every pair of neighbours, the shortest first. Of two alike the later one, as before.
  const places = range(widths.length - 1).toSorted(
    (a, b) =>
      Math.max(lengths[a] ?? 0, lengths[a + 1] ?? 0) -
        Math.max(lengths[b] ?? 0, lengths[b + 1] ?? 0) || b - a
  )

  for (const place of places) {
    if (pairs > 0 && fitted[place] === wide && fitted[place + 1] === wide) {
      fitted[place] = half
      fitted[place + 1] = half
      pairs -= 1
    }
  }

  return pairs === 0 ? fitted : widths
}

/**
 * Places the sections as the browser does and counts the cells that stay empty.
 */
export const countHoles = (cells: Cell[], columns: number): number => {
  const taken: boolean[] = []

  for (const cell of cells) {
    const width = Math.min(cell.columns, columns)

    const offsets = range(width * cell.rows).map(
      index => Math.floor(index / width) * columns + (index % width)
    )

    const isFree = (start: number): boolean =>
      (start % columns) + width <= columns && offsets.every(offset => !taken[start + offset])

    let place = 0

    while (!isFree(place)) {
      place += 1
    }

    for (const offset of offsets) {
      taken[place + offset] = true
    }
  }

  return Math.ceil(taken.length / columns) * columns - taken.filter(Boolean).length
}

/**
 * The width of every room, so that no cell stays empty on a desktop and few do on a tablet. Changes
 * one room at a time, or two where one is not enough, until nothing gets better.
 */
export const widenRooms = (before: Cell[], counts: number[]): number[] => {
  const rate = (widths: number[]): number => {
    const cells = [...before, ...widths.map(width => ({ columns: width, rows: 1 }))]
    const holes = countHoles(cells, tabletColumns) + 2 * countHoles(cells, pageColumns)

    return holes * holeCost + tilesPerColumn * sum(widths)
  }

  const findChanges = (widths: number[]): number[][] =>
    counts.flatMap((count, index) => findRoomWidths(count).map(width => widths.with(index, width)))

  const improve = (current: number[]): number[] => {
    const pickBest = (options: number[][]): number[] =>
      minBy([current, ...options], rate) ?? current

    const changedWidths = findChanges(current)
    const bestSingle = pickBest(changedWidths)

    const bestWidths =
      bestSingle === current ? pickBest(changedWidths.flatMap(findChanges)) : bestSingle

    return bestWidths === current ? current : improve(bestWidths)
  }

  return improve(counts.map(countColumns))
}
