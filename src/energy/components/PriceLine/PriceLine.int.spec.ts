import { describe, expect, it, spyOn } from 'bun:test'
import userEvent from '@testing-library/user-event'
import { screen } from 'shadow-dom-testing-library'
import { PeriodUnit } from '../../../shared/utils/period.types'
import { createTestHass } from '../../../shared/utils/testing/hass.fixtures'
import type { EnergyMeter, Price } from '../../utils/setup.types'
import { PriceLine } from './PriceLine'

describe('<porcelain-price-line>', () => {
  const settings = '/config/energy/electricity'
  const fixed: Price = { kind: 'fixed', value: 0.3 }
  const meter = (id: string, price: Price = fixed): EnergyMeter => ({ id, name: id, price })

  const show = async (
    meters: EnergyMeter[],
    { average, isAdmin = true }: { average?: number; isAdmin?: boolean } = {}
  ) => {
    const line = Object.assign(new PriceLine(), {
      average,
      choice: { offset: 0, unit: PeriodUnit.Week },
      hass: createTestHass({ user: { is_admin: isAdmin } }),
      meters,
    })
    document.body.append(line)
    await line.updateComplete
  }

  it('says where the price comes from', async () => {
    await show([meter('a')])

    const result = screen.getByShadowRole('button')

    expect(result).toHaveTextContent('Price from your energy settings €0.30/kWh')
  })

  it('first says that past cost stays', async () => {
    const user = userEvent.setup()
    await show([meter('a')])

    await user.click(screen.getByShadowRole('button'))
    const result = screen.getByShadowText(/Costs already recorded stay/u)

    expect(result).toBeInTheDocument()
  })

  it('leads an admin from there to the energy settings', async () => {
    const user = userEvent.setup()
    const push = spyOn(globalThis.history, 'pushState')
    await show([meter('a')])

    await user.click(screen.getByShadowRole('button'))
    await user.click(screen.getByShadowRole('button', { name: 'Change in energy settings' }))

    expect(push.mock.lastCall?.[2]).toBe(`${settings}?historyBack=1`)
  })

  it('only shows the price to anyone else', async () => {
    await show([meter('a')], { isAdmin: false })

    const result = screen.queryByShadowRole('button')

    expect(result).not.toBeInTheDocument()
  })

  it('shows the price now and what was charged after a change', async () => {
    await show([meter('a')], { average: 0.25 })

    const result = screen.getByShadowRole('button')

    expect(result).toHaveTextContent('Price now €0.30/kWh Average this week €0.25/kWh')
  })

  it('lists several prices and leads to the meter of one', async () => {
    const user = userEvent.setup()
    const push = spyOn(globalThis.history, 'pushState')
    await show([meter('a'), meter('b', { kind: 'fixed', value: 0.4 }), meter('c')])

    await user.click(screen.getByShadowRole('button', { name: /2 prices/u }))
    await user.click(screen.getByShadowRole('button', { name: /^\s*b/u }))

    expect(push.mock.lastCall?.[2]).toBe(`${settings}/grid/b?historyBack=1`)
  })

  it('leads to all settings from a price of several meters', async () => {
    const user = userEvent.setup()
    const push = spyOn(globalThis.history, 'pushState')
    await show([meter('a'), meter('b', { kind: 'none' }), meter('c')])

    await user.click(screen.getByShadowRole('button'))
    await user.click(screen.getByShadowRole('button', { name: /2 meters/u }))

    expect(push.mock.lastCall?.[2]).toBe(`${settings}?historyBack=1`)
  })

  it('writes the average of a changing price', async () => {
    await show([meter('a', { entity: 'sensor.p', kind: 'sensor' })], { average: 0.29 })

    const result = screen.getByShadowRole('button')

    expect(result).toHaveTextContent('Changing price Average this week €0.29/kWh')
  })

  it('names a cost sensor of its own', async () => {
    await show([meter('a', { kind: 'cost' })])

    const result = screen.getByShadowRole('button')

    expect(result).toHaveTextContent('Cost source Own sensor')
  })

  it('offers an admin to add a missing price', async () => {
    const user = userEvent.setup()
    const push = spyOn(globalThis.history, 'pushState')
    await show([meter('a', { kind: 'none' })])

    await user.click(screen.getByShadowRole('button', { name: /Add a price/u }))

    expect(push.mock.lastCall?.[2]).toBe(`${settings}?historyBack=1`)
  })

  it('shows nothing about a missing price to anyone else', async () => {
    await show([meter('a', { kind: 'none' })], { isAdmin: false })

    const result = screen.queryByShadowText('Price')

    expect(result).not.toBeInTheDocument()
  })
})
