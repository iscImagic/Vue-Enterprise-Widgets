import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

const widgetNames = ['calculator', 'contact-form', 'overlay-demo']
const requestedWidget = process.env.WIDGET

const widgetVersions: Record<string, string> = Object.fromEntries(
  widgetNames.map((widgetName) => {
    const packageJson = JSON.parse(
      readFileSync(new URL(`./src/widgets/${widgetName}/package.json`, import.meta.url), 'utf-8'),
    ) as { name: string; version: string }

    return [widgetName, packageJson.version]
  }),
)
export default defineConfig(({ mode }) => {
  if (mode === 'widget' && (!requestedWidget || !widgetNames.includes(requestedWidget))) {
    throw new Error(`WIDGET must be one of: ${widgetNames.join(', ')}. Use npm run build:widget.`)
  }

  const activeWidget = requestedWidget ?? widgetNames[0]!

  if (mode === 'runtime') {
    return {
      publicDir: false,
      define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
      },
      build: {
        outDir: 'public/runtime',
        emptyOutDir: true,
        lib: {
          entry: fileURLToPath(new URL('./src/runtime/cms-runtime.ts', import.meta.url)),
          formats: ['es'] as const,
          fileName: () => 'cms-runtime.js',
        },
      },
    }
  }

  return {
    plugins: [vue(), vueDevTools(), tailwindcss()],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    ...(mode === 'widget'
      ? {
          publicDir: false,
          define: {
            'process.env.NODE_ENV': JSON.stringify('production'),
          },
          build: {
            outDir: 'public/widgets',
            emptyOutDir: false,
            cssCodeSplit: true,

            lib: {
              entry: fileURLToPath(
                new URL(`./src/widgets/${activeWidget}/entry.ts`, import.meta.url),
              ),
              formats: ['es'] as const,
              fileName: () => `${activeWidget}/${widgetVersions[activeWidget]}/${activeWidget}.js`,
            },

            rollupOptions: {
              output: {
                assetFileNames: (assetInfo) => {
                  const name = assetInfo.names?.[0] ?? ''

                  if (name.endsWith('.css')) {
                    return `${activeWidget}/${widgetVersions[activeWidget]}/${activeWidget}[extname]`
                  }

                  return 'assets/[name][extname]'
                },
              },
            },
          },
        }
      : {}),
  }
})
