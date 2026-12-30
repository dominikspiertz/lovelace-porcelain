import type { Connection } from 'home-assistant-js-websocket'
import { createConnection, createLongLivedTokenAuth } from 'home-assistant-js-websocket'
import { z } from 'zod/mini'

export const baseUrl = process.env.HOME_ASSISTANT_URL ?? 'http://127.0.0.1:8124'
export const clientId = `${baseUrl}/`

const loginSchema = z.object({ result: z.string() })

const tokenSchema = z.object({ access_token: z.string() })

const request = async (path: string, options: RequestInit): Promise<unknown> => {
  const response = await fetch(`${baseUrl}${path}`, { ...options, method: 'POST' })

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}: ${await response.text()}`)
  }

  return await response.json()
}

export const post = async (path: string, body: object, token?: string): Promise<unknown> =>
  await request(path, {
    body: JSON.stringify(body),
    headers: {
      ...(token && { authorization: `Bearer ${token}` }),
      'content-type': 'application/json',
    },
  })

export const exchange = async (code: string): Promise<string> => {
  const body = new URLSearchParams({ client_id: clientId, code, grant_type: 'authorization_code' })
  const tokens = await request('/auth/token', { body })

  return tokenSchema.parse(tokens).access_token
}

/**
 * Gets in as the made-up user, without a password as every local request.
 */
export const signIn = async (): Promise<Connection> => {
  const login = await post('/auth/login_flow', {
    client_id: clientId,
    handler: ['trusted_networks', null],
    redirect_uri: clientId,
  })

  const token = await exchange(loginSchema.parse(login).result)

  return await createConnection({ auth: createLongLivedTokenAuth(baseUrl, token) })
}
