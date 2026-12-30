/**
 * How a device can be shown. The id is also what a dashboard stores.
 */
export const ViewId = {
  Auto: 'auto',
  Dial: 'dial',
  Slider: 'slider',
  Switch: 'switch',
} as const

export type ViewId = (typeof ViewId)[keyof typeof ViewId]
