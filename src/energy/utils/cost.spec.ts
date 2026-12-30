import { describe, expect, it } from 'bun:test'
import { findCost } from './cost'
import type { Price } from './setup.types'

describe('findCost', () => {
  const price: Price = { kind: 'fixed', value: 0.3253 }
  const row = (month: number, change: number) => {
    const start = Date.UTC(2026, month, 1)

    return { change, end: Date.UTC(2026, month + 1, 1), start }
  }
  const uses = [row(8, 0), row(9, 254.9), row(10, 171), row(11, 173.9)]

  it('has no total where the record began later than the use', () => {
    const costs = [row(8, -1.77), row(10, 55.62), row(11, 56.57)]

    const result = findCost(uses, costs, price)

    expect(result).toEqual({ gap: { since: row(10, 0).start } })
  })

  it('leaves out a negative amount without energy', () => {
    const costs = [row(8, -1.77), row(9, 82.92), row(10, 55.62), row(11, 56.57)]

    const result = findCost(uses, costs, price)

    expect(result.cost).toBeCloseTo(195.11)
  })

  it('takes rows of nothing before the first amount as not recorded', () => {
    const costs = [row(9, 0), row(10, 55.62), row(11, 56.57)]

    const result = findCost(uses, costs, price)

    expect(result).toEqual({ gap: { since: row(10, 0).start } })
  })

  it('gives no date where the end is missing', () => {
    const result = findCost(uses, [row(9, 82.92)], price)

    expect(result).toEqual({ gap: { since: undefined } })
  })

  it('counts a price of nothing as recorded', () => {
    const costs = [row(9, 0), row(10, 0), row(11, 0)]

    const result = findCost(uses, costs, { kind: 'fixed', value: 0 })

    expect(result).toEqual({ cost: 0 })
  })

  it('keeps a negative amount of a changing price', () => {
    const costs = [row(9, -2), row(10, 5), row(11, 6)]

    const result = findCost(uses, costs, { entity: 'sensor.price', kind: 'sensor' })

    expect(result).toEqual({ cost: 9 })
  })

  it('takes the money of a meter correction back', () => {
    const costs = [row(9, 82.92), row(10, -16.265), row(11, 56.57)]

    const result = findCost([row(9, 254.9), row(10, -50), row(11, 173.9)], costs, price)

    expect(result.cost).toBeCloseTo(123.225)
  })

  it('has no total where a large correction has no cost', () => {
    const costs = [row(9, 82.92), row(11, 56.57)]

    const result = findCost([row(9, 254.9), row(10, -50), row(11, 173.9)], costs, price)

    expect(result).toEqual({ gap: { since: undefined } })
  })

  it('keeps money paid back by a price below nothing', () => {
    const result = findCost([row(9, -10)], [row(9, 1)], { kind: 'fixed', value: -0.1 })

    expect(result).toEqual({ cost: 1 })
  })

  it('has nothing without readings', () => {
    const result = findCost([], [row(9, 1)], price)

    expect(result).toEqual({})
  })
})
