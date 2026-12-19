import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { autoMountWidgets, stopObservingWidgetMounts } from './widget-auto-mount'
import { loadWidgetStyles } from './load-widget-styles'
import { clearWidgetRegistry, registerWidget } from './widget-registry'
import { unmountAllWidgets } from './widget-runtime'
import type { WidgetInstance, WidgetModule } from './widget-contract'

vi.mock('./load-widget-styles', () => ({
  loadWidgetStyles: vi.fn<typeof loadWidgetStyles>(() => Promise.resolve()),
}))

function createWidget(): WidgetModule {
  return {
    mount: vi.fn<WidgetModule['mount']>(() => ({
      unmount: vi.fn<WidgetInstance['unmount']>(),
    })),
  }
}

describe('autoMountWidgets', () => {
  beforeEach(() => {
    clearWidgetRegistry()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    stopObservingWidgetMounts()
    unmountAllWidgets()
    document.documentElement.lang = ''
    document.documentElement.dir = ''
    document.documentElement.removeAttribute('nonce')
    document.body.innerHTML = ''
    vi.mocked(loadWidgetStyles).mockReset()
    vi.mocked(loadWidgetStyles).mockImplementation(() => Promise.resolve())
  })

  it('mounts every element with data-widget', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = `
      <div data-widget="calculator" data-initial-value="10"></div>
      <div data-widget="calculator" data-initial-value="100"></div>
    `

    const cleanups = await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledTimes(2)
    expect(cleanups).toHaveLength(2)

    expect(module.mount).toHaveBeenNthCalledWith(1, expect.any(HTMLElement), {
      config: { initialValue: 10 },
      overlayRoot: expect.any(HTMLElement),
    })

    expect(module.mount).toHaveBeenNthCalledWith(2, expect.any(HTMLElement), {
      config: { initialValue: 100 },
      overlayRoot: expect.any(HTMLElement),
    })
  })

  it('continues mounting widgets when an element references an unregistered widget', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = `
    <div data-widget="vanilla-external-widget"></div>
    <div data-widget="calculator"></div>
  `

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cleanups = await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledTimes(1)
    expect(cleanups).toHaveLength(1)

    expect(consoleErrorSpy).toHaveBeenCalledTimes(1)
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to mount widget "vanilla-external-widget":',
      expect.any(Error),
    )

    consoleErrorSpy.mockRestore()
  })

  it('ignores elements without a widget name', async () => {
    document.body.innerHTML = '<div data-widget=""></div>'

    await expect(autoMountWidgets()).resolves.toEqual([])
  })

  it('uses JSON configuration from data-widget-config', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = `
      <div
        data-widget="calculator"
        data-widget-config='{"initialValue":25,"theme":"dark"}'
      ></div>
    `

    await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledWith(expect.any(HTMLElement), {
      config: {
        initialValue: 25,
        theme: 'dark',
      },
      overlayRoot: expect.any(HTMLElement),
    })
  })

  it('skips widgets with invalid JSON and continues mounting others', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = `
    <div data-widget="calculator" data-widget-config="{invalid}"></div>
    <div data-widget="calculator"></div>
  `

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cleanups = await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledTimes(1)
    expect(cleanups).toHaveLength(1)
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1)

    consoleErrorSpy.mockRestore()
  })

  it('skips widgets with non-object JSON configuration and continues mounting others', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = `
    <div data-widget="calculator" data-widget-config="[1,2,3]"></div>
    <div data-widget="calculator"></div>
  `

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cleanups = await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledTimes(1)
    expect(cleanups).toHaveLength(1)
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1)

    consoleErrorSpy.mockRestore()
  })

  it('mounts a widget added inside the observed root', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    await autoMountWidgets()

    const element = document.createElement('div')

    element.dataset.widget = 'calculator'
    element.dataset.widgetConfig = '{"initialValue":7}'
    document.body.append(element)

    await vi.waitFor(() => expect(module.mount).toHaveBeenCalledOnce())

    const container = vi.mocked(module.mount).mock.calls[0]?.[0]

    expect(element.shadowRoot?.contains(container as Node)).toBe(true)
    expect(module.mount).toHaveBeenCalledWith(expect.any(HTMLElement), {
      config: { initialValue: 7 },
      overlayRoot: expect.any(HTMLElement),
    })
  })

  it('unmounts a widget when its host is removed', async () => {
    const unmount = vi.fn<WidgetInstance['unmount']>()
    const module: WidgetModule = {
      mount: vi.fn<WidgetModule['mount']>(() => ({ unmount })),
    }

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = '<section><div data-widget="calculator"></div></section>'

    await autoMountWidgets()

    document.querySelector('section')?.remove()

    await vi.waitFor(() => expect(unmount).toHaveBeenCalledOnce())
  })

  it('does not mount an element again on a second scan', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = '<div data-widget="calculator"></div>'

    const firstCleanups = await autoMountWidgets()
    const secondCleanups = await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledOnce()
    expect(firstCleanups).toHaveLength(1)
    expect(secondCleanups).toEqual([])
  })

  it('keeps a widget unmounted after explicit cleanup while its host stays', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML = '<div data-widget="calculator"></div>'

    const [cleanup] = await autoMountWidgets()

    cleanup?.()

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(module.mount).toHaveBeenCalledOnce()
  })

  it('releases a widget removed before its mount finishes', async () => {
    const unmount = vi.fn<WidgetInstance['unmount']>()
    const module: WidgetModule = {
      mount: vi.fn<WidgetModule['mount']>(() => ({ unmount })),
    }

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    let releaseStyles: () => void = () => {}

    vi.mocked(loadWidgetStyles).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseStyles = () => resolve()
        }),
    )

    document.body.innerHTML = '<div data-widget="calculator"></div>'

    const pending = autoMountWidgets()
    const host = document.querySelector<HTMLElement>('[data-widget]')

    await vi.waitFor(() => expect(loadWidgetStyles).toHaveBeenCalled())

    host?.remove()
    releaseStyles()

    await pending

    expect(module.mount).toHaveBeenCalledOnce()
    expect(unmount).toHaveBeenCalledOnce()
  })

  it('passes locale, direction, and nonce from the host', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.documentElement.lang = 'fr'
    document.documentElement.dir = 'rtl'
    document.documentElement.setAttribute('nonce', 'document-nonce')
    document.body.innerHTML =
      '<div data-widget="calculator" lang="es" dir="ltr" nonce="host-nonce"></div>'

    await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledWith(expect.any(HTMLElement), {
      config: {},
      locale: 'es',
      dir: 'ltr',
      nonce: 'host-nonce',
      overlayRoot: expect.any(HTMLElement),
    })
  })

  it('reads locale, direction, and nonce from the document when the host omits them', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.documentElement.lang = 'fr'
    document.documentElement.dir = 'rtl'
    document.documentElement.setAttribute('nonce', 'document-nonce')
    document.body.innerHTML = '<div data-widget="calculator"></div>'

    await autoMountWidgets()

    expect(module.mount).toHaveBeenCalledWith(expect.any(HTMLElement), {
      config: {},
      locale: 'fr',
      dir: 'rtl',
      nonce: 'document-nonce',
      overlayRoot: expect.any(HTMLElement),
    })
  })

  it('updates a mounted widget when its host attributes change', async () => {
    const update = vi.fn<NonNullable<WidgetInstance['update']>>()
    const module: WidgetModule = {
      mount: vi.fn<WidgetModule['mount']>(() => ({
        update,
        unmount: vi.fn<WidgetInstance['unmount']>(),
      })),
    }

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML =
      '<div data-widget="calculator" data-widget-config=\'{"initialValue":1}\' lang="es"></div>'

    await autoMountWidgets()

    const host = document.querySelector<HTMLElement>('[data-widget]')

    host?.setAttribute('data-widget-config', '{"initialValue":9}')
    host?.setAttribute('lang', 'en')

    await vi.waitFor(() => {
      expect(update).toHaveBeenCalled()
      expect(update.mock.calls.at(-1)?.[0]).toMatchObject({
        config: { initialValue: 9 },
        locale: 'en',
      })
    })
    expect(module.mount).toHaveBeenCalledOnce()
  })

  it('keeps a widget mounted when it does not implement update', async () => {
    const module = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module,
    })

    document.body.innerHTML =
      '<div data-widget="calculator" data-widget-config=\'{"initialValue":1}\'></div>'

    await autoMountWidgets()

    document
      .querySelector<HTMLElement>('[data-widget]')
      ?.setAttribute('data-widget-config', '{"initialValue":4}')

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(module.mount).toHaveBeenCalledOnce()
  })

  it('mounts the requested version and the highest compatible version', async () => {
    const older = createWidget()
    const newer = createWidget()
    const incompatible = createWidget()

    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '^1.0.0' },
      module: older,
    })

    registerWidget({
      name: 'calculator',
      version: '1.2.0',
      compatibility: { runtime: '^1.0.0' },
      module: newer,
    })

    registerWidget({
      name: 'calculator',
      version: '2.0.0',
      compatibility: { runtime: '^2.0.0' },
      module: incompatible,
    })

    document.body.innerHTML = `
      <div id="latest" data-widget="calculator"></div>
      <div id="pinned" data-widget="calculator" data-widget-version="1.0.0"></div>
      <div id="missing" data-widget="calculator" data-widget-version="9.9.9"></div>
    `

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cleanups = await autoMountWidgets()

    expect(newer.mount).toHaveBeenCalledOnce()
    expect(older.mount).toHaveBeenCalledOnce()
    expect(incompatible.mount).not.toHaveBeenCalled()
    expect(cleanups).toHaveLength(2)
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to mount widget "calculator":',
      expect.objectContaining({
        message: 'Widget "calculator" version "9.9.9" is not registered.',
      }),
    )

    consoleErrorSpy.mockRestore()
  })
})
