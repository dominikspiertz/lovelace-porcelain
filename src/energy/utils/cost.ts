import { sumBy } from 'es-toolkit'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import type { Cost } from './cost.types'
import type { Price } from './setup.types'

/**
 * The share of the use that may lack a cost, such as an hour lost in a restart.
 */
const toleratedShare = 0.01

/**
 * The recorded cost of the use. A cost statistic can hold rows without energy, even negative ones
 * after a reset of its sum, and can begin long after the readings.
 */
export const findCost = (uses: StatisticRow[], costs: StatisticRow[], price: Price): Cost => {
  if (uses.length === 0) {
    return {}
  }

  const charged = uses.filter(({ change }) => (change ?? 0) > 0)
  const chargedStarts = new Set(charged.map(({ start }) => start))
  const isFixed = price.kind === 'fixed'
  // A fixed price of 0 or more never takes money back.
  const canBeNegative = !isFixed || price.value < 0
  const counted = costs.filter(
    ({ change, start }) => chargedStarts.has(start) && (canBeNegative || (change ?? 0) >= 0)
  )

  // Rows of nothing before the first amount are no record, unless the price can be nothing.
  const canBeZero = price.kind === 'sensor' || (isFixed && price.value === 0)
  const first = counted.find(({ change }) => canBeZero || change !== 0)?.start
  const recorded = new Set(
    counted.flatMap(({ start }) => (first !== undefined && start >= first ? [start] : []))
  )

  const missing = charged.filter(({ start }) => !recorded.has(start))
  const tolerated = sumBy(charged, ({ change }) => change ?? 0) * toleratedShare
  const isTooMuch = (rows: StatisticRow[]): boolean =>
    sumBy(rows, ({ change }) => change ?? 0) > tolerated

  if (!isTooMuch(missing)) {
    return { cost: sumBy(counted, ({ change }) => change ?? 0) }
  }

  const isOnlyStart =
    first !== undefined && !isTooMuch(missing.filter(({ start }) => start > first))

  return { gap: { since: isOnlyStart ? first : undefined } }
}
