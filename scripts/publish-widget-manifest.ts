import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export interface WidgetManifestEntry {
  name: string
  version: string
  description?: string
  entry: string
  styles?: string[]
  compatibility: {
    runtime: string
  }
}

export interface WidgetManifest {
  version: string
  widgets: WidgetManifestEntry[]
}

export function publishedResourceUrl(resourceUrl: string, baseUrl: string): string {
  const base = new URL(baseUrl)

  if (base.protocol !== 'https:' && base.protocol !== 'http:') {
    throw new Error(`Release base URL must use http or https: ${baseUrl}`)
  }

  if (resourceUrl.startsWith('/') && !resourceUrl.startsWith('//')) {
    return new URL(resourceUrl, base).href
  }

  return resourceUrl
}

export function publishWidgetManifest(manifest: WidgetManifest, baseUrl: string): WidgetManifest {
  return {
    ...manifest,
    widgets: manifest.widgets.map((widget) => ({
      ...widget,
      entry: publishedResourceUrl(widget.entry, baseUrl),
      styles: widget.styles?.map((style) => publishedResourceUrl(style, baseUrl)),
    })),
  }
}

function readOption(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  const value = index === -1 ? undefined : process.argv[index + 1]

  if (value === undefined || value.startsWith('--')) return undefined

  return value
}

export function resolveReleaseBaseUrl(baseUrl: string | undefined, envUrl: string | undefined) {
  const value = baseUrl || envUrl

  if (!value) {
    throw new Error('Set NETLIFY_BASE_URL or pass --base <url>.')
  }

  return value
}

export function readLocalReleaseEnv(contents: string): string | undefined {
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim()

    if (!trimmed || trimmed.startsWith('#')) continue

    const separator = trimmed.indexOf('=')

    if (separator === -1) continue

    const key = trimmed.slice(0, separator).trim()
    const value = trimmed.slice(separator + 1).trim()

    if (key === 'NETLIFY_BASE_URL' && value) return value
  }

  return undefined
}

async function localReleaseBaseUrl(): Promise<string | undefined> {
  try {
    return readLocalReleaseEnv(await readFile(resolve('.env.release.local'), 'utf-8'))
  } catch {
    return undefined
  }
}

async function writePublishedManifest() {
  const baseUrl = resolveReleaseBaseUrl(
    readOption('--base'),
    process.env.NETLIFY_BASE_URL || (await localReleaseBaseUrl()),
  )
  const source = resolve(readOption('--source') ?? 'public/widgets')
  const destination = resolve(readOption('--out') ?? 'dist/release', 'widgets')
  const manifest = JSON.parse(
    await readFile(resolve(source, 'manifest.json'), 'utf-8'),
  ) as WidgetManifest

  await mkdir(destination, { recursive: true })
  await cp(source, destination, { recursive: true, force: true })
  await writeFile(
    resolve(destination, 'manifest.json'),
    `${JSON.stringify(publishWidgetManifest(manifest, baseUrl), null, 2)}\n`,
  )

  console.log('Published widget manifest.')
}

if (process.argv[1]?.includes('publish-widget-manifest')) {
  writePublishedManifest().catch((error: unknown) => {
    console.error('Failed to publish widget manifest:', error)
    process.exitCode = 1
  })
}
