import { expect, test } from '@playwright/test'

test('mounts a widget inside a CMS template and removes it with the block', async ({ page }) => {
  await page.goto('/cms-host.html')

  const widget = page.locator('[data-widget="calculator"]')
  const sum = widget.getByRole('button', { name: 'Sumar' })
  const insert = page.getByRole('button', { name: 'Insertar widget' })

  await expect(page.getByRole('heading', { name: 'Nota publicada' })).toBeVisible()
  await expect(sum).toBeVisible()
  await expect(widget.getByLabel('Primer número')).toHaveValue('2')
  await expect(insert).toHaveCSS('background-color', 'rgb(255, 0, 0)')
  await expect(sum).toHaveCSS('background-color', 'rgb(37, 99, 235)')

  const isolated = await page.evaluate(() => {
    const host = document.querySelector<HTMLElement>('[data-widget="calculator"]')

    if (!host) return null

    return {
      hostColor: getComputedStyle(host).color,
      hostFont: getComputedStyle(host).fontFamily,
      hostLineHeight: getComputedStyle(host).lineHeight,
      bodyColor: getComputedStyle(document.body).color,
      bodyLineHeight: getComputedStyle(document.body).lineHeight,
      app: document.querySelector('#app') !== null,
    }
  })

  expect(isolated?.hostColor).not.toBe(isolated?.bodyColor)
  expect(isolated?.hostFont.toLowerCase()).not.toContain('papyrus')
  expect(isolated?.hostLineHeight).not.toBe(isolated?.bodyLineHeight)
  expect(isolated?.app).toBe(false)

  await widget.getByLabel('Segundo número').fill('3')
  await sum.click()
  await expect(widget.getByText('Resultado: 5')).toBeVisible()

  await page.getByRole('button', { name: 'Quitar widget' }).click()
  await expect(sum).toHaveCount(0)

  await insert.click()
  await expect(sum).toBeVisible()
  await expect(sum).toHaveCSS('background-color', 'rgb(37, 99, 235)')
  await widget.getByLabel('Segundo número').fill('4')
  await sum.click()
  await expect(widget.getByText('Resultado: 6')).toBeVisible()
})
