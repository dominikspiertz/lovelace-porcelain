import type { Connection } from 'home-assistant-js-websocket'
import { z } from 'zod/mini'
import { viewIds } from '../../src/shared/utils/views'
import { baseUrl, clientId, exchange, post, signIn } from './connection'
import { deleteDashboards, saveDashboard, testPrefix } from './dashboards'
import { devices } from './devices'

const homePath = 'porcelain-home'

/**
 * The devices of the energy dashboard, named after their sensors.
 */
const consumers = {
  desk_lamp: 'Desk lamp',
  gaming_pc: 'Gaming PC',
  kitchen_water_cooker: 'Kettle',
  thermomix: 'Thermomix',
  toaster: 'Toaster',
  waterboiler: 'Water boiler',
}

const codeSchema = z.object({ auth_code: z.string() })

const stepsSchema = z.array(z.object({ done: z.boolean(), step: z.string() }))

/**
 * Skips the wizard of the first start. Nobody needs the password: local requests get in without one.
 */
const createUser = async (): Promise<void> => {
  const user = await post('/api/onboarding/users', {
    client_id: clientId,
    language: 'en',
    name: 'Demo',
    password: crypto.randomUUID(),
    username: 'demo',
  })

  const token = await exchange(codeSchema.parse(user).auth_code)
  await post('/api/onboarding/core_config', {}, token)
  await post('/api/onboarding/analytics', {}, token)
  await post('/api/onboarding/integration', { client_id: clientId, redirect_uri: clientId }, token)
  await post('/api/services/frontend/set_theme', { name: 'Porcelain' }, token)
  await post('/api/services/frontend/set_theme', { mode: 'dark', name: 'Porcelain' }, token)
}

/**
 * Does what README.md describes for a real home.
 */
const createHome = async (connection: Connection): Promise<void> => {
  await connection.sendMessagePromise({
    device_consumption: Object.entries(consumers).map(([key, name]) => ({
      name,
      stat_consumption: `sensor.${key}_energy`,
    })),
    energy_sources: [
      {
        cost_adjustment_day: 0,
        stat_energy_from: 'sensor.home_energy',
        stat_rate: 'sensor.home_power',
        type: 'grid',
      },
    ],
    type: 'energy/save_prefs',
  })

  await saveDashboard(connection, {
    config: { strategy: { lamp: 'light.office_desk', type: 'custom:porcelain-home' } },
    path: homePath,
    title: 'Home',
  })

  await connection.sendMessagePromise({
    key: 'core',
    type: 'frontend/set_system_data',
    value: { default_panel: homePath },
  })

  await connection.sendMessagePromise({
    key: 'home',
    type: 'frontend/set_system_data',
    value: {
      favorite_entities: [
        'switch.dining_room_fairy_lights',
        'switch.kitchen_water_cooker',
        'vacuum.robi',
        'switch.gaming_pc',
      ],
      welcome_banner_dismissed: true,
    },
  })
}

/**
 * A page to click through: a row for every kind of device, with a tile in every view, also those
 * that fall back because the device cannot show them.
 */
const createDevicesPage = async (connection: Connection): Promise<void> => {
  const sections = Object.values(devices).map(({ entity, name, room }) => ({
    cards: [
      { heading: `${name} (${room})`, type: 'heading' },
      ...viewIds.map(view => ({ entity, type: 'custom:porcelain-tile', view })),
    ],
    type: 'grid',
  }))

  await saveDashboard(connection, {
    config: { views: [{ sections, type: 'sections' }] },
    icon: 'mdi:shape',
    path: 'porcelain-devices',
    title: 'All kinds',
  })
}

/**
 * Home Assistant removes this address once every step is done.
 */
const needsUser = async (): Promise<boolean> => {
  const response = await fetch(`${baseUrl}/api/onboarding`)

  if (!response.ok) {
    return false
  }

  const steps = stepsSchema.parse(await response.json())

  return steps.some(({ done, step }) => step === 'user' && !done)
}

/**
 * Gives the dashboards their first content back and removes what a stopped test has left, so that
 * every run begins alike.
 */
const prepare = async (): Promise<void> => {
  const connection = await signIn()
  await createHome(connection)
  await createDevicesPage(connection)
  await deleteDashboards(connection, testPrefix)
  connection.close()
}

if (await needsUser()) {
  await createUser()
}

await prepare()

console.log(`Home Assistant ready: ${baseUrl}`)
