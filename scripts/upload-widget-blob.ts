import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getStore } from '@netlify/blobs'
import {
  WIDGET_BLOB_STORE,
  assertWidgetBlobTarget,
  widgetBlobFiles,
  widgetBlobKey,
} from './widget-blob'

export interface WidgetBlobStore {
  set(
    key: string,
    value: ArrayBuffer | Buffer,
    options?: { onlyIfNew?: boolean },
  ): Promise<{ modified: boolean }>
}

function readOption(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  const value = index === -1 ? undefined : process.argv[index + 1]

  if (value === undefined || value.startsWith('--')) return undefined

  return value
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim()

  if (!value) {
    throw new Error(`Set ${name}.`)
  }

  return value
}

export async function uploadWidgetBlobs(
  store: WidgetBlobStore,
  target: { name: string; version: string; directory: string },
): Promise<string[]> {
  const widget = assertWidgetBlobTarget(target.name, target.version)
  const uploaded: string[] = []

  for (const fileName of widgetBlobFiles(widget.name)) {
    const filePath = resolve(target.directory, fileName)

    try {
      await access(filePath)
    } catch {
      if (fileName.endsWith('.css')) continue
      throw new Error(`Widget bundle is missing: ${filePath}`)
    }

    const key = widgetBlobKey(widget.name, widget.version, fileName)
    const contents = await readFile(filePath)
    const result = await store.set(key, contents, { onlyIfNew: true })

    if (!result.modified) {
      throw new Error(`Widget blob already exists and cannot be overwritten: ${key}`)
    }

    uploaded.push(key)
  }

  return uploaded
}

async function uploadFromCli() {
  const name = readOption('--name')
  const version = readOption('--version')
  const directory = readOption('--dir')

  if (!name || !version || !directory) {
    throw new Error('Use --name <widget> --version <semver> --dir <folder>.')
  }

  const store = getStore({
    name: WIDGET_BLOB_STORE,
    siteID: requiredEnv('NETLIFY_SITE_ID'),
    token: requiredEnv('NETLIFY_AUTH_TOKEN'),
  })
  const uploaded = await uploadWidgetBlobs(store, { name, version, directory })

  console.log(`Uploaded widget blobs: ${uploaded.join(', ')}`)
}

if (process.argv[1]?.includes('upload-widget-blob')) {
  uploadFromCli().catch((error: unknown) => {
    console.error('Failed to upload widget blobs:', error)
    process.exitCode = 1
  })
}
