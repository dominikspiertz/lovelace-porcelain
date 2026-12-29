export interface Point {
  time: number
  /**
   * Missing while the sensor was not reachable.
   */
  reading?: number
}
