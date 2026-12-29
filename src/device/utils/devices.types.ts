import type { Level } from '../../shared/utils/level.types'

export interface HomeDevice {
  areaId?: string
  batteryIds: string[]
  entityIds: string[]
  id: string
  /**
   * The entity that says best what the device is doing.
   */
  mainId?: string
  name: string
}

export interface Battery {
  id: string
  level?: Level
  percent: number
}

export interface DeviceHealth {
  battery?: Battery
  isUnavailable: boolean
  /**
   * Zero while the device is fine.
   */
  urgency: number
}
