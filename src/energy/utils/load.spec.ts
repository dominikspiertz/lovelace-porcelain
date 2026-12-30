import { afterEach, beforeEach, describe, expect, it, setSystemTime } from 'bun:test'
import { PeriodUnit } from '../../shared/utils/period.types'
import { answerEnergy } from '../../shared/utils/testing/energy.fixtures'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { findReport, loadReport } from './load'

describe('findReport', () => {
  beforeEach(() => {
    setSystemTime(new Date('2026-12-31T11:00:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  const today = { offset: 0, unit: PeriodUnit.Day }

  const load = async () => {
    const hass = createTestHass()
    answerEnergy(hass, { energy_sources: [] })
    await loadReport(hass, today)

    return hass
  }

  it('gives what has arrived for a period before', async () => {
    const hass = await load()

    const result = findReport(hass, today)

    expect(result?.choice).toEqual(today)
  })

  it('never gives the figures of another period', async () => {
    const hass = await load()

    const result = findReport(hass, { offset: -1, unit: PeriodUnit.Day })

    expect(result).toBeUndefined()
  })

  it('forgets today once it is yesterday', async () => {
    const hass = await load()
    setSystemTime(new Date('2027-01-01T11:00:00Z'))

    const result = findReport(hass, today)

    expect(result).toBeUndefined()
  })
})
