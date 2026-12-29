/**
 * Named as Home Assistant names the kinds of sensors.
 */
export const ClimateKind = {
  Humidity: 'humidity',
  Temperature: 'temperature',
} as const

export type ClimateKind = (typeof ClimateKind)[keyof typeof ClimateKind]

/**
 * A room with a climate reading and the sensors that stand for it.
 */
export interface Room {
  humidity?: string
  id: string
  name: string
  temperature?: string
}
