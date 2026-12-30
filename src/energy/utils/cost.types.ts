export interface Cost {
  /**
   * Undefined unless it covers the use of the whole time.
   */
  cost?: number
  /**
   * Set when a part of the use has no recorded cost.
   */
  gap?: CostGap
}

export interface CostGap {
  /**
   * From when on the cost is recorded, when only the start is missing.
   */
  since?: number
}
