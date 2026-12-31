import { getStore } from '@netlify/blobs'

const WIDGET_BLOB_STORE = 'widget-releases'

function blobKeyFromWidgetPath(pathname: string): string | undefined {
  if (!pathname.startsWith('/widgets/')) return undefined

  const key = pathname.slice('/widgets/'.length)

  if (!key || key === 'manifest.json' || key.includes('..') || key.startsWith('/')) {
    return undefined
  }

  return key
}

function contentTypeForWidgetFile(fileName: string): string {
  if (fileName.endsWith('.css')) return 'text/css; charset=utf-8'
  if (fileName.endsWith('.js')) return 'text/javascript; charset=utf-8'
  return 'application/octet-stream'
}

function widgetBlobResponseHeaders(fileName: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Type': contentTypeForWidgetFile(fileName),
    'X-Widget-Source': 'blob',
  }
}

export default async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      },
    })
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed.', { status: 405 })
  }

  const key = blobKeyFromWidgetPath(new URL(request.url).pathname)

  if (!key) return

  const store = getStore(WIDGET_BLOB_STORE)
  const body = await store.get(key, { type: 'arrayBuffer' })

  if (!body) return

  const fileName = key.split('/').at(-1) ?? key
  const headers = widgetBlobResponseHeaders(fileName)

  return new Response(request.method === 'HEAD' ? null : body, {
    status: 200,
    headers,
  })
}

export const config = {
  path: '/widgets/*',
}
