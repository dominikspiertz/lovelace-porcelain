export interface WeekDay {
  date: Date
  lastWeek?: number
  thisWeek?: number
}

export interface WeekUsage {
  days: WeekDay[]
  /**
   * The use of last week up to the same weekday and hour as the newest reading.
   */
  lastWeekByThen?: number
  lastWeekTotal?: number
  thisWeekTotal?: number
  today?: number
  /**
   * The end of the newest reading, older than an hour when the sensor stopped.
   */
  until?: number
  yesterday?: number
}
