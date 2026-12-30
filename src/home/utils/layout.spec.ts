import { describe, expect, it } from 'bun:test'
import { range, sumBy } from 'es-toolkit'
import {
  countColumns,
  countHoles,
  findRoomWidths,
  findTileWidths,
  fitNames,
  half,
  maxTiles,
  pageColumns,
  wide,
  widenRooms,
} from './layout'
import type { Cell } from './layout.types'

describe('layout', () => {
  const favorites: Cell = { columns: 2, rows: 1 }

  const dial: Cell = { columns: 1, rows: 3 }

  const tileCounts = range(1, maxTiles + 1)

  const roomCounts = range(3, 15)

  describe('findTileWidths', () => {
    it.each(
      tileCounts.flatMap(count => findRoomWidths(count).map(columns => ({ columns, count })))
    )('fills two rows of $columns columns with $count tiles', ({ columns, count }) => {
      const result = findTileWidths(count, columns)
      const total = sumBy(result, width => (width === 'full' ? columns * wide : width))
      // A single one is two rows high.
      const area = total * (count === 1 ? 2 : 1)

      expect(area).toBe(2 * columns * wide)
    })

    it.each(tileCounts)('leaves the narrow ones of %i tiles in pairs for a phone', count => {
      const result = findTileWidths(count, countColumns(count))
      const unpaired = result.filter(width => width === half).length % 2

      expect(unpaired).toBe(0)
    })
  })

  describe('fitNames', () => {
    const widths = [wide, wide, wide, half, half]

    it('keeps the widths when the narrow names fit', () => {
      const result = fitNames(widths, [12, 12, 12, 7, 9])

      expect(result).toEqual(widths)
    })

    it('gives the narrow places to the neighbours with short names', () => {
      const result = fitNames(widths, [12, 7, 9, 12, 12])

      expect(result).toEqual([wide, half, half, wide, wide])
    })

    it('keeps the widths when there are too few neighbours', () => {
      const result = fitNames([half, half, half, half], [12, 2, 2, 12])

      expect(result).toEqual([half, half, half, half])
    })
  })

  describe('widenRooms', () => {
    it.each(
      roomCounts.flatMap(rooms => [
        { before: [], controls: 2, name: 'nothing', rooms },
        { before: [favorites], controls: 2, name: 'favorites', rooms },
        { before: [dial], controls: 2, name: 'the dial', rooms },
        { before: [favorites, dial], controls: 2, name: 'favorites and the dial', rooms },
        { before: [dial], controls: maxTiles, name: 'the dial', rooms },
      ])
    )(
      'leaves no hole with $rooms rooms of $controls controls after $name',
      ({ before, controls, rooms }) => {
        const result = widenRooms(
          before,
          range(rooms).map(() => controls)
        )

        const cells = [...before, ...result.map(columns => ({ columns, rows: 1 }))]
        const holes = countHoles(cells, pageColumns)

        expect(holes).toBe(0)
      }
    )

    it('leaves rooms narrow that already fit', () => {
      const result = widenRooms([favorites, dial], [6, 4, 2, 2, 1, 2])
      expect(result).toEqual([2, 1, 1, 1, 1, 1])
    })
  })
})
