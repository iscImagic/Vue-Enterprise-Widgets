import { access, readFile, writeFile } from 'node:fs/promises'

interface WidgetPackage {
  name: string
  version: string
}

interface WidgetManifestEntry {
  name: string
  version: string
  description?: string
  entry: string
  styles?: string[]
  compatibility: {
    runtime: string
  }
}

interface WidgetManifest {
  version: string
  widgets: WidgetManifestEntry[]
}

const internalWidgets = ['calculator', 'contact-form', 'overlay-demo']

async function generateWidgetManifest() {
  const manifestUrl = new URL('../public/widgets/manifest.json', import.meta.url)

  const manifest: WidgetManifest = JSON.parse(await readFile(manifestUrl, 'utf-8'))

  for (const widgetName of internalWidgets) {
    const packageUrl = new URL(`../src/widgets/${widgetName}/package.json`, import.meta.url)

    const widgetPackage: WidgetPackage = JSON.parse(await readFile(packageUrl, 'utf-8'))

    const widget = manifest.widgets.find((entry) => entry.name === widgetName)

    if (!widget) {
      throw new Error(`Widget "${widgetName}" not found in manifest.`)
    }

    widget.version = widgetPackage.version
    widget.entry = `/widgets/${widgetName}/${widgetPackage.version}/${widgetName}.js`
    widget.styles = [`/widgets/${widgetName}/${widgetPackage.version}/${widgetName}.css`]

    const assetPaths = [widget.entry, ...(widget.styles ?? [])]

    for (const assetPath of assetPaths) {
      const assetUrl = new URL(`../public/${assetPath.replace(/^\/+/, '')}`, import.meta.url)

      try {
        await access(assetUrl)
      } catch {
        throw new Error(`Widget "${widgetName}" references a missing file: ${assetPath}`)
      }
    }
  }

  await writeFile(manifestUrl, `${JSON.stringify(manifest, null, 2)}\n`, 'utf-8')

  console.log('Widget manifest generated successfully.')
}

generateWidgetManifest().catch((error: unknown) => {
  console.error('Failed to generate widget manifest:', error)
  process.exitCode = 1
})
