import { describe, expect, it } from 'vitest'
import { resolveWidgetResourceUrl } from './widget-resource-url'

describe('widget-resource-url', () => {
  it('resolves a relative URL from the same origin', () => {
    const result = resolveWidgetResourceUrl('/widgets/calculator/calculator.js')

    expect(result).toBe(new URL('/widgets/calculator/calculator.js', window.location.href).href)
  })

  it('accepts an absolute HTTPS URL from the same origin', () => {
    const sameOriginUrl = new URL('/widgets/calculator/calculator.js', window.location.origin)

    const result = resolveWidgetResourceUrl(sameOriginUrl.href)

    expect(result).toBe(sameOriginUrl.href)
  })

  it('accepts an absolute HTTP URL from the same origin', () => {
    const sameOriginUrl = new URL('/widgets/calculator/calculator.js', window.location.origin)

    const result = resolveWidgetResourceUrl(sameOriginUrl.href)

    expect(result).toBe(sameOriginUrl.href)
  })

  it('rejects javascript URLs', () => {
    expect(() => resolveWidgetResourceUrl('javascript:alert(1)')).toThrow(
      'Unsupported widget resource protocol: javascript:',
    )
  })

  it('rejects data URLs', () => {
    expect(() => resolveWidgetResourceUrl('data:text/javascript,alert(1)')).toThrow(
      'Unsupported widget resource protocol: data:',
    )
  })

  it('rejects file URLs', () => {
    expect(() => resolveWidgetResourceUrl('file:///etc/passwd')).toThrow(
      'Unsupported widget resource protocol: file:',
    )
  })

  it('rejects external origins that are not authorized', () => {
    expect(() => resolveWidgetResourceUrl('https://untrusted.example.com/widget.js')).toThrow(
      'Widget resource origin is not allowed: https://untrusted.example.com',
    )
  })

  it('rejects malformed URLs', () => {
    expect(() => resolveWidgetResourceUrl('http://[invalid')).toThrow(
      'Invalid widget resource URL: http://[invalid',
    )
  })
  it('accepts an external origin when it is explicitly allowed', () => {
    const externalUrl = 'https://cdn.example.com/widgets/calculator.js'

    const result = resolveWidgetResourceUrl(externalUrl, ['https://cdn.example.com'])

    expect(result).toBe(externalUrl)
  })
  it('rejects an external origin that does not exactly match the allowlist', () => {
    expect(() =>
      resolveWidgetResourceUrl('https://cdn.example.com.evil.com/widgets/calculator.js', [
        'https://cdn.example.com',
      ]),
    ).toThrow('Widget resource origin is not allowed: https://cdn.example.com.evil.com')
  })
})
