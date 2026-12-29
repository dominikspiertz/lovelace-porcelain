import type { TextKey } from '../../i18n/i18n.types'

export type SegmentEvent<T extends TextKey> = CustomEvent<T>
