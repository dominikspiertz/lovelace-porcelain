// biome-ignore-start lint/correctness/noNodejsModules: Bun has no function for these two.
import { cp } from 'node:fs/promises'
import { parseArgs } from 'node:util'
// biome-ignore-end lint/correctness/noNodejsModules: Bun has no function for these two.
import { Glob } from 'bun'
import { z } from 'zod/mini'
import { cssPlugin } from './css-plugin'

const outdir = 'dist'
const packagePattern = /.*node_modules\/(?:@[^/]+\/)?[^/]+/u

/**
 * A release passes the version of its tag. No file in the repository carries it.
 */
const optionsSchema = z.object({
  version: z._default(z.string().check(z.regex(/^\d+\.\d+\.\d+$/u)), '0.0.0-dev'),
})

const readLicense = async (directory: string): Promise<string> => {
  const [path] = await Array.fromAsync(
    new Glob('{LICENSE,license}{,.md}').scan({ absolute: true, cwd: directory })
  )

  if (!path) {
    throw new Error(`${directory} has no license file`)
  }

  return `${directory.replace('node_modules/', '')}\n\n${await Bun.file(path).text()}`
}

const { values } = parseArgs({ options: { version: { type: 'string' } } })
const { version } = optionsSchema.parse(values)

const { metafile, outputs } = await Bun.build({
  banner: `/*! Porcelain ${version} | Apache-2.0 | https://github.com/dominikspiertz/lovelace-porcelain */`,
  entrypoints: ['src/main.ts'],
  metafile: true,
  minify: true,
  naming: 'porcelain.[ext]',
  plugins: [cssPlugin],
  target: 'browser',
})

const packages = new Set(
  Object.keys(metafile?.inputs ?? {}).flatMap(path => packagePattern.exec(path) ?? [])
)

const licenses = await Promise.all(
  [...packages].sort((a, b) => a.localeCompare(b)).map(readLicense)
)

await cp('assets', outdir, { recursive: true })
await cp('themes', outdir, { recursive: true })
await Bun.write(`${outdir}/third-party-licenses.txt`, licenses.join('\n\n---\n\n'))
await Promise.all(outputs.map(output => Bun.write(`${outdir}/${output.path}`, output)))
