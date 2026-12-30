import { addDays, startOfDay, subYears } from 'date-fns'
import { toZonedDate } from '../../shared/utils/dates'
import type { Hass } from '../../shared/utils/hass.types'
import { findInterval } from '../../shared/utils/period'
import type { PeriodChoice } from '../../shared/utils/period.types'
import { PeriodUnit } from '../../shared/utils/period.types'
import { fetchEnergy } from '../../shared/utils/statistics'
import type { Statistics, StatisticsQuery } from '../../shared/utils/statistics.types'
import { toReport } from './report'
import type { Report } from './report.types'
import { fetchSetup } from './setup'

/**
 * Three cards ask for the same figures at the same moment.
 */
const sharedForMs = 30_000

const loads = new WeakMap<Hass['connection'], Map<string, { at: number; data: Promise<Report> }>>()

/**
 * A year of hours is too much to ask for, so it comes in days. The running day and the same day a
 * year ago come in hours, to compare the same time of both.
 */
const fetchYear = async (hass: Hass, query: StatisticsQuery): Promise<Statistics> => {
  const today = startOfDay(toZonedDate(hass, Date.now()))
  const days = [subYears(today, 1), today]

  const [daily, ...hourly] = await Promise.all([
    fetchEnergy(hass, { ...query, period: 'day' }),
    ...days.map(day => fetchEnergy(hass, { ...query, end: addDays(day, 1), start: day })),
  ])

  const isCutDay = (time: number): boolean =>
    days.some(day => time >= Number(day) && time < Number(addDays(day, 1)))

  return Object.fromEntries(
    query.ids.map(id => [
      id,
      [
        ...(daily[id] ?? []).filter(({ start }) => !isCutDay(start)),
        ...hourly.flatMap(statistics => statistics[id] ?? []),
      ].toSorted((a, b) => a.start - b.start),
    ])
  )
}

/**
 * What has arrived before, so that going back shows it at once while it is asked for again.
 */
const reports = new WeakMap<Hass['connection'], Map<string, Report>>()

const toKey = ({ offset, unit }: PeriodChoice): string => `${unit}:${offset}`

/**
 * The figures of the chosen period, from the running question or from an earlier one. Never those of
 * another period: after midnight, yesterday is not today.
 */
export const findReport = (
  hass: Hass,
  choice: PeriodChoice,
  latest?: Report
): Report | undefined => {
  const start = Number(findInterval(hass, choice).start)
  const found = [latest, reports.get(hass.connection)?.get(toKey(choice))]

  return found.find(
    report =>
      report && toKey(report.choice) === toKey(choice) && Number(report.interval.start) === start
  )
}

const load = async (hass: Hass, choice: PeriodChoice): Promise<Report> => {
  const setup = await fetchSetup(hass)
  const interval = findInterval(hass, choice)
  const previous = findInterval(hass, { ...choice, offset: choice.offset - 1 })
  const ids = [...setup.grid, ...setup.devices].flatMap(({ cost, id }) =>
    cost ? [id, cost] : [id]
  )
  const query = { end: interval.end, ids, start: previous.start }

  const statistics =
    choice.unit === PeriodUnit.Year && choice.offset === 0
      ? await fetchYear(hass, query)
      : await fetchEnergy(hass, {
          ...query,
          period: choice.unit === PeriodUnit.Year ? 'day' : 'hour',
        })

  return toReport({ choice, interval, previous, setup, statistics })
}

export const loadReport = async (hass: Hass, choice: PeriodChoice): Promise<Report> => {
  const key = toKey(choice)
  const kept = reports.get(hass.connection) ?? new Map<string, Report>()
  reports.set(hass.connection, kept)
  const shared = loads.get(hass.connection) ?? new Map()
  loads.set(hass.connection, shared)
  const found = shared.get(key)

  if (found && Date.now() - found.at < sharedForMs) {
    return await found.data
  }

  const data = load(hass, choice)
  shared.set(key, { at: Date.now(), data })
  // A failure is asked for again.
  data
    .then(report => kept.set(key, report))
    .catch(() => {
      shared.delete(key)
      kept.delete(key)
    })

  return await data
}
