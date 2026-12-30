import { describe, expect, it } from 'bun:test'
import { range, sumBy } from 'es-toolkit'
import {
  arrangeTiles,
  countColumns,
  countDialColumns,
  countHoles,
  findArrangedWidths,
  findRoomWidths,
  findRowWidths,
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

  // Every mix of tall and small tiles that a room can show.
  const mixes = range(1, 5).flatMap(talls =>
    range(0, maxTiles - 2 * talls + 1).map(smalls => ({ smalls, talls }))
  )

  const mixedRooms = mixes.flatMap(({ smalls, talls }) => {
    const tall = [...range(talls).map(() => true), ...range(smalls).map(() => false)]

    return findArrangedWidths(tall).map(columns => ({ columns, smalls, tall, talls }))
  })

  describe('arrangeTiles', () => {
    it.each(mixedRooms)(
      'fills two rows of $columns columns with $talls tall and $smalls small tiles',
      ({ columns, tall }) => {
        const result = arrangeTiles(tall, columns) ?? []
        const total = sumBy(result, ({ tall: isHigh, width }) => {
          const cells = width === 'full' ? columns * wide : width

          return isHigh || result.length === 1 ? 2 * cells : cells
        })

        expect(total).toBe(2 * columns * wide)
      }
    )

    it.each(mixedRooms)(
      'places each of $talls tall and $smalls small tiles once in $columns columns',
      ({ columns, tall }) => {
        const result = arrangeTiles(tall, columns)?.map(({ index }) => index)

        expect(result?.toSorted((a, b) => a - b)).toEqual(range(tall.length))
      }
    )

    it('makes a small tile tall where it could not fill the column beside a tall one', () => {
      const result = arrangeTiles([true, false], 1)

      expect(result).toEqual([
        { index: 0, tall: true, width: half },
        { index: 1, tall: true, width: half },
      ])
    })

    it('sets the tall tiles first', () => {
      const result = arrangeTiles([false, false, true], 1)

      expect(result).toEqual([
        { index: 2, tall: true, width: half },
        { index: 0, tall: false, width: half },
        { index: 1, tall: false, width: half },
      ])
    })

    it('has no room for more than fits', () => {
      const result = arrangeTiles([true, true, true], 1)

      expect(result).toBeUndefined()
    })
  })

  describe('findRowWidths', () => {
    it.each<{ columns: number; count: number; widths: (number | 'full')[] }>([
      { columns: 1, count: 1, widths: [wide] },
      { columns: 1, count: 2, widths: [half, half] },
      { columns: 2, count: 1, widths: ['full'] },
      { columns: 2, count: 3, widths: [wide, half, half] },
      { columns: 3, count: 6, widths: [half, half, half, half, half, half] },
    ])('fills one row of $columns columns with $count tiles', ({ columns, count, widths }) => {
      const result = findRowWidths(count, columns)

      expect(result).toEqual(widths)
    })
  })

  describe('countDialColumns', () => {
    it.each([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 2],
      [7, 3],
    ])('gives %i dials %i columns', (dials, columns) => {
      const result = countDialColumns(dials)

      expect(result).toBe(columns)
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
          range(rooms).map(() => findRoomWidths(controls))
        )

        const cells = [...before, ...result.map(columns => ({ columns, rows: 1 }))]
        const holes = countHoles(cells, pageColumns)

        expect(holes).toBe(0)
      }
    )

    it('leaves rooms narrow that already fit', () => {
      const result = widenRooms([favorites, dial], [6, 4, 2, 2, 1, 2].map(findRoomWidths))
      expect(result).toEqual([2, 1, 1, 1, 1, 1])
    })
  })
})
