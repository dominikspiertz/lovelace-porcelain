import type { HumidityLevel } from './humidity.types'
import { Level } from './level.types'
import type { HumidityLimits } from './schemas.types'

const defaultLimit = 60

/**
 * So far beyond the normal range it needs attention soon.
 */
const severeMargin = 10

/**
 * Below this many percent it is too dry, so no limit for humid can be lower.
 */
export const driestLimit = 40

/**
 * The borders between the levels, from humid to dry.
 */
export const findHumidityBorders = (limit: number): [number, number, number, number] => [
  limit + severeMargin,
  limit,
  driestLimit,
  driestLimit - severeMargin,
]

/**
 * Undefined in the normal range, which is not highlighted.
 */
export const findHumidityLevel = (
  percent: number,
  limit = defaultLimit
): HumidityLevel | undefined => {
  const [severelyHumid, humid, dry, severelyDry] = findHumidityBorders(limit)

  if (percent > severelyHumid) {
    return { label: 'tooHumid', level: Level.Danger }
  }

  if (percent < severelyDry) {
    return { label: 'tooDry', level: Level.Danger }
  }

  if (percent > humid) {
    return { label: 'humid', level: Level.Warning }
  }

  return percent < dry ? { label: 'dry', level: Level.Warning } : undefined
}

export const findHumidityLimit = (limits: HumidityLimits, areaId: string): number =>
  limits.find(({ area }) => area === areaId)?.limit ?? defaultLimit
