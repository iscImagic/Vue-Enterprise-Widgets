import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadWidgetStyles } from './load-widget-styles'

const fetchMock = vi.fn<typeof fetch>()

function createShadowRoot(): ShadowRoot {
  const host = document.createElement('div')

  document.body.appendChild(host)

  return host.attachShadow({ mode: 'open' })
}

function cssResponse(css: string, status = 200): Response {
  return new Response(css, { status, headers: { 'Content-Type': 'text/css' } })
}

describe('load-widget-styles', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    document.adoptedStyleSheets = []
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(() => Promise.resolve(cssResponse('.widget { color: red; }')))
  })

  it('adopts one shared stylesheet and the inherited-style reset', async () => {
    const shadowRoot = createShadowRoot()

    await loadWidgetStyles(['/widgets/contact-form.css'], shadowRoot)

    expect(shadowRoot.querySelector('link')).toBeNull()
    expect(shadowRoot.adoptedStyleSheets).toHaveLength(2)
    const reset = shadowRoot.adoptedStyleSheets[0]?.cssRules[0]?.cssText ?? ''

    expect(reset.toLowerCase()).toContain('color: canvastext')
    expect(reset).toContain('font: initial')
    expect(shadowRoot.adoptedStyleSheets[1]?.cssRules[0]?.cssText).toContain('color: red')
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('shares one stylesheet between shadow roots', async () => {
    const first = createShadowRoot()
    const second = createShadowRoot()

    await loadWidgetStyles(['/widgets/shared-styles.css'], first)
    await loadWidgetStyles(['/widgets/shared-styles.css'], second)

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(first.adoptedStyleSheets[1]).toBe(second.adoptedStyleSheets[1])
  })

  it('loads multiple stylesheets', async () => {
    const shadowRoot = createShadowRoot()

    fetchMock
      .mockResolvedValueOnce(cssResponse('.a { color: red; }'))
      .mockResolvedValueOnce(cssResponse('.b { color: blue; }'))

    await loadWidgetStyles(
      ['/widgets/multiple-test-a.css', '/widgets/multiple-test-b.css'],
      shadowRoot,
    )

    expect(shadowRoot.adoptedStyleSheets).toHaveLength(3)
    expect(shadowRoot.adoptedStyleSheets[1]?.cssRules[0]?.cssText).toContain('color: red')
    expect(shadowRoot.adoptedStyleSheets[2]?.cssRules[0]?.cssText).toContain('color: blue')
  })

  it('moves font-face rules to the document and resolves relative urls', async () => {
    const shadowRoot = createShadowRoot()

    fetchMock.mockResolvedValueOnce(
      cssResponse(`
        @font-face { font-family: Brand; src: url("brand.woff2"); }
        .icon { background: url(icon.png); }
      `),
    )

    await loadWidgetStyles(['/widgets/brand.css'], shadowRoot)

    const widgetCss = [...shadowRoot.adoptedStyleSheets[1]!.cssRules]
      .map((rule) => rule.cssText)
      .join('\n')
    const documentCss = [...document.adoptedStyleSheets[0]!.cssRules]
      .map((rule) => rule.cssText)
      .join('\n')
    const iconUrl = new URL('/widgets/icon.png', window.location.href).href

    expect(widgetCss).not.toContain('@font-face')
    expect(widgetCss).toContain(iconUrl)
    expect(documentCss).toContain('@font-face')
    expect(documentCss).not.toContain('.icon')
  })

  it('does not adopt the same stylesheet twice', async () => {
    const shadowRoot = createShadowRoot()

    await loadWidgetStyles(['/widgets/once.css'], shadowRoot)
    await loadWidgetStyles(['/widgets/once.css'], shadowRoot)

    expect(shadowRoot.adoptedStyleSheets).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('rejects when a stylesheet fails to load', async () => {
    const shadowRoot = createShadowRoot()

    fetchMock.mockResolvedValueOnce(cssResponse('', 404))

    await expect(loadWidgetStyles(['/widgets/failing-test.css'], shadowRoot)).rejects.toThrow(
      'Failed to load widget stylesheet: /widgets/failing-test.css',
    )
  })

  it('allows retrying a stylesheet after a loading error', async () => {
    const shadowRoot = createShadowRoot()
    const url = '/widgets/retry-test.css'

    fetchMock.mockResolvedValueOnce(cssResponse('', 500))

    await expect(loadWidgetStyles([url], shadowRoot)).rejects.toThrow(
      `Failed to load widget stylesheet: ${url}`,
    )

    fetchMock.mockResolvedValueOnce(cssResponse('.ready { color: green; }'))

    await expect(loadWidgetStyles([url], shadowRoot)).resolves.toBeUndefined()
    expect(shadowRoot.adoptedStyleSheets[1]?.cssRules[0]?.cssText).toContain('color: green')
  })

  it('loads an external stylesheet from an allowed origin', async () => {
    const shadowRoot = document.createElement('div').attachShadow({ mode: 'open' })
    const externalUrl = 'https://cdn.example.com/widgets/contact-form.css'

    await loadWidgetStyles([externalUrl], shadowRoot, ['https://cdn.example.com'])

    expect(fetchMock).toHaveBeenCalledWith(externalUrl)
  })

  it('rejects an external stylesheet from an origin that is not allowed', async () => {
    const shadowRoot = createShadowRoot()

    await expect(
      loadWidgetStyles(['https://cdn.example.com/widgets/contact-form.css'], shadowRoot),
    ).rejects.toThrow('Widget resource origin is not allowed: https://cdn.example.com')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
