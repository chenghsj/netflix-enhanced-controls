import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const root = import.meta.dirname
const shared = resolve(root, '../src')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': shared } },
  server: {
    fs: { allow: [root, shared, resolve(root, '../node_modules')] },
  },
})
