import { en } from 'zod/locales'
import { z } from 'zod/mini'
import { driestLimit } from './humidity'
import { viewIds } from './views'

z.config(en())

/**
 * A part of a name as Home Assistant's own cards store it.
 */
const nameItem = z.union([
  z.object({ type: z.enum(['area', 'device', 'entity', 'floor']) }),
  z.object({ text: z.string(), type: z.literal('text') }),
])

export const entityName = z.union([z.string(), nameItem, z.array(nameItem)])

/**
 * The checked options, without those that belong to Home Assistant. It shows the error to the person.
 */
export function parseConfig<T>(schema: z.ZodMiniType<T>, config: unknown): T {
  const { data, error } = schema.safeParse(config)

  if (error) {
    throw new Error(z.prettifyError(error))
  }

  return data
}

export const view = z.enum(viewIds)

export const areaIds = z.optional(z.array(z.string()))

export const batteryLevel = z._default(z.number().check(z.minimum(1), z.maximum(100)), 20)

export const entityId = (domain = '\\w+') =>
  z.string().check(z.regex(new RegExp(`^${domain}\\.\\w+$`, 'u'), 'Not a matching entity id'))

export const hiddenDevices = z._default(z.array(z.string()), [])

/**
 * Device ids or entity domains that a card does not report.
 */
export const ignored = z._default(z.array(z.string()), [])

export const humidityLimit = z.number().check(z.minimum(driestLimit), z.maximum(100))

export const humidityLimits = z._default(
  z.array(z.object({ area: z.string(), limit: humidityLimit })),
  []
)

/**
 * What Home Assistant offers, and also one text per language.
 */
export const name = z.union([entityName, z.record(z.string(), z.string())])
