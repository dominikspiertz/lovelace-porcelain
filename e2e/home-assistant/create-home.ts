import type { Connection } from 'home-assistant-js-websocket'
import { createConnection, createLongLivedTokenAuth } from 'home-assistant-js-websocket'
import { z } from 'zod/mini'

const baseUrl = process.env.HOME_ASSISTANT_URL ?? 'http://127.0.0.1:8124'
const clientId = `${baseUrl}/`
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

const loginSchema = z.object({ result: z.string() })

const stepsSchema = z.array(z.object({ done: z.boolean(), step: z.string() }))

const tokenSchema = z.object({ access_token: z.string() })

const request = async (path: string, options: RequestInit): Promise<unknown> => {
  const response = await fetch(`${baseUrl}${path}`, { ...options, method: 'POST' })

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}: ${await response.text()}`)
  }

  return await response.json()
}

const post = async (path: string, body: object, token?: string): Promise<unknown> =>
  await request(path, {
    body: JSON.stringify(body),
    headers: {
      ...(token && { authorization: `Bearer ${token}` }),
      'content-type': 'application/json',
    },
  })

const exchange = async (code: string): Promise<string> => {
  const body = new URLSearchParams({ client_id: clientId, code, grant_type: 'authorization_code' })
  const tokens = await request('/auth/token', { body })

  return tokenSchema.parse(tokens).access_token
}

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

const signIn = async (): Promise<Connection> => {
  const login = await post('/auth/login_flow', {
    client_id: clientId,
    handler: ['trusted_networks', null],
    redirect_uri: clientId,
  })

  const token = await exchange(loginSchema.parse(login).result)

  return await createConnection({ auth: createLongLivedTokenAuth(baseUrl, token) })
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

  await connection.sendMessagePromise({
    icon: 'mdi:home',
    mode: 'storage',
    title: 'Home',
    type: 'lovelace/dashboards/create',
    url_path: homePath,
  })

  await connection.sendMessagePromise({
    config: { strategy: { lamp: 'light.office_desk', type: 'custom:porcelain-home' } },
    type: 'lovelace/config/save',
    url_path: homePath,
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
 * Home has one dial. This page has a second one, for a lamp with color.
 */
const createColorPage = async (connection: Connection): Promise<void> => {
  await connection.sendMessagePromise({
    icon: 'mdi:palette',
    mode: 'storage',
    title: 'Color lamp',
    type: 'lovelace/dashboards/create',
    url_path: 'porcelain-color',
  })

  await connection.sendMessagePromise({
    config: {
      views: [{ cards: [{ entity: 'light.bedroom_strip', type: 'custom:porcelain-dial' }] }],
    },
    type: 'lovelace/config/save',
    url_path: 'porcelain-color',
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

if (await needsUser()) {
  await createUser()
  const connection = await signIn()
  await createHome(connection)
  await createColorPage(connection)
  connection.close()
}

console.log(`Home Assistant ready: ${baseUrl}`)
