/**
 * How urgently something needs a person: danger gets worse by waiting.
 */
export const Level = {
  Danger: 'danger',
  Warning: 'warning',
} as const

export type Level = (typeof Level)[keyof typeof Level]
