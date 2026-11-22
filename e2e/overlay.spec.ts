import { expect, test } from '@playwright/test'

test('keeps the modal and the teleported node inside the widget shadow', async ({ page }) => {
  await page.goto('/overlay-demo.html')

  const widget = page.locator('[data-widget="overlay-demo"]')
  const dialogButton = widget.getByRole('button', { name: 'Cerrar modal' })
  const pageButton = page.getByRole('button', { name: 'Acción de la página' })

  await expect(widget.getByRole('button', { name: 'Abrir modal' })).toBeVisible()
  await expect(widget.locator('[data-widget-overlay]')).toContainText('Contenido teletransportado')

  const teleportedToBody = await page.evaluate(
    () => document.body.querySelector('[data-widget-overlay]') !== null,
  )

  expect(teleportedToBody).toBe(false)
  await expect(pageButton).toHaveCSS('background-color', 'rgb(255, 0, 0)')

  await widget.getByRole('button', { name: 'Abrir popover' }).click()
  await expect(widget.getByText('Popover del widget')).toBeVisible()

  const popoverAllowsClicks = await page.evaluate(() => {
    const action = document.querySelector<HTMLButtonElement>('#page-action')
    const before = action?.dataset.clicks

    action?.click()

    return action?.dataset.clicks !== before
  })

  expect(popoverAllowsClicks).toBe(true)

  await widget.getByRole('button', { name: 'Abrir modal' }).click()
  await expect(dialogButton).toBeVisible()
  await expect(dialogButton).toHaveCSS('background-color', 'rgb(21, 128, 61)')

  const modalState = await page.evaluate(() => {
    const host = document.querySelector('#overlay-host')
    const dialog = host?.shadowRoot?.querySelector('dialog')
    const hit = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)

    return {
      modal: dialog?.matches(':modal') === true,
      escaped:
        hit === host || host?.contains(hit) === true || host?.shadowRoot?.contains(hit) === true,
    }
  })

  expect(modalState.modal).toBe(true)
  expect(modalState.escaped).toBe(true)

  const clicksBeforeModal = await page.locator('#page-action').getAttribute('data-clicks')
  const pageButtonBox = await pageButton.boundingBox()

  if (!pageButtonBox) {
    throw new Error('The page button has no box to click.')
  }

  await page.mouse.click(
    pageButtonBox.x + pageButtonBox.width / 2,
    pageButtonBox.y + pageButtonBox.height / 2,
  )
  await expect(page.locator('#page-action')).toHaveAttribute('data-clicks', clicksBeforeModal ?? '')

  await page.evaluate(() => {
    const runtimeWindow = window as Window & { __unmountOverlayDemo?: () => void }

    runtimeWindow.__unmountOverlayDemo?.()
  })

  await expect(widget.getByText('Modal del widget')).toHaveCount(0)
  await expect(widget.getByText('Contenido teletransportado')).toHaveCount(0)
  await expect(widget.locator('[data-widget-overlay]')).toHaveCount(0)

  const released = await page.evaluate(() => ({
    bodyOverflow: document.body.style.overflow,
    dialogInBody: document.body.querySelector('dialog') !== null,
  }))

  expect(released.bodyOverflow).toBe('')
  expect(released.dialogInBody).toBe(false)

  await pageButton.click()
  await expect(page.locator('#page-status')).toHaveText('página pulsada 2')
})
