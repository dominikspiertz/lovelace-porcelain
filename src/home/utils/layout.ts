import { minBy, range, sum } from 'es-toolkit'
import type { Cell, PlacedTile, Split } from './layout.types'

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
 * The widths in halves of a tile with which the small tiles fill both rows beside the tall ones: how
 * many tall ones are wide, and how many small ones have to be tall as well. Undefined where that
 * many tiles cannot fill the columns. The fewer wide small ones, the fewer holes on a phone.
 */
const findSplit = (tall: number, small: number, halves: number): Split | undefined => {
  const splits = range(small + 1).flatMap(promoted =>
    range(tall + promoted + 1).flatMap(wides => {
      const left = small - promoted
      const room = halves - tall - promoted - wides
      // Every row holds as many halves as are left, in tiles of one or two.
      const fits = left === 0 ? room === 0 : left >= 2 * Math.ceil(room / 2) && left <= 2 * room

      return room >= 0 && fits
        ? [{ promoted, room, wideSmall: left === 0 ? 0 : 2 * room - left, wides }]
        : []
    })
  )

  return minBy(splits, ({ promoted, wideSmall }) => wideSmall * (small + 1) + promoted)
}

/**
 * The small tiles in the order in which they fill the two rows beside the tall ones.
 */
const fillRows = (indexes: number[], halves: number, wideSmall: number): PlacedTile[] => {
  const lowerWides = Math.min(wideSmall, Math.floor(halves / 2))
  const rowWides = [wideSmall - lowerWides, lowerWides]
  let next = 0

  return rowWides.flatMap(wides =>
    range(halves - wides).map(place => {
      const index = indexes[next] ?? 0
      next += 1

      return { index, tall: false, width: place < halves - 2 * wides ? half : wide }
    })
  )
}

/**
 * Where the tiles of a room with tall ones go, so that they fill its two rows without a gap: the
 * tall ones first, then the small ones beside them. A small one becomes tall where the columns could
 * not be filled otherwise. Undefined where they do not fit into the columns.
 */
export const arrangeTiles = (tall: boolean[], columns: number): PlacedTile[] | undefined => {
  const halves = 2 * columns
  const talls = range(tall.length).filter(index => tall[index])
  const smalls = range(tall.length).filter(index => !tall[index])

  // A single one has the whole room.
  if (tall.length === 1) {
    return [{ index: 0, tall: true, width: 'full' }]
  }

  const split = findSplit(talls.length, smalls.length, halves)

  if (!split) {
    return
  }

  const { promoted, room, wideSmall, wides } = split
  const allTall = [...talls, ...smalls.slice(0, promoted)]

  return [
    ...allTall.map((index, place) => ({
      index,
      tall: true,
      width: place < wides ? wide : half,
    })),
    ...(room > 0 ? fillRows(smalls.slice(promoted), room, wideSmall) : []),
  ]
}

/**
 * Every width in which a room with tall tiles can be filled.
 */
export const findArrangedWidths = (tall: boolean[]): number[] =>
  range(1, pageColumns + 1).filter(columns => arrangeTiles(tall, columns))

/**
 * Small tiles in one row below the dials of a room.
 */
export const findRowWidths = (count: number, columns: number): (number | 'full')[] => {
  if (count === 1) {
    return [columns > 1 ? 'full' : wide]
  }

  const halves = 2 * columns

  return range(count).map(
    index => half * (Math.floor(halves / count) + (index < halves % count ? 1 : 0))
  )
}

/**
 * The page columns of a room with this many dials: beside each other, three at most. Four stand in
 * two rows of two, which leaves no dial alone.
 */
export const countDialColumns = (dials: number): number =>
  dials === 2 * tabletColumns ? tabletColumns : Math.min(dials, pageColumns)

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
 * The width of every room, so that no cell stays empty on a desktop and few do on a tablet. Each room
 * comes with the widths it can have, the narrowest first. Changes one room at a time, or two where
 * one is not enough, until nothing gets better.
 */
export const widenRooms = (before: Cell[], choices: number[][]): number[] => {
  const rate = (widths: number[]): number => {
    const cells = [...before, ...widths.map(width => ({ columns: width, rows: 1 }))]
    const holes = countHoles(cells, tabletColumns) + 2 * countHoles(cells, pageColumns)

    return holes * holeCost + tilesPerColumn * sum(widths)
  }

  const findChanges = (widths: number[]): number[][] =>
    choices.flatMap((options, index) => options.map(width => widths.with(index, width)))

  const improve = (current: number[]): number[] => {
    const pickBest = (options: number[][]): number[] =>
      minBy([current, ...options], rate) ?? current

    const changedWidths = findChanges(current)
    const bestSingle = pickBest(changedWidths)

    const bestWidths =
      bestSingle === current ? pickBest(changedWidths.flatMap(findChanges)) : bestSingle

    return bestWidths === current ? current : improve(bestWidths)
  }

  return improve(choices.map(([narrowest = 1]) => narrowest))
}
