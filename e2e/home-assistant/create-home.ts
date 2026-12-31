import { subDays } from 'date-fns'
import type { Connection } from 'home-assistant-js-websocket'
import { z } from 'zod/mini'
import { viewIds } from '../../src/shared/utils/views'
import { weatherViews } from '../../src/shared/utils/weather.types'
import { baseUrl, clientId, exchange, post, signIn } from './connection'
import { deleteDashboards, saveDashboard, testPrefix } from './dashboards'
import { devices, weather } from './devices'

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
        number_energy_price: 0.32,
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

const entriesSchema = z.array(z.object({ entry_id: z.string() }))

/**
 * The first start adds the weather of a real service, which would stand beside the made-up one and ask
 * a server outside for it.
 */
const disableRealWeather = async (connection: Connection, attempts = 30): Promise<void> => {
  const entries = entriesSchema.parse(
    await connection.sendMessagePromise({ domain: 'met', type: 'config_entries/get' })
  )

  // Home Assistant adds it on its own time, shortly after the first start.
  if (entries.length === 0 && attempts > 0) {
    await Bun.sleep(1000)
    await disableRealWeather(connection, attempts - 1)

    return
  }

  await Promise.all(
    entries.map(({ entry_id }) =>
      connection.sendMessagePromise({
        disabled_by: 'user',
        entry_id,
        type: 'config_entries/disable',
      })
    )
  )
}

/**
 * What `history.py` writes last.
 */
const lastWritten = 'sensor.home_energy_cost'

const statisticsSchema = z.record(z.string(), z.array(z.unknown()))

/**
 * Home Assistant writes the made-up past in the background after its start. Until then the cards have
 * no figures.
 */
const waitForPast = async (connection: Connection, attempts = 60): Promise<void> => {
  const { [lastWritten]: rows = [] } = statisticsSchema.parse(
    await connection.sendMessagePromise({
      period: 'day',
      start_time: subDays(new Date(), 2).toISOString(),
      statistic_ids: [lastWritten],
      type: 'recorder/statistics_during_period',
    })
  )

  if (rows.length > 0) {
    return
  }

  if (attempts === 0) {
    throw new Error('The made-up past was not written.')
  }

  await Bun.sleep(1000)
  await waitForPast(connection, attempts - 1)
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

  const weatherSection = {
    cards: [
      { heading: 'Weather', type: 'heading' },
      ...weatherViews.map(view => ({
        entity: weather.entity,
        type: 'custom:porcelain-weather',
        view,
      })),
    ],
    type: 'grid',
  }

  await saveDashboard(connection, {
    config: { views: [{ sections: [...sections, weatherSection], type: 'sections' }] },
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
  await disableRealWeather(connection)
  await createHome(connection)
  await createDevicesPage(connection)
  await deleteDashboards(connection, testPrefix)
  await waitForPast(connection)
  connection.close()
}

if (await needsUser()) {
  await createUser()
}

await prepare()

console.log(`Home Assistant ready: ${baseUrl}`)
