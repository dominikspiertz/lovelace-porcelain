import {
  addDays,
  differenceInCalendarDays,
  getDate,
  getDaysInMonth,
  getHours,
  getMonth,
  hoursToMilliseconds,
  startOfDay,
} from 'date-fns'
import { range, sum } from 'es-toolkit'
import { toZonedDate } from '../../shared/utils/dates'
import type { Zone } from '../../shared/utils/hass.types'
import { shiftByPeriods } from '../../shared/utils/period'
import { PeriodUnit } from '../../shared/utils/period.types'
import type { StatisticRow } from '../../shared/utils/statistics.types'
import { findCost } from './cost'
import type { CostGap } from './cost.types'
import type { ChartSlot, MeterUse, PeriodData, Report, Use } from './report.types'
import type { EnergyMeter, EnergySetup } from './setup.types'

const hourMs = hoursToMilliseconds(1)
const dayMs = hoursToMilliseconds(24)

/**
 * No reading is not the same as no use.
 */
const sumKnown = (values: (number | undefined)[]): number | undefined => {
  const known = values.filter(value => value !== undefined)

  return known.length > 0 ? sum(known) : undefined
}

/**
 * A sum of which a part is missing would look like the whole.
 */
export const sumAll = (values: (number | undefined)[]): number | undefined =>
  values.length > 0 && values.every(value => value !== undefined) ? sum(values) : undefined

const readRows = (rows: StatisticRow[] | undefined, from: number, to: number): StatisticRow[] =>
  (rows ?? []).filter(
    ({ change, start }) => typeof change === 'number' && start >= from && start < to
  )

const sumRows = (rows: StatisticRow[]): number | undefined =>
  sumKnown(rows.map(({ change }) => change ?? undefined))

const findUntil = (
  rows: StatisticRow[] | undefined,
  from: number,
  to: number
): number | undefined => readRows(rows, from, to).at(-1)?.end

const toMeterUse = (meter: EnergyMeter, data: PeriodData, until: number): MeterUse => {
  const { choice, interval, previous, statistics } = data
  const start = Number(interval.start)
  const previousStart = Number(previous.start)
  const isRunning = choice.offset === 0

  // A running period is compared with the same hours of the one before.
  const cut = isRunning
    ? Math.min(Number(shiftByPeriods(new Date(until), choice.unit, -1)), start)
    : start

  const rows = readRows(statistics[meter.id], start, Number(interval.end))
  const before = readRows(statistics[meter.id], previousStart, cut)
  const costRows = meter.cost ? readRows(statistics[meter.cost], start, Number(interval.end)) : []

  const tolerance = choice.unit === PeriodUnit.Day ? 2 * hourMs : dayMs
  const isComplete = (before[0]?.start ?? Number.POSITIVE_INFINITY) < previousStart + tolerance
  const { cost, gap } = meter.cost ? findCost(rows, costRows, meter.price) : {}
  const last = rows.at(-1)?.end

  return {
    before: isComplete ? sumRows(before) : undefined,
    cost,
    costGap: gap,
    meter,
    now: sumRows(rows),
    // An hour takes a while to arrive, so only two hours behind count.
    stale: isRunning && last !== undefined && until - last > 2 * hourMs ? last : undefined,
  }
}

/**
 * Why there is no total, when every meter has a cost and only its record is short.
 */
const findTotalGap = (uses: MeterUse[]): CostGap | undefined => {
  const gaps = uses.flatMap(({ costGap }) => costGap ?? [])

  if (gaps.length === 0 || uses.some(({ meter }) => !meter.cost)) {
    return
  }

  const starts = gaps.flatMap(({ since }) => since ?? [])

  // The latest start is from when on all of them are recorded.
  return { since: starts.length === gaps.length ? Math.max(...starts) : undefined }
}

/**
 * A device inside another counts once: the outer one keeps what remains.
 */
const subtractChildren = (uses: MeterUse[]): MeterUse[] =>
  uses.map(use => {
    const children = uses.filter(({ meter }) => meter.parent === use.meter.id)

    if (children.length === 0) {
      return use
    }

    const before = sumAll(children.map(child => child.before))
    const now = sum(children.map(child => child.now ?? 0))

    return {
      ...use,
      before:
        use.before === undefined || before === undefined
          ? undefined
          : Math.max(0, use.before - before),
      now: use.now === undefined ? undefined : Math.max(0, use.now - now),
    }
  })

/**
 * Cost of a use that no meter records: the average price of the grid in the same period.
 */
const price = (use: Use, average?: number): number | undefined =>
  use.now === undefined || average === undefined ? undefined : use.now * average

/**
 * Whose use is listed: the devices, otherwise the grid meters.
 */
export const findUsers = ({ devices, grid }: EnergySetup): EnergyMeter[] =>
  devices.length > 0 ? devices : grid

/**
 * Whether the devices leave a part of the grid that nobody measures. With solar or a battery they can
 * use more than was bought.
 */
export const hasRest = ({ devices, grid, hasOwnSupply }: EnergySetup): boolean =>
  grid.length > 0 && devices.length > 0 && !hasOwnSupply

export const toReport = (data: PeriodData): Report => {
  const { interval, setup, statistics } = data
  const ids = [...setup.grid, ...setup.devices].map(({ id }) => id)
  const ends = ids.flatMap(
    id => findUntil(statistics[id], Number(interval.start), Number(interval.end)) ?? []
  )
  const until = ends.length > 0 ? Math.max(...ends) : undefined
  const cutAt = until ?? Number(interval.start)

  const grid = setup.grid.map(meter => toMeterUse(meter, data, cutAt))
  const devices = subtractChildren(setup.devices.map(meter => toMeterUse(meter, data, cutAt)))
  // Without a grid meter the devices are all there is.
  const counted = grid.length > 0 ? grid : devices

  const cost = sumAll(counted.map(use => use.cost))
  const total: Use = {
    before: sumAll(counted.map(use => use.before)),
    cost,
    now: sumKnown(counted.map(use => use.now)),
  }
  const average = cost !== undefined && total.now ? cost / total.now : undefined

  const users =
    devices.length > 0 ? devices.map(use => ({ ...use, cost: price(use, average) })) : grid

  const restOf = (all: number | undefined, parts: number | undefined): number | undefined =>
    all === undefined || parts === undefined ? undefined : Math.max(0, all - parts)

  const restNow = restOf(total.now, sumKnown(devices.map(use => use.now)))
  const rest: Use | undefined =
    hasRest(setup) && restNow !== undefined
      ? { before: restOf(total.before, sumAll(devices.map(use => use.before))), now: restNow }
      : undefined

  return {
    ...data,
    average,
    costGap: findTotalGap(counted),
    grid,
    rest: rest && { ...rest, cost: price(rest, average) },
    total,
    until,
    users,
  }
}

const findSlot = (hass: Zone, unit: PeriodUnit, first: Date, time: number): number => {
  const date = toZonedDate(hass, time)

  const slots: Record<PeriodUnit, () => number> = {
    [PeriodUnit.Day]: () => getHours(date),
    [PeriodUnit.Month]: () => getDate(date) - 1,
    [PeriodUnit.Week]: () => differenceInCalendarDays(date, first),
    [PeriodUnit.Year]: () => getMonth(date),
  }

  return slots[unit]()
}

export const countSlots = (unit: PeriodUnit, start: Date): number =>
  ({
    [PeriodUnit.Day]: 24,
    [PeriodUnit.Month]: getDaysInMonth(start),
    [PeriodUnit.Week]: 7,
    [PeriodUnit.Year]: 12,
  })[unit]

/**
 * The bars of the chart: the grid meters together, the chosen period and the one before.
 */
export const toChartSlots = (hass: Zone, report: Report): ChartSlot[] => {
  const { choice, interval, previous, setup, statistics } = report
  const meters = setup.grid.length > 0 ? setup.grid : setup.devices

  const sumSlots = ({ end, start }: PeriodData['interval']) => {
    const slots = new Map<number, number>()

    for (const { id } of meters) {
      for (const row of readRows(statistics[id], Number(start), Number(end))) {
        const slot = findSlot(hass, choice.unit, start, row.start)
        slots.set(slot, (slots.get(slot) ?? 0) + (row.change ?? 0))
      }
    }

    return slots
  }

  const now = sumSlots(interval)
  const before = sumSlots(previous)

  return range(countSlots(choice.unit, interval.start)).map(slot => ({
    before: before.get(slot),
    now: now.get(slot),
  }))
}

/**
 * The time of a slot, to name it.
 */
export const findSlotTime = (unit: PeriodUnit, start: Date, slot: number): Date => {
  if (unit === PeriodUnit.Day) {
    return new Date(Number(startOfDay(start)) + slot * hourMs)
  }

  return unit === PeriodUnit.Year
    ? shiftByPeriods(start, PeriodUnit.Month, slot)
    : addDays(start, slot)
}
