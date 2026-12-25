import { test, expect } from '@playwright/test'

test('loads all widgets in the demo', async ({ page }) => {
  await page.goto('/widget-demo.html')

  await expect(page.getByRole('heading', { name: 'Demo de widgets externos' })).toBeVisible()

  await expect(page.locator('[data-widget="calculator"]')).toHaveCount(2)
  await expect(page.locator('[data-widget="contact-form"]')).toHaveCount(1)
  await expect(page.locator('[data-widget="external-contact-widget"]')).toHaveCount(1)
  await expect(page.locator('[data-widget="external-react-widget"]')).toHaveCount(1)

  await expect(page.locator('[data-widget="calculator"]')).toHaveCount(2)
})

test('keeps widget styles isolated from global styles', async ({ page }) => {
  await page.goto('/widget-demo.html')

  const calculator = page.locator('[data-widget="calculator"]').first()
  const reactWidget = page.locator('[data-widget="external-react-widget"]')

  const calculatorButton = calculator.getByRole('button', { name: 'Sumar' })
  const reactButton = reactWidget.locator('button')

  await expect(calculatorButton).toBeVisible()
  await expect(reactButton).toBeVisible()

  await expect(calculatorButton).toHaveCSS('background-color', 'rgb(37, 99, 235)')

  await expect(reactButton).not.toHaveCSS('background-color', 'rgb(37, 99, 235)')
})

test('unmounts and remounts calculators while preserving styles', async ({ page }) => {
  await page.goto('/widget-demo.html')

  const calculators = page.locator('[data-widget="calculator"]')
  const firstCalculatorButton = calculators.nth(0).getByRole('button', { name: 'Sumar' })
  const secondCalculatorButton = calculators.nth(1).getByRole('button', { name: 'Sumar' })

  // Verify initial state
  await expect(firstCalculatorButton).toBeVisible()
  await expect(secondCalculatorButton).toBeVisible()

  // Unmount calculators
  await page.getByRole('button', { name: 'Desmontar calculadoras' }).click()

  await expect(firstCalculatorButton).toHaveCount(0)
  await expect(secondCalculatorButton).toHaveCount(0)

  // Remount calculators
  await page.getByRole('button', { name: 'Volver a montar calculadoras' }).click()

  await expect(firstCalculatorButton).toBeVisible()
  await expect(secondCalculatorButton).toBeVisible()

  // Verify CSS styles are still loaded
  await expect(firstCalculatorButton).toHaveCSS('background-color', 'rgb(37, 99, 235)')
})

test('resets inherited text styles and places font faces on the document', async ({ page }) => {
  await page.goto('/widget-demo.html')
  await expect(page.locator('#calculator-1').getByRole('button', { name: 'Sumar' })).toBeVisible()

  const result = await page.evaluate(async () => {
    document.body.style.color = 'rgb(255, 0, 0)'
    document.body.style.fontFamily = 'Papyrus, fantasy'
    document.body.style.lineHeight = '4'

    const first = document.querySelector<HTMLElement>('#calculator-1')
    const second = document.querySelector<HTMLElement>('#calculator-2')

    if (!first?.shadowRoot || !second?.shadowRoot) {
      throw new Error('Calculators did not mount.')
    }

    const button = first.shadowRoot.querySelector('button')
    const section = first.shadowRoot.querySelector('section')

    if (!button || !section) {
      throw new Error('Calculator content did not render.')
    }

    const styles = await import('/src/runtime/load-widget-styles.ts')
    const originalFetch = window.fetch

    window.fetch = () =>
      Promise.resolve(
        new Response(
          '@font-face { font-family: Brand; src: url("brand.woff2"); }\n.icon { background: url(icon.png); }',
          { status: 200, headers: { 'Content-Type': 'text/css' } },
        ),
      )

    const probe = document.createElement('div')

    document.body.append(probe)

    const shadow = probe.attachShadow({ mode: 'open' })

    await styles.loadWidgetStyles(['/widgets/font-probe.css'], shadow)
    window.fetch = originalFetch

    const widgetCss = [...shadow.adoptedStyleSheets]
      .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
      .join('\n')
    const documentCss = [...document.adoptedStyleSheets]
      .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
      .join('\n')

    probe.remove()

    return {
      hostColor: getComputedStyle(first).color,
      hostFont: getComputedStyle(first).fontFamily,
      hostLineHeight: getComputedStyle(first).lineHeight,
      bodyLineHeight: getComputedStyle(document.body).lineHeight,
      buttonBackground: getComputedStyle(button).backgroundColor,
      sectionFont: getComputedStyle(section).fontFamily,
      links: first.shadowRoot.querySelectorAll('link').length,
      shared: first.shadowRoot.adoptedStyleSheets[1] === second.shadowRoot.adoptedStyleSheets[1],
      widgetHasFontFace: widgetCss.includes('@font-face'),
      widgetHasIcon: widgetCss.includes('/widgets/icon.png'),
      documentHasFontFile: documentCss.includes('/widgets/brand.woff2'),
    }
  })

  expect(result.hostColor).not.toBe('rgb(255, 0, 0)')
  expect(result.hostFont.toLowerCase()).not.toContain('papyrus')
  expect(result.hostLineHeight).not.toBe(result.bodyLineHeight)
  expect(result.buttonBackground).toBe('rgb(37, 99, 235)')
  expect(result.sectionFont).toContain('Arial')
  expect(result.links).toBe(0)
  expect(result.shared).toBe(true)
  expect(result.widgetHasFontFace).toBe(false)
  expect(result.widgetHasIcon).toBe(true)
  expect(result.documentHasFontFile).toBe(true)
})
