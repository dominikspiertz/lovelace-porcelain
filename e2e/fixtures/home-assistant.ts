import type { Connection } from 'home-assistant-js-websocket'
import { z } from 'zod/mini'
import { signIn } from '../home-assistant/connection'
import { deleteDashboards, saveDashboard } from '../home-assistant/dashboards'

const statesSchema = z.array(
  z.object({
    attributes: z.record(z.string(), z.unknown()),
    entity_id: z.string(),
    state: z.string(),
  })
)

/**
 * The server behind the page: sets a device to a known state before a test, and says afterwards
 * what has really arrived there.
 */
export class HomeAssistant {
  readonly #connection: Connection

  private constructor(connection: Connection) {
    this.#connection = connection
  }

  static async connect(): Promise<HomeAssistant> {
    return new HomeAssistant(await signIn())
  }

  close(): void {
    this.#connection.close()
  }

  async turnOn(entity: string, data: object = {}): Promise<void> {
    await this.#connection.sendMessagePromise({
      domain: 'homeassistant',
      service: 'turn_on',
      service_data: data,
      target: { entity_id: entity },
      type: 'call_service',
    })
  }

  async turnOff(entity: string): Promise<void> {
    await this.#connection.sendMessagePromise({
      domain: 'homeassistant',
      service: 'turn_off',
      target: { entity_id: entity },
      type: 'call_service',
    })
  }

  /**
   * Its attributes, with `state` among them, so that a test can name only what matters to it.
   */
  async readState(entity: string): Promise<Record<string, unknown>> {
    const states = await this.#connection.sendMessagePromise({ type: 'get_states' })
    const found = statesSchema.parse(states).find(({ entity_id: id }) => id === entity)

    return { ...found?.attributes, state: found?.state }
  }

  async createDashboard(path: string, config: object): Promise<void> {
    await saveDashboard(this.#connection, { config, isListed: false, path, title: 'Test' })
  }

  async readDashboard(path: string): Promise<unknown> {
    return await this.#connection.sendMessagePromise({
      force: true,
      type: 'lovelace/config',
      url_path: path,
    })
  }

  async deleteDashboard(path: string): Promise<void> {
    await deleteDashboards(this.#connection, path)
  }
}
