import { afterEach, beforeEach, describe, expect, it, setSystemTime } from 'bun:test'
import { PeriodUnit } from '../../shared/utils/period.types'
import { answerEnergy, createTestRows } from '../../shared/utils/testing/energy.fixtures'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { loadReport } from './load'
import { findSlotTime, toChartSlots } from './report'

describe('report', () => {
  // A Thursday, 12:00 in Berlin.
  beforeEach(() => {
    setSystemTime(new Date('2026-12-31T11:00:00Z'))
  })

  afterEach(() => {
    setSystemTime()
  })

  const grid = { number_energy_price: 0.5, stat_energy_from: 'sensor.grid', type: 'grid' }
  const preferences = {
    device_consumption: [
      { stat_consumption: 'sensor.desk' },
      { included_in_stat: 'sensor.desk', stat_consumption: 'sensor.lamp' },
    ],
    energy_sources: [grid],
  }
  const info = { cost_sensors: { 'sensor.grid': 'sensor.cost' } }
  const from = '2024-12-31T00:00:00Z'
  const to = '2026-12-31T11:00:00Z'
  const statistics = {
    'sensor.cost': createTestRows(from, to, 2),
    'sensor.desk': createTestRows(from, to, 2),
    'sensor.grid': createTestRows(from, to, 4),
    'sensor.lamp': createTestRows(from, to, 0.5),
  }

  const week = { offset: 0, unit: PeriodUnit.Week }

  it('compares the running week with the same hours of the week before', async () => {
    const hass = createTestHass()
    answerEnergy(hass, preferences, info, statistics)

    const { total } = await loadReport(hass, week)

    // 3 days and 12 hours.
    expect(total).toEqual({ before: 336, cost: 168, now: 336 })
  })

  it('lets the money follow the energy that a correction takes back', async () => {
    const hass = createTestHass()
    const correct = (change: number, rows: ReturnType<typeof createTestRows> = []) =>
      rows.map(row => (row.start === Date.parse('2026-12-28T10:00:00Z') ? { ...row, change } : row))
    answerEnergy(hass, preferences, info, {
      ...statistics,
      'sensor.cost': correct(-20, statistics['sensor.cost']),
      'sensor.grid': correct(-40, statistics['sensor.grid']),
    })

    const { total } = await loadReport(hass, week)

    expect([total.now, total.cost]).toEqual([292, 146])
  })

  it('counts a device inside another once and prices it with the average', async () => {
    const hass = createTestHass()
    answerEnergy(hass, preferences, info, statistics)

    const { users } = await loadReport(hass, week)

    expect(users.map(({ cost, now }) => [now, cost])).toEqual([
      [126, 63],
      [42, 21],
    ])
  })

  it('keeps what the devices leave as not measured', async () => {
    const hass = createTestHass()
    answerEnergy(hass, preferences, info, statistics)

    const { rest } = await loadReport(hass, week)

    expect(rest).toEqual({ before: 168, cost: 84, now: 168 })
  })

  it('leaves out what is not measured where solar adds to the grid', async () => {
    const hass = createTestHass()
    const energySources = [grid, { stat_energy_from: 'sensor.sun', type: 'solar' }]
    answerEnergy(hass, { ...preferences, energy_sources: energySources }, info, statistics)

    const { rest } = await loadReport(hass, week)

    expect(rest).toBeUndefined()
  })

  it('has no money and no comparison where the readings began later', async () => {
    const hass = createTestHass()
    answerEnergy(hass, { energy_sources: [grid] }, info, {
      'sensor.cost': createTestRows('2026-12-30T00:00:00Z', to, 2),
      'sensor.grid': createTestRows('2026-12-27T23:00:00Z', to, 4),
    })

    const { total } = await loadReport(hass, week)

    expect(total).toEqual({ before: undefined, cost: undefined, now: 336 })
  })

  // The real shape: a reset left a negative cost without energy, recording began in mid October.
  const reset = {
    change: -1.77,
    end: Date.parse('2026-09-10T11:00:00Z'),
    start: Date.parse('2026-09-10T10:00:00Z'),
  }
  const meterRows = createTestRows('2026-08-31T22:00:00Z', to, 0.25)
  const lateCost = [reset, ...(createTestRows('2026-10-13T22:00:00Z', to, 0.081_325) ?? [])]
  const late = { 'sensor.cost': lateCost, 'sensor.grid': meterRows }
  const fixed = { energy_sources: [{ ...grid, number_energy_price: 0.3253 }] }

  it.each([PeriodUnit.Year, PeriodUnit.Month])(
    'has no money for a %s that the cost covers only in part',
    async unit => {
      const hass = createTestHass()
      const offset = unit === PeriodUnit.Month ? -2 : 0
      answerEnergy(hass, fixed, info, late)

      const { average, total } = await loadReport(hass, { offset, unit })

      expect([total.cost, average]).toEqual([undefined, undefined])
    }
  )

  it('says since when the cost is recorded', async () => {
    const hass = createTestHass()
    answerEnergy(hass, fixed, info, late)

    const { costGap } = await loadReport(hass, { offset: 0, unit: PeriodUnit.Year })

    // The day in Berlin that begins at this time.
    expect(costGap).toEqual({ since: Date.parse('2026-10-13T22:00:00Z') })
  })

  it('counts no negative cost in a month without energy', async () => {
    const hass = createTestHass()
    answerEnergy(hass, fixed, info, {
      'sensor.cost': [reset],
      'sensor.grid': createTestRows('2026-08-31T22:00:00Z', to, 0),
    })

    const { total } = await loadReport(hass, { offset: -3, unit: PeriodUnit.Month })

    expect(total.cost).toBe(0)
  })

  it('says until when a meter that fell behind reaches', async () => {
    const hass = createTestHass()
    answerEnergy(hass, preferences, info, {
      ...statistics,
      'sensor.lamp': createTestRows(from, '2026-12-30T00:00:00Z', 0.5),
    })

    const { users } = await loadReport(hass, week)

    expect(users[1]?.stale).toBe(Date.parse('2026-12-30T00:00:00Z'))
  })

  it('compares a running year by days and the hours of today', async () => {
    const hass = createTestHass()
    answerEnergy(hass, { energy_sources: [grid] }, info, statistics)

    const { total } = await loadReport(hass, { offset: 0, unit: PeriodUnit.Year })

    expect(total.before).toBe(total.now)
  })

  it('compares an earlier period as a whole', async () => {
    const hass = createTestHass()
    answerEnergy(hass, preferences, info, statistics)

    const { total } = await loadReport(hass, { offset: -1, unit: PeriodUnit.Week })

    expect(total).toMatchObject({ before: 672, now: 672 })
  })

  it('asks once for cards that want the same figures', async () => {
    const hass = createTestHass()
    const callWs = answerEnergy(hass, preferences, info, statistics)

    await Promise.all([loadReport(hass, week), loadReport(hass, week)])

    expect(callWs).toHaveBeenCalledTimes(3)
  })

  it.each([
    [PeriodUnit.Day, 24, 4 * 12],
    [PeriodUnit.Week, 7, 96],
    [PeriodUnit.Month, 31, 96],
    [PeriodUnit.Year, 12, 2976],
  ])('draws a %s in %i slots', async (unit, count, first) => {
    const hass = createTestHass()
    answerEnergy(hass, { energy_sources: [grid] }, info, statistics)
    const report = await loadReport(hass, { offset: 0, unit })

    const slots = toChartSlots(hass, report)
    const sum = slots.reduce((all, { now = 0 }) => all + now, 0)

    expect([slots.length, unit === PeriodUnit.Day ? sum : slots[0]?.now]).toEqual([count, first])
  })

  it.each([
    [PeriodUnit.Day, '2026-01-01T02:00:00.000Z'],
    [PeriodUnit.Week, '2026-01-03T00:00:00.000Z'],
    [PeriodUnit.Year, '2026-03-01T00:00:00.000Z'],
  ])('finds the time of the third slot of a %s', (unit, expected) => {
    const result = findSlotTime(unit, new Date('2026-01-01T00:00:00Z'), 2)

    expect(new Date(Number(result)).toISOString()).toBe(expected)
  })
})
