export interface Cell {
  columns: number
  rows: number
}

export interface PlacedTile {
  /**
   * Which of the tiles of the room it is.
   */
  index: number
  tall: boolean
  width: number | 'full'
}

/**
 * How the tiles of a room with tall ones share its width.
 */
export interface Split {
  promoted: number
  /**
   * The halves of a column that are left for small tiles in each row.
   */
  room: number
  wideSmall: number
  wides: number
}
