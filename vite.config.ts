import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { crx } from '@crxjs/vite-plugin'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'

import manifest from './manifest.config.ts'

// Extension pages render text and React elements only. Reject raw HTML in both
// the standard and custom element paths of the production Firefox renderer.
function blockFirefoxRawHtml(): Plugin {
  let applied = false
  return {
    name: 'block-firefox-raw-html',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/react-dom/cjs/react-dom-client.production.js')) return
      const parts = code.split('domElement.innerHTML = key;')
      if (parts.length !== 3) this.error('Review React DOM raw HTML handling after the dependency change.')
      applied = true
      return {
        code: parts.join('throw new Error("Raw HTML is disabled in Firefox extension pages.");'),
        map: null,
      }
    },
    buildEnd(error) {
      if (!error && !applied) this.error('Firefox build did not find the React DOM production renderer.')
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isFirefox = mode === 'firefox'
  const browser = isFirefox ? 'firefox' : 'chrome'

  return {
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    plugins: [
      isFirefox && blockFirefoxRawHtml(),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      crx({ manifest, browser }),
    ],
    build: {
      emptyOutDir: true,
      rollupOptions: {
        input: {
          options: path.resolve(__dirname, 'options.html'),
          popup: path.resolve(__dirname, 'popup.html'),
        },
      },
    },
    server: {
      cors: {
        origin: [
          /^chrome-extension:\/\//,
          /^https?:\/\/localhost(?::\d+)?$/,
          /^https?:\/\/127\.0\.0\.1(?::\d+)?$/,
        ],
      },
      port: 5174,
      strictPort: true,
      hmr: {
        port: 5174,
      },
    },
  }
})
