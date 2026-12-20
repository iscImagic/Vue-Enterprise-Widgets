import { resolveWidgetResourceUrl } from './widget-resource-url'

const stylesByUrl = new Map<string, Promise<CSSStyleSheet>>()
let resetSheet: CSSStyleSheet | undefined
let documentFontSheet: CSSStyleSheet | undefined

function createStyleSheet(baseUrl?: string): CSSStyleSheet {
  if (!baseUrl) return new CSSStyleSheet()

  try {
    return new CSSStyleSheet({ baseURL: baseUrl })
  } catch {
    return new CSSStyleSheet()
  }
}

function resetStyleSheet(): CSSStyleSheet {
  if (!resetSheet) {
    resetSheet = createStyleSheet()
    resetSheet.replaceSync(':host { color: CanvasText; font: initial; line-height: normal; }')
  }

  return resetSheet
}

function documentFontStyleSheet(): CSSStyleSheet {
  if (!documentFontSheet || !document.adoptedStyleSheets.includes(documentFontSheet)) {
    documentFontSheet = createStyleSheet()
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, documentFontSheet]
  }

  return documentFontSheet
}

function adoptStyleSheet(root: Document | ShadowRoot, sheet: CSSStyleSheet) {
  if (root.adoptedStyleSheets.includes(sheet)) return

  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
}

function isFontFaceRule(rule: CSSRule): boolean {
  return rule.cssText.trimStart().startsWith('@font-face')
}

function absolutizeCssUrls(css: string, baseUrl: string): string {
  return css.replace(/url\(\s*(['"]?)([^'")]+?)\1\s*\)/g, (match, quote: string, value: string) => {
    const resource = value.trim()

    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(resource)) return match

    return `url(${quote}${new URL(resource, baseUrl).href}${quote})`
  })
}

async function createWidgetStyleSheet(css: string, baseUrl: string): Promise<CSSStyleSheet> {
  const source = createStyleSheet(baseUrl)

  await source.replace(absolutizeCssUrls(css, baseUrl))

  const widgetSheet = createStyleSheet()
  const fontSheet = documentFontStyleSheet()

  for (const rule of source.cssRules) {
    const target = isFontFaceRule(rule) ? fontSheet : widgetSheet

    target.insertRule(rule.cssText, target.cssRules.length)
  }

  return widgetSheet
}

async function fetchStyleSheet(
  url: string,
  allowedExternalOrigins: string[],
): Promise<CSSStyleSheet> {
  const resolvedUrl = resolveWidgetResourceUrl(url, allowedExternalOrigins)

  try {
    const response = await fetch(resolvedUrl)

    if (!response.ok) {
      throw new Error(`Failed to load widget stylesheet: ${url}`)
    }

    return await createWidgetStyleSheet(await response.text(), resolvedUrl)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Failed to load widget stylesheet:')) {
      throw error
    }

    throw new Error(`Failed to load widget stylesheet: ${url}`)
  }
}

function loadSharedStyle(url: string, allowedExternalOrigins: string[]): Promise<CSSStyleSheet> {
  resolveWidgetResourceUrl(url, allowedExternalOrigins)

  const existing = stylesByUrl.get(url)

  if (existing) return existing

  const promise = fetchStyleSheet(url, allowedExternalOrigins).catch((error: unknown) => {
    stylesByUrl.delete(url)
    throw error
  })

  stylesByUrl.set(url, promise)

  return promise
}

export async function loadWidgetStyles(
  styles: string[],
  shadowRoot: ShadowRoot,
  allowedExternalOrigins: string[] = [],
): Promise<void> {
  adoptStyleSheet(shadowRoot, resetStyleSheet())

  const sheets = await Promise.all(
    styles.map((url) => loadSharedStyle(url, allowedExternalOrigins)),
  )

  for (const sheet of sheets) {
    adoptStyleSheet(shadowRoot, sheet)
  }
}
