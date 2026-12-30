import type { Connection } from 'home-assistant-js-websocket'
import { z } from 'zod/mini'

/**
 * The paths of the dashboards that belong to a single test begin like this.
 */
export const testPrefix = 'test-'

const dashboardSchema = z.object({ id: z.string(), url_path: z.string() })

const dashboardsSchema = z.array(dashboardSchema)

interface NewDashboard {
  config: object
  icon?: string
  isListed?: boolean
  path: string
  title: string
}

const listDashboards = async (connection: Connection) =>
  dashboardsSchema.parse(await connection.sendMessagePromise({ type: 'lovelace/dashboards/list' }))

/**
 * Creates the dashboard, or gives the one that is there its first content back.
 */
export const saveDashboard = async (
  connection: Connection,
  { config, icon = 'mdi:home', isListed = true, path, title }: NewDashboard
): Promise<void> => {
  const existing = await listDashboards(connection)

  if (!existing.some(({ url_path: other }) => other === path)) {
    await connection.sendMessagePromise({
      icon,
      mode: 'storage',
      show_in_sidebar: isListed,
      title,
      type: 'lovelace/dashboards/create',
      url_path: path,
    })
  }

  await connection.sendMessagePromise({ config, type: 'lovelace/config/save', url_path: path })
}

/**
 * Deletes every dashboard whose path begins like this.
 */
export const deleteDashboards = async (connection: Connection, prefix: string): Promise<void> => {
  const existing = await listDashboards(connection)

  for (const { id } of existing.filter(({ url_path: path }) => path.startsWith(prefix))) {
    await connection.sendMessagePromise({ dashboard_id: id, type: 'lovelace/dashboards/delete' })
  }
}
