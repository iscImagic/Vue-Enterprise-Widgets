import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

const widgetNames = ['calculator', 'contact-form', 'overlay-demo']

const widgetVersions: Record<string, string> = Object.fromEntries(
  widgetNames.map((widgetName) => {
    const packageJson = JSON.parse(
      readFileSync(new URL(`./src/widgets/${widgetName}/package.json`, import.meta.url), 'utf-8'),
    ) as { name: string; version: string }

    return [widgetName, packageJson.version]
  }),
)
export default defineConfig(({ mode }) => ({
  plugins: [vue(), vueDevTools(), tailwindcss()],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  ...(mode === 'widget'
    ? {
        publicDir: false,
        build: {
          outDir: 'public/widgets',
          emptyOutDir: false,
          cssCodeSplit: true,

          lib: {
            entry: {
              calculator: fileURLToPath(
                new URL('./src/widgets/calculator/entry.ts', import.meta.url),
              ),
              'contact-form': fileURLToPath(
                new URL('./src/widgets/contact-form/entry.ts', import.meta.url),
              ),
              'overlay-demo': fileURLToPath(
                new URL('./src/widgets/overlay-demo/entry.ts', import.meta.url),
              ),
            },
            formats: ['es'] as const,
            fileName: (_format: string, entryName: string) =>
              `${entryName}/${widgetVersions[entryName]}/${entryName}.js`,
          },

          rollupOptions: {
            external: ['vue'],
            output: {
              assetFileNames: (assetInfo) => {
                const name = assetInfo.names?.[0] ?? ''

                if (name.endsWith('.css')) {
                  const widgetName = name.replace(/\.css$/, '')
                  const version = widgetVersions[widgetName]

                  if (version) {
                    return `${widgetName}/${version}/${widgetName}[extname]`
                  }
                }

                return 'assets/[name][extname]'
              },
            },
          },
        },
      }
    : {}),
}))
