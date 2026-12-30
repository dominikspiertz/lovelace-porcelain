import type { BunPlugin } from 'bun'
import postcss from 'postcss'
import modules from 'postcss-modules'
import nested from 'postcss-nested'
import prefixCustomProperties from 'postcss-prefix-custom-properties'

/**
 * The one place that names the prefix. themes/porcelain.yaml sets its variables with it too.
 */
const prefix = 'pc-'

/**
 * Variables that belong to Home Assistant keep their name.
 */
const foreignPattern = /^--(?:card|divider|error|ha|mdc|primary|secondary|success|warning)-/u

const stylesheetPattern = /\.css$/u

/**
 * Turns a stylesheet into a module: `styles` for Lit, and by default the prefixed class names, where
 * `.tile__body` is `css.tileBody`.
 */
export const cssPlugin: BunPlugin = {
  name: 'css',
  setup: build => {
    build.onLoad({ filter: stylesheetPattern }, async ({ path }) => {
      let classes = {}

      const { css } = await postcss([
        nested,
        prefixCustomProperties({ ignore: [foreignPattern], prefix }),
        modules({
          generateScopedName: `${prefix}[local]`,
          // biome-ignore lint/style/useNamingConvention: The name comes from postcss-modules.
          getJSON: (_file, names) => {
            classes = names
          },
          localsConvention: 'camelCaseOnly',
        }),
      ]).process(await Bun.file(path).text(), { from: path })

      return {
        contents: `import { unsafeCSS } from 'lit'
export const styles = unsafeCSS(${JSON.stringify(css)})
export default ${JSON.stringify(classes)}`,
        loader: 'js',
      }
    })
  },
}
