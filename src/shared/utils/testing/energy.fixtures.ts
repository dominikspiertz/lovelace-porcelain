import { spyOn } from 'bun:test'
import { hoursToMilliseconds } from 'date-fns'
import { range } from 'es-toolkit'
import type { EnergyInfo, EnergyPreferences } from '../energy-preferences.types'
import type { Hass } from '../hass.types'
import type { Statistics } from '../statistics.types'

const hourMs = hoursToMilliseconds(1)

/**
 * Hourly rows with the same amount in every hour, from the first start up to the end.
 */
export const createTestRows = (from: string, to: string, change: number): Statistics[string] =>
  range(Date.parse(from), Date.parse(to), hourMs).map(start => ({
    change,
    end: start + hourMs,
    start,
  }))

/**
 * Answers the questions about energy: the settings, the cost sensors and the statistics within the
 * asked time.
 */
export const answerEnergy = (
  hass: Hass,
  preferences: EnergyPreferences,
  info: EnergyInfo = {},
  statistics: Statistics = {}
) =>
  spyOn(hass, 'callWS').mockImplementation(async message => {
    const { end_time: end, start_time: start, type } = message as Record<string, string>
    const answers: Record<string, unknown> = {
      'energy/get_prefs': preferences,
      'energy/info': info,
      'recorder/statistics_during_period': Object.fromEntries(
        Object.entries(statistics).map(([id, rows]) => [
          id,
          rows?.filter(
            row =>
              row.start >= Date.parse(start ?? '') && (!end || row.start < Date.parse(end ?? ''))
          ),
        ])
      ),
    }

    return await Promise.resolve(answers[type ?? ''] as never)
  })
