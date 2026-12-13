import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import config from './cloudflare.config.ts'

// Package the already prerendered pages and the HTML response Worker together
// for cf deploy --prebuilt. The Worker bundle must stay outside the public dist.
const root = '.cloudflare/output/v1'
const worker = `${root}/workers/default`
const { entrypoint, ...settings } = config.worker
const manifest = { type: 'partial', mainModule: 'worker.js', modules: {} }
await rm(root, { recursive: true, force: true })
await mkdir(worker, { recursive: true })
await build({
  configFile: false,
  publicDir: false,
  build: {
    lib: { entry: entrypoint, formats: ['es'], fileName: () => manifest.mainModule },
    outDir: `${worker}/bundle`,
    minify: false,
  },
})
await cp('dist', `${worker}/assets`, { recursive: true })
await writeFile(`${worker}/worker.config.json`, JSON.stringify({ ...settings, manifest }))
await writeFile(`${root}/config.json`, JSON.stringify({ buildContext: { isPreview: false } }))
