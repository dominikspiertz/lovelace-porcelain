/**
 * Where the money of a grid meter comes from.
 */
export type Price =
  { kind: 'cost' | 'none' } | { entity: string; kind: 'sensor' } | { kind: 'fixed'; value: number }

export interface EnergyMeter {
  /**
   * The statistic of its cost, when it has one.
   */
  cost?: string
  id: string
  name?: string
  /**
   * The device that counts this one as well.
   */
  parent?: string
  price: Price
}

export interface EnergySetup {
  devices: EnergyMeter[]
  grid: EnergyMeter[]
  /**
   * With solar or a battery the devices can use more than was bought.
   */
  hasOwnSupply: boolean
}
