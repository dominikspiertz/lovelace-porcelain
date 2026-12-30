/**
 * What a phone shows at first, little enough to keep the controls in sight.
 */
const leastShown = 3

/**
 * Whole rows only, so that no column stays empty beside the last entry.
 */
export const countShown = (columns: number): number => columns * Math.ceil(leastShown / columns)
