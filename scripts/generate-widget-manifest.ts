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
const productionManifestUrl = new URL('../public/widgets/manifest.json', import.meta.url)
const demoManifestUrl = new URL('../demo/manifest.json', import.meta.url)

function isSameOriginPath(resourceUrl: string): boolean {
  return resourceUrl.startsWith('/') && !resourceUrl.startsWith('//')
}

function assertDeployableEntry(widget: WidgetManifestEntry) {
  const resources = [widget.entry, ...(widget.styles ?? [])]

  for (const resourceUrl of resources) {
    if (!isSameOriginPath(resourceUrl)) {
      throw new Error(
        `Widget "${widget.name}" must use a same-origin path in the deployed manifest: ${resourceUrl}`,
      )
    }
  }
}

async function readManifest(url: URL): Promise<WidgetManifest> {
  return JSON.parse(await readFile(url, 'utf-8')) as WidgetManifest
}

async function writeManifest(url: URL, manifest: WidgetManifest) {
  await writeFile(url, `${JSON.stringify(manifest, null, 2)}\n`, 'utf-8')
}

async function updateInternalWidgets(manifest: WidgetManifest) {
  for (const widgetName of internalWidgets) {
    const packageUrl = new URL(`../src/widgets/${widgetName}/package.json`, import.meta.url)
    const widgetPackage: WidgetPackage = JSON.parse(await readFile(packageUrl, 'utf-8'))
    const matches = manifest.widgets.filter((entry) => entry.name === widgetName)
    const widget =
      matches.find((entry) => entry.version === widgetPackage.version) ??
      (matches.length === 1 ? matches[0] : undefined)

    if (!widget) {
      throw new Error(
        matches.length === 0
          ? `Widget "${widgetName}" not found in manifest.`
          : `Widget "${widgetName}" has multiple manifest entries. Keep one at version ${widgetPackage.version}.`,
      )
    }

    widget.version = widgetPackage.version
    widget.entry = `/widgets/${widgetName}/${widgetPackage.version}/${widgetName}.js`
    widget.styles = [`/widgets/${widgetName}/${widgetPackage.version}/${widgetName}.css`]

    for (const assetPath of [widget.entry, ...widget.styles]) {
      const assetUrl = new URL(`../public/${assetPath.replace(/^\/+/, '')}`, import.meta.url)

      try {
        await access(assetUrl)
      } catch {
        throw new Error(`Widget "${widgetName}" references a missing file: ${assetPath}`)
      }
    }
  }
}

function demoWidgetFromProduction(
  productionWidget: WidgetManifestEntry,
  demoManifest: WidgetManifest,
): WidgetManifestEntry {
  if (!internalWidgets.includes(productionWidget.name)) {
    return productionWidget
  }

  const demoWidget =
    demoManifest.widgets.find(
      (widget) =>
        widget.name === productionWidget.name && widget.version === productionWidget.version,
    ) ?? demoManifest.widgets.find((widget) => widget.name === productionWidget.name)

  if (!demoWidget) {
    throw new Error(`Widget "${productionWidget.name}" not found in demo manifest.`)
  }

  return {
    ...productionWidget,
    entry: demoWidget.entry,
    styles: demoWidget.styles,
  }
}

async function generateWidgetManifest() {
  const productionManifest = await readManifest(productionManifestUrl)

  await updateInternalWidgets(productionManifest)

  for (const widget of productionManifest.widgets) {
    assertDeployableEntry(widget)
  }

  await writeManifest(productionManifestUrl, productionManifest)

  const demoManifest = await readManifest(demoManifestUrl)
  const productionNames = new Set(productionManifest.widgets.map((widget) => widget.name))
  const demoOnlyWidgets = demoManifest.widgets.filter((widget) => !productionNames.has(widget.name))

  await writeManifest(demoManifestUrl, {
    version: productionManifest.version,
    widgets: [
      ...productionManifest.widgets.map((widget) => demoWidgetFromProduction(widget, demoManifest)),
      ...demoOnlyWidgets,
    ],
  })

  console.log('Widget manifests generated successfully.')
}

generateWidgetManifest().catch((error: unknown) => {
  console.error('Failed to generate widget manifest:', error)
  process.exitCode = 1
})
