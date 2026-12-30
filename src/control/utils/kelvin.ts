import { clamp } from 'es-toolkit'

const channelMax = 255

/**
 * The color of a warmth, with the approximation by Tanner Helland that Home Assistant uses itself.
 */
export const kelvinToRgb = (kelvin: number): [red: number, green: number, blue: number] => {
  const hundreds = kelvin / 100
  const isWarm = hundreds <= 66
  const red = isWarm ? channelMax : 329.698727446 * (hundreds - 60) ** -0.1332047592
  const green = isWarm
    ? 99.4708025861 * Math.log(hundreds) - 161.1195681661
    : 288.1221695283 * (hundreds - 60) ** -0.0755148492
  // Below this, there is no blue at all and the logarithm has no value.
  const blue =
    hundreds >= 66
      ? channelMax
      : hundreds <= 19
        ? 0
        : 138.5177312231 * Math.log(hundreds - 10) - 305.0447927307
  const toChannel = (channel: number) => Math.round(clamp(channel, 0, channelMax))

  return [toChannel(red), toChannel(green), toChannel(blue)]
}
