// biome-ignore lint/correctness/useJsonImportAttributes: TypeScript refuses them on a type.
import type en from './en.json'

type WithoutPlural<T> = T extends `${infer Key}_${'one' | 'other'}` ? Key : T

export type TextKey = WithoutPlural<keyof typeof en>
