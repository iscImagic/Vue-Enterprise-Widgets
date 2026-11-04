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

  const calculatorButton = calculator.locator('button')
  const reactButton = reactWidget.locator('button')

  await expect(calculatorButton).toBeVisible()
  await expect(reactButton).toBeVisible()

  await expect(calculatorButton).toHaveCSS('background-color', 'rgb(37, 99, 235)')

  await expect(reactButton).not.toHaveCSS('background-color', 'rgb(37, 99, 235)')
})

test('unmounts and remounts calculators while preserving styles', async ({ page }) => {
  await page.goto('/widget-demo.html')

  const calculators = page.locator('[data-widget="calculator"]')
  const firstCalculatorButton = calculators.nth(0).locator('button')
  const secondCalculatorButton = calculators.nth(1).locator('button')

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
