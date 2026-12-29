import type { HassRegistryEntity } from '../../shared/utils/hass.types'
import type { Room } from '../../shared/utils/rooms.types'
import type { HumidityLimits } from '../../shared/utils/schemas.types'
import type { Entry } from '../components/EntryList/EntryList.types'
import type { DeviceHealth, HomeDevice } from './devices.types'

export interface Concern extends Entry, Pick<DeviceHealth, 'urgency'> {}

/**
 * What can become a concern. It only changes with the registry, unlike the states.
 */
export interface Watched {
  alarms: HassRegistryEntity[]
  devices: HomeDevice[]
  rooms: Room[]
}

export interface ConcernLimits {
  batteryLevel: number
  humidityLimits: HumidityLimits
}
