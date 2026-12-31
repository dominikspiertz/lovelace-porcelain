import { describe, expect, it } from 'bun:test'
import { PeriodUnit } from '../../shared/utils/period.types'
import { createTestHass } from '../../shared/utils/testing/hass.fixtures'
import { judgeChange, renderComparison } from './change'

describe('judgeChange', () => {
  it.each([
    ['is green when down by a tenth', 9, 10, 'good'],
    ['is amber when up by a tenth', 11, 10, 'warning'],
    ['is red when up by half and by much', 16, 10, 'danger'],
    ['is amber when up by half of a little', 2, 1, 'warning'],
    ['has no color under a tenth', 10.9, 10, undefined],
    ['has no color under the smallest amount', 1.3, 1, undefined],
  ])('%s', (_, now, before, level) => {
    const result = judgeChange(now, before, PeriodUnit.Week)

    expect(result).toEqual(
      expect.objectContaining(level ? { kind: 'delta', level } : { kind: 'delta' })
    )
  })

  it.each([
    ['says that there is nothing to compare with', 1, undefined, 'unknown'],
    ['says that something was not used before', 1, 0, 'new'],
    ['compares nothing with a total that a correction turned negative', 1, -5, 'unknown'],
    ['says nothing when nothing was used', 0, 0, 'quiet'],
  ])('%s', (_, now, before, kind) => {
    const result = judgeChange(now, before, PeriodUnit.Day)

    expect<string>(result.kind).toBe(kind)
  })
})

describe('renderComparison', () => {
  it('gives no comparison with a total that a correction turned negative', () => {
    const comparison = { before: -5, now: 1, unit: PeriodUnit.Week, versus: 'vsLastWeek' as const }

    const result = renderComparison(createTestHass(), comparison)

    expect(result).toBe('No complete readings before, so no comparison')
  })
})
