import type { Page } from '@playwright/test'
import { z } from 'zod/mini'

const socketAddress = /\/api\/websocket$/u

const messageSchema = z.looseObject({ id: z.optional(z.number()), type: z.optional(z.string()) })

type Message = z.output<typeof messageSchema>

/**
 * One message or several at once.
 */
const read = (data: string | Buffer): Message[] =>
  [JSON.parse(String(data))].flat().map(message => messageSchema.parse(message))

type Change = (result: unknown) => unknown

interface HeldAnswers {
  release: () => void
  /**
   * Resolves when the page has asked one of the questions. What a card had to know for asking has
   * arrived by then.
   */
  wasAsked: Promise<void>
}

/**
 * Keeps back what Home Assistant says to these questions until `release` is called, so that a test
 * can look at what stands there meanwhile. Other answers can be changed on their way, for a home
 * that the test home is not. Call it before the page is opened.
 */
export const holdAnswers = async (
  page: Page,
  types: string[],
  changes: Record<string, Change> = {}
): Promise<HeldAnswers> => {
  const held: (() => void)[] = []
  const asked = Promise.withResolvers<void>()
  let isHolding = true

  await page.routeWebSocket(socketAddress, socket => {
    const server = socket.connectToServer()
    const questions = new Map<number, string>()

    // The questions pass at once: Home Assistant refuses one whose number comes late.
    socket.onMessage(data => {
      for (const { id, type } of read(data)) {
        if (id !== undefined && type !== undefined) {
          questions.set(id, type)
        }

        if (types.includes(type ?? '')) {
          asked.resolve()
        }
      }

      server.send(data)
    })

    const pass = (message: Message): void => {
      const question = questions.get(message.id ?? 0) ?? ''
      const change = message.type === 'result' ? changes[question] : undefined
      const answer = change ? { ...message, result: change(message.result) } : message
      const send = () => socket.send(JSON.stringify(answer))

      if (isHolding && types.includes(question)) {
        held.push(send)
      } else {
        send()
      }
    }

    server.onMessage(data => read(data).forEach(pass))
  })

  return {
    release: () => {
      isHolding = false

      for (const send of held.splice(0)) {
        send()
      }
    },
    wasAsked: asked.promise,
  }
}
