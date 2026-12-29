declare module '*.css' {
  import type { CSSResult } from 'lit'

  export const styles: CSSResult

  const classes: Record<string, string>
  export default classes
}

declare module 'postcss-prefix-custom-properties' {
  import type { PluginCreator } from 'postcss'

  const plugin: PluginCreator<{ ignore: RegExp[]; prefix: string }>
  export default plugin
}
