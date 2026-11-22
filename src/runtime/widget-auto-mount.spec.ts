import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { autoMountWidgets } from './widget-auto-mount'
import { clearWidgetRegistry, registerWidget } from './widget-registry'
import type { WidgetInstance, WidgetModule } from './widget-contract'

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
    document.body.innerHTML = ''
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
    })

    expect(module.mount).toHaveBeenNthCalledWith(2, expect.any(HTMLElement), {
      config: { initialValue: 100 },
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
})
