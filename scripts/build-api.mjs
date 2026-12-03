import { build } from 'esbuild'
import { readdirSync } from 'node:fs'

const entries = readdirSync('server').filter((f) => f.endsWith('.ts') && !f.startsWith('_'))
await build({
  entryPoints: entries.map((f) => `server/${f}`),
  outdir: 'api',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outExtension: { '.js': '.mjs' },
  external: ['ws', 'bufferutil', 'utf-8-validate'],
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
})
console.log(`api: ${entries.length} functions`)
