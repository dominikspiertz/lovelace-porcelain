import type { Page } from '@playwright/test'
import { z } from 'zod/mini'

const socketAddress = /\/api\/websocket$/u

const messageSchema = z.looseObject({ id: z.optional(z.number()), type: z.optional(z.string()) })

/**
 * One message or several at once.
 */
const read = (data: string | Buffer) =>
  [JSON.parse(String(data))].flat().map(message => messageSchema.parse(message))

/**
 * Keeps back what Home Assistant says to these questions until the returned function is called, so
 * that a test can look at what stands there meanwhile. Call it before the page is opened.
 */
export const holdAnswers = async (page: Page, types: string[]): Promise<() => void> => {
  const held: (() => void)[] = []
  let isHolding = true

  await page.routeWebSocket(socketAddress, socket => {
    const server = socket.connectToServer()
    const asked = new Set<number>()

    // The questions pass at once: Home Assistant refuses one whose number comes late.
    socket.onMessage(data => {
      for (const { id, type } of read(data)) {
        if (id !== undefined && type !== undefined && types.includes(type)) {
          asked.add(id)
        }
      }

      server.send(data)
    })

    server.onMessage(data => {
      for (const message of read(data)) {
        const send = () => socket.send(JSON.stringify(message))

        if (isHolding && message.id !== undefined && asked.has(message.id)) {
          held.push(send)
        } else {
          send()
        }
      }
    })
  })

  return () => {
    isHolding = false

    for (const send of held.splice(0)) {
      send()
    }
  }
}
