import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const widgetRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root: widgetRoot,
  publicDir: false,

  server: {
    host: '127.0.0.1',
    port: 4174,
    strictPort: true,
    cors: true,
  },

  build: {
    outDir: 'dist',
    lib: {
      entry: 'vanilla-widget.js',
      formats: ['es'],
      fileName: 'vanilla-widget',
    },
  },
})
