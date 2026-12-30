import type { Hass } from '../../shared/utils/hass.types'
import { findDigits, formatEnergy } from './usage'

const wholeFrom = 1000

/**
 * As many digits as the size of the figure asks for.
 */
export const formatUse = (hass: Hass, use: number | undefined): string =>
  formatEnergy(hass, use, (use ?? 0) >= wholeFrom ? 0 : findDigits(use))
