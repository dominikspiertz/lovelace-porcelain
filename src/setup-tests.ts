import { afterEach, beforeEach, expect, mock } from 'bun:test'
import { faker } from '@faker-js/faker'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { cssPlugin } from '../css-plugin'

const fakerSeed = 1234

// The fonts of main.ts are a file that only the build puts beside it.
GlobalRegistrator.register({ settings: { handleDisabledFileLoadingAsSuccess: true } })
Bun.plugin(cssPlugin)

/**
 * Testing Library looks for the page while it loads, so it comes after happy-dom.
 */
const { default: _, ...matchers } = await import('@testing-library/jest-dom/matchers')
expect.extend(matchers)

// Once for the data that a describe block shares, and before each test for its own.
faker.seed(fakerSeed)

beforeEach(() => {
  faker.seed(fakerSeed)
})

afterEach(() => {
  document.body.replaceChildren()
  mock.restore()
  mock.clearAllMocks()
})
