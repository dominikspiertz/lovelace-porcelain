import { sumBy } from 'es-toolkit'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { Cost } from './cost.types'
import type { Price } from './setup.types'

/**
 * The share of the use that may lack a cost, such as an hour lost in a restart.
 */
const toleratedShare = 0.01

/**
 * The recorded cost of the use. A meter correction is use below zero and takes its money back. A
 * cost statistic can also hold rows without energy, even negative ones after a reset of its sum, and
 * can begin long after the readings.
 */
export const findCost = (uses: StatisticRow[], costs: StatisticRow[], price: Price): Cost => {
  if (uses.length === 0) {
    return {}
  }

  const moved = uses.filter(({ change }) => (change ?? 0) !== 0)
  const energy = new Map(moved.map(({ change, start }) => [start, change ?? 0]))
  const isFixed = price.kind === 'fixed'
  // With a price below 0, or one that changes, money may run against the energy.
  const isAnySign = !isFixed || price.value < 0
  const counted = costs.filter(({ change, start }) => {
    const use = energy.get(start)

    return use !== undefined && (isAnySign || (change ?? 0) * Math.sign(use) >= 0)
  })

  // Rows of nothing before the first amount are no record, unless the price can be nothing.
  const canBeZero = price.kind === 'sensor' || (isFixed && price.value === 0)
  const first = counted.find(({ change }) => canBeZero || change !== 0)?.start
  const recorded = new Set(
    counted.flatMap(({ start }) => (first !== undefined && start >= first ? [start] : []))
  )

  const missing = moved.filter(({ start }) => !recorded.has(start))
  // Missing money is as wrong for use taken back as for use.
  const sumMoved = (rows: StatisticRow[]): number =>
    sumBy(rows, ({ change }) => Math.abs(change ?? 0))
  const tolerated = sumMoved(moved) * toleratedShare
  const isTooMuch = (rows: StatisticRow[]): boolean => sumMoved(rows) > tolerated

  if (!isTooMuch(missing)) {
    return { cost: sumBy(counted, ({ change }) => change ?? 0) }
  }

  const isOnlyStart =
    first !== undefined && !isTooMuch(missing.filter(({ start }) => start > first))

  return { gap: { since: isOnlyStart ? first : undefined } }
}
