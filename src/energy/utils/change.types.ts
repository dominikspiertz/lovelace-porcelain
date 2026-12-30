export type Change =
  | { kind: 'delta'; level?: 'danger' | 'good' | 'warning'; percent: number }
  | { kind: 'new' | 'quiet' | 'unknown' }
