export function resolveWidgetResourceUrl(
  resourceUrl: string,
  allowedExternalOrigins: string[] = [],
): string {
  let url: URL

  try {
    url = new URL(resourceUrl, window.location.href)
  } catch {
    throw new Error(`Invalid widget resource URL: ${resourceUrl}`)
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Unsupported widget resource protocol: ${url.protocol}`)
  }

  const isSameOrigin = url.origin === window.location.origin
  const isAllowedExternalOrigin = allowedExternalOrigins.includes(url.origin)

  if (!isSameOrigin && !isAllowedExternalOrigin) {
    throw new Error(`Widget resource origin is not allowed: ${url.origin}`)
  }

  return url.href
}
