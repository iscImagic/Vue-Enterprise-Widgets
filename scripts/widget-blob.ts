import { valid as validSemVer } from 'semver'

export const WIDGET_BLOB_STORE = 'widget-releases'

const WIDGET_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const WIDGET_FILE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:js|css)$/

export interface WidgetBlobTarget {
  name: string
  version: string
}

export function assertWidgetBlobTarget(name: string, version: string): WidgetBlobTarget {
  if (!WIDGET_NAME_PATTERN.test(name)) {
    throw new Error(`Widget name must be kebab-case: ${name}`)
  }

  if (!validSemVer(version)) {
    throw new Error(`Widget version must be a valid SemVer version: ${version}`)
  }

  return { name, version }
}

export function widgetBlobKey(name: string, version: string, fileName: string): string {
  const target = assertWidgetBlobTarget(name, version)

  if (!WIDGET_FILE_PATTERN.test(fileName) || !fileName.startsWith(`${target.name}.`)) {
    throw new Error(`Widget file must be ${target.name}.js or ${target.name}.css: ${fileName}`)
  }

  return `${target.name}/${target.version}/${fileName}`
}

export function widgetBlobFiles(name: string): string[] {
  const target = assertWidgetBlobTarget(name, '1.0.0')
  return [`${target.name}.js`, `${target.name}.css`]
}

export function blobKeyFromWidgetPath(pathname: string): string | undefined {
  if (!pathname.startsWith('/widgets/')) return undefined

  const key = pathname.slice('/widgets/'.length)

  if (!key || key === 'manifest.json' || key.includes('..') || key.startsWith('/')) {
    return undefined
  }

  return key
}

export function contentTypeForWidgetFile(fileName: string): string {
  if (fileName.endsWith('.css')) return 'text/css; charset=utf-8'
  if (fileName.endsWith('.js')) return 'text/javascript; charset=utf-8'
  return 'application/octet-stream'
}

export function widgetBlobResponseHeaders(fileName: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Type': contentTypeForWidgetFile(fileName),
    'X-Widget-Source': 'blob',
  }
}
