import { describe, expect, it } from 'vitest'
import {
  publishWidgetManifest,
  publishedResourceUrl,
  readLocalReleaseEnv,
  RELEASE_CORS_HEADERS,
  RELEASE_NETLIFY_TOML,
  resolveReleaseBaseUrl,
  type WidgetManifest,
} from './publish-widget-manifest'

const manifest: WidgetManifest = {
  version: '1.0.0',
  widgets: [
    {
      name: 'calculator',
      version: '1.1.0',
      entry: '/widgets/calculator/1.1.0/calculator.js',
      styles: ['/widgets/calculator/1.1.0/calculator.css'],
      compatibility: { runtime: '^1.0.0' },
    },
    {
      name: 'vanilla-external-widget',
      version: '1.0.0',
      entry: 'http://127.0.0.1:4174/vanilla-widget.js',
      compatibility: { runtime: '1.0.0' },
    },
  ],
}

describe('publishWidgetManifest', () => {
  it('turns same-origin paths into absolute URLs for the selected environment', () => {
    const published = publishWidgetManifest(manifest, 'https://widgets.example.com')

    expect(published.widgets[0]).toMatchObject({
      entry: 'https://widgets.example.com/widgets/calculator/1.1.0/calculator.js',
      styles: ['https://widgets.example.com/widgets/calculator/1.1.0/calculator.css'],
    })
    expect(published.widgets[1]?.entry).toBe('http://127.0.0.1:4174/vanilla-widget.js')
  })

  it('reads the base URL from the environment or an explicit option', () => {
    expect(resolveReleaseBaseUrl(undefined, 'https://widgets.example.com')).toBe(
      'https://widgets.example.com',
    )
    expect(resolveReleaseBaseUrl('https://example.com', 'https://widgets.example.com')).toBe(
      'https://example.com',
    )
  })

  it('rejects a missing base URL', () => {
    expect(() => resolveReleaseBaseUrl(undefined, undefined)).toThrow(
      'Set NETLIFY_BASE_URL or pass --base <url>.',
    )
  })

  it('reads only NETLIFY_BASE_URL from the local release file', () => {
    expect(
      readLocalReleaseEnv('# local\nNETLIFY_BASE_URL=https://widgets.example.com\nOTHER=ignored\n'),
    ).toBe('https://widgets.example.com')
  })

  it('rejects a base URL without an http protocol', () => {
    expect(() => publishedResourceUrl('/widgets/calculator.js', 'file:///tmp')).toThrow(
      'Release base URL must use http or https: file:///tmp',
    )
  })

  it('allows a CMS on another origin to read the published runtime and widgets', () => {
    expect(RELEASE_CORS_HEADERS).toContain('Access-Control-Allow-Origin: *')
  })

  it('serves versioned widget files from the blob edge function', () => {
    expect(RELEASE_NETLIFY_TOML).toContain('path = "/widgets/*"')
    expect(RELEASE_NETLIFY_TOML).toContain('function = "widget-blobs"')
  })
})
