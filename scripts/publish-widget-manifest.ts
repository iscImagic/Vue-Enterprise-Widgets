import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises'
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

export const RELEASE_CORS_HEADERS = `/*
  Access-Control-Allow-Origin: *
`

export const RELEASE_NETLIFY_TOML = `[build]
  publish = "."

[[edge_functions]]
  path = "/widgets/*"
  function = "widget-blobs"
`

async function copyInstalledPackage(
  packageName: string,
  releaseRoot: string,
  seen = new Set<string>(),
) {
  if (seen.has(packageName)) return
  seen.add(packageName)

  const source = resolve('node_modules', packageName)

  try {
    await access(source)
  } catch {
    return
  }

  await cp(source, resolve(releaseRoot, 'node_modules', packageName), {
    recursive: true,
    force: true,
  })

  const installedPackage = JSON.parse(await readFile(resolve(source, 'package.json'), 'utf-8')) as {
    dependencies?: Record<string, string>
  }

  for (const dependency of Object.keys(installedPackage.dependencies ?? {})) {
    await copyInstalledPackage(dependency, releaseRoot, seen)
  }
}

export async function writeReleaseEdgeFunctions(releaseRoot: string) {
  const edgeFunctions = resolve(releaseRoot, 'netlify/edge-functions')

  await mkdir(edgeFunctions, { recursive: true })
  await cp(
    resolve('netlify/edge-functions/widget-blobs.ts'),
    resolve(edgeFunctions, 'widget-blobs.ts'),
  )
  await writeFile(resolve(releaseRoot, 'netlify.toml'), RELEASE_NETLIFY_TOML)
  await writeFile(
    resolve(releaseRoot, 'package.json'),
    `${JSON.stringify({ name: 'widget-release', private: true, type: 'module' }, null, 2)}\n`,
  )
  await copyInstalledPackage('@netlify/blobs', releaseRoot)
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
  const runtimeSource = resolve(readOption('--runtime') ?? 'public/runtime')
  const releaseRoot = resolve(readOption('--out') ?? 'dist/release')
  const destination = resolve(releaseRoot, 'widgets')
  const runtimeDestination = resolve(releaseRoot, 'runtime')
  const runtimeBundle = resolve(runtimeSource, 'cms-runtime.js')
  const manifest = JSON.parse(
    await readFile(resolve(source, 'manifest.json'), 'utf-8'),
  ) as WidgetManifest

  try {
    await access(runtimeBundle)
  } catch {
    throw new Error(`Runtime bundle is missing: ${runtimeBundle}. Run npm run build:widget.`)
  }

  await mkdir(destination, { recursive: true })
  await cp(source, destination, { recursive: true, force: true })
  await writeFile(
    resolve(destination, 'manifest.json'),
    `${JSON.stringify(publishWidgetManifest(manifest, baseUrl), null, 2)}\n`,
  )

  await mkdir(runtimeDestination, { recursive: true })
  await cp(runtimeSource, runtimeDestination, { recursive: true, force: true })
  await writeReleaseEdgeFunctions(releaseRoot)
  await writeFile(resolve(releaseRoot, '_headers'), RELEASE_CORS_HEADERS)

  console.log('Published widget manifest.')
}

if (process.argv[1]?.includes('publish-widget-manifest')) {
  writePublishedManifest().catch((error: unknown) => {
    console.error('Failed to publish widget manifest:', error)
    process.exitCode = 1
  })
}
