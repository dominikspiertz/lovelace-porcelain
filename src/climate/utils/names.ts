const wordBreaks = /[\s-]/u
// Letters. A longer word does not fit beside the figures or a curve in a narrow card.
const longWord = 15

export const hasLongWord = (name: string): boolean =>
  name.split(wordBreaks).some(word => word.length > longWord)
