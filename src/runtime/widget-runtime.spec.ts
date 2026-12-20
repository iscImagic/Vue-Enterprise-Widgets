// Este primer borrador usa vi.resetModules() para aislar los registros entre pruebas. Sin embargo, los imports estáticos y dinámicos mezclados pueden hacer que el registro importado no sea la misma instancia del módulo en todas las pruebas.
// Para evitar esa complejidad innecesaria, te recomiendo usar una versión más sencilla y robusta: agrega una función para limpiar el registro solo para pruebas, o, mejor aún, registra nombres únicos y no reinicies los módulos. Para mantener este paso simple, elimina beforeEach y vi.resetModules() y utiliza nombres únicos en cada prueba.
// Además, elimina los imports dinámicos (await import(...)) y usa los imports estáticos del inicio. Así el archivo será más fácil de mantener.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WidgetInstance, WidgetModule } from './widget-contract'
import { getMountedWidgets, mountWidget } from './widget-runtime'

describe('widget runtime', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('mounts a registered widget inside a Shadow DOM', async () => {
    const mount = vi.fn<WidgetModule['mount']>(() => ({
      unmount: vi.fn<WidgetInstance['unmount']>(),
    }))

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget } = await import('./widget-runtime')

    const module: WidgetModule = { mount }

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-test-widget',
      module,
    })

    const element = document.createElement('div')

    await mountRuntimeWidget('runtime-test-widget', element)

    expect(element.shadowRoot).not.toBeNull()
    expect(mount).toHaveBeenCalledOnce()

    const container = mount.mock.calls[0]![0]

    expect(container).toBeInstanceOf(HTMLElement)
    expect(element.shadowRoot?.contains(container)).toBe(true)
  })

  it('passes an overlay root inside the shadow and removes it when unmount throws', async () => {
    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget } = await import('./widget-runtime')

    const mount = vi.fn<WidgetModule['mount']>(() => ({
      unmount() {
        throw new Error('Unmount failed')
      },
    }))

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-overlay-widget',
      module: { mount },
    })

    const element = document.createElement('div')
    const cleanup = await mountRuntimeWidget('runtime-overlay-widget', element, {
      config: { initialValue: 1 },
    })

    const options = mount.mock.calls[0]?.[1]
    const overlayRoot = options?.overlayRoot

    expect(options?.config).toEqual({ initialValue: 1 })
    expect(overlayRoot).toBeInstanceOf(HTMLElement)
    expect(overlayRoot?.dataset.widgetOverlay).toBe('')
    expect(element.shadowRoot?.contains(overlayRoot ?? null)).toBe(true)
    expect(overlayRoot).not.toBe(mount.mock.calls[0]?.[0])

    expect(() => cleanup()).toThrow('Unmount failed')
    expect(element.shadowRoot?.querySelector('[data-widget-overlay]')).toBeNull()
    expect(element.shadowRoot?.childElementCount).toBe(0)
  })

  it('throws when the widget is not registered', async () => {
    const element = document.createElement('div')

    await expect(mountWidget('missing-widget', element)).rejects.toThrow(
      'Widget "missing-widget" is not registered.',
    )
  })

  it('unmounts a mounted widget when cleanup is called', async () => {
    const unmount = vi.fn<WidgetInstance['unmount']>()
    const mount = vi.fn<WidgetModule['mount']>(() => ({ unmount }))

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-cleanup-widget',
      module: { mount },
    })

    const element = document.createElement('div')
    const cleanup = await mountRuntimeWidget('runtime-cleanup-widget', element)

    expect(getMounted()).toHaveLength(1)

    cleanup()

    expect(unmount).toHaveBeenCalledOnce()
    expect(element.shadowRoot?.querySelector('div')).toBeNull()
    expect(getMounted()).toHaveLength(0)
  })

  it('removes a widget from the registry when it is unmounted', async () => {
    const unmount = vi.fn<WidgetInstance['unmount']>()
    const mount = vi.fn<WidgetModule['mount']>(() => ({ unmount }))

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-removal-widget',
      module: { mount },
    })

    const cleanup = await mountRuntimeWidget(
      'runtime-removal-widget',
      document.createElement('div'),
    )

    expect(getMounted().some((widget) => widget.name === 'runtime-removal-widget')).toBe(true)

    cleanup()

    expect(getMounted().some((widget) => widget.name === 'runtime-removal-widget')).toBe(false)
    expect(unmount).toHaveBeenCalledOnce()
  })

  it('unmounts all currently mounted widgets', async () => {
    const unmountFirst = vi.fn<WidgetInstance['unmount']>()
    const unmountSecond = vi.fn<WidgetInstance['unmount']>()

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, unmountAllWidgets: unmountAll } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-cleanup-first',
      module: { mount: () => ({ unmount: unmountFirst }) },
    })

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-cleanup-second',
      module: { mount: () => ({ unmount: unmountSecond }) },
    })

    await mountRuntimeWidget('runtime-cleanup-first', document.createElement('div'))
    await mountRuntimeWidget('runtime-cleanup-second', document.createElement('div'))

    unmountAll()

    expect(unmountFirst).toHaveBeenCalledOnce()
    expect(unmountSecond).toHaveBeenCalledOnce()
    expect(
      getMountedWidgets().some(
        (widget) =>
          widget.name === 'runtime-cleanup-first' || widget.name === 'runtime-cleanup-second',
      ),
    ).toBe(false)
  })

  it('allows mounting a widget again on the same element after cleanup', async () => {
    const firstUnmount = vi.fn<WidgetInstance['unmount']>()
    const secondUnmount = vi.fn<WidgetInstance['unmount']>()

    const mount = vi
      .fn<WidgetModule['mount']>()
      .mockReturnValueOnce({ unmount: firstUnmount })
      .mockReturnValueOnce({ unmount: secondUnmount })

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-remount-widget',
      module: { mount },
    })

    const element = document.createElement('div')

    const firstCleanup = await mountRuntimeWidget('runtime-remount-widget', element)

    firstCleanup()

    expect(firstUnmount).toHaveBeenCalledOnce()
    expect(getMounted()).toHaveLength(0)

    const secondCleanup = await mountRuntimeWidget('runtime-remount-widget', element)

    expect(mount).toHaveBeenCalledTimes(2)
    expect(getMounted()).toHaveLength(1)

    secondCleanup()

    expect(secondUnmount).toHaveBeenCalledOnce()
    expect(getMounted()).toHaveLength(0)
  })

  it('cleans the element and propagates the error when mounting fails', async () => {
    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-failing-widget',
      module: {
        mount: (element) => {
          element.append(document.createElement('span'))
          throw new Error('Mount failed')
        },
      },
    })

    const element = document.createElement('div')

    await expect(mountRuntimeWidget('runtime-failing-widget', element)).rejects.toThrow(
      'Mount failed',
    )

    expect(element.shadowRoot?.childElementCount).toBe(0)
    expect(getMounted().some((widget) => widget.name === 'runtime-failing-widget')).toBe(false)
  })

  it('removes the instance from the registry when unmount fails', async () => {
    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-failing-unmount',
      module: {
        mount: () => ({
          unmount() {
            throw new Error('Unmount failed')
          },
        }),
      },
    })

    const element = document.createElement('div')
    const cleanup = await mountRuntimeWidget('runtime-failing-unmount', element)

    expect(() => cleanup()).toThrow('Unmount failed')

    expect(getMounted().some((widget) => widget.name === 'runtime-failing-unmount')).toBe(false)

    // El mismo elemento debe poder reutilizarse.
    const secondCleanup = await mountRuntimeWidget('runtime-failing-unmount', element)

    // Evitamos que el segundo desmontaje fallido afecte esta prueba.
    expect(getMounted()).toHaveLength(1)
    expect(() => secondCleanup()).toThrow('Unmount failed')
  })

  it('continues unmounting other widgets when one fails', async () => {
    const { registerWidget: register } = await import('./widget-registry')
    const {
      mountWidget: mountRuntimeWidget,
      getMountedWidgets: getMounted,
      unmountAllWidgets: unmountAll,
    } = await import('./widget-runtime')

    const failingUnmount = vi.fn<WidgetInstance['unmount']>(() => {
      throw new Error('First widget failed')
    })
    const successfulUnmount = vi.fn<WidgetInstance['unmount']>()

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-bulk-failing',
      module: {
        mount: () => ({ unmount: failingUnmount }),
      },
    })

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-bulk-successful',
      module: {
        mount: () => ({ unmount: successfulUnmount }),
      },
    })

    await mountRuntimeWidget('runtime-bulk-failing', document.createElement('div'))
    await mountRuntimeWidget('runtime-bulk-successful', document.createElement('div'))

    expect(() => unmountAll()).toThrow('One or more widgets failed to unmount.')

    expect(failingUnmount).toHaveBeenCalledOnce()
    expect(successfulUnmount).toHaveBeenCalledOnce()

    expect(
      getMounted().some(
        (widget) =>
          widget.name === 'runtime-bulk-failing' || widget.name === 'runtime-bulk-successful',
      ),
    ).toBe(false)
  })

  it('allows mounting a widget on the same element after a mount failure', async () => {
    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-retry-widget',
      module: {
        mount: (element) => {
          element.append(document.createElement('span'))
          throw new Error('First mount failed')
        },
      },
    })

    const element = document.createElement('div')

    await expect(mountRuntimeWidget('runtime-retry-widget', element)).rejects.toThrow(
      'First mount failed',
    )

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-retry-success-widget',
      module: {
        mount: (element) => {
          element.append(document.createElement('span'))
          return { unmount: vi.fn<WidgetInstance['unmount']>() }
        },
      },
    })

    const cleanup = await mountRuntimeWidget('runtime-retry-success-widget', element)

    expect(element.shadowRoot?.querySelector('div')?.childElementCount).toBe(1)
    expect(getMounted().some((widget) => widget.name === 'runtime-retry-success-widget')).toBe(true)

    cleanup()
  })

  it('rejects mounting a widget with an incompatible runtime version', async () => {
    const mount = vi.fn<WidgetModule['mount']>(() => ({
      unmount: vi.fn<WidgetInstance['unmount']>(),
    }))

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget, getMountedWidgets: getMounted } =
      await import('./widget-runtime')

    register({
      name: 'runtime-incompatible-widget',
      version: '1.0.0',
      compatibility: { runtime: '^2.0.0' },
      module: { mount },
    })

    const element = document.createElement('div')

    await expect(mountRuntimeWidget('runtime-incompatible-widget', element)).rejects.toThrow(
      'Widget "runtime-incompatible-widget" requires runtime "^2.0.0"',
    )

    expect(mount).not.toHaveBeenCalled()
    expect(element.shadowRoot).toBeNull()
    expect(getMounted()).toHaveLength(0)
  })

  it('allows mounting a compatible widget after an incompatible attempt', async () => {
    const incompatibleMount = vi.fn<WidgetModule['mount']>(() => ({
      unmount: vi.fn<WidgetInstance['unmount']>(),
    }))

    const compatibleMount = vi.fn<WidgetModule['mount']>(() => ({
      unmount: vi.fn<WidgetInstance['unmount']>(),
    }))

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget } = await import('./widget-runtime')

    register({
      name: 'runtime-incompatible-widget',
      version: '1.0.0',
      compatibility: { runtime: '^2.0.0' },
      module: { mount: incompatibleMount },
    })

    register({
      name: 'runtime-compatible-widget',
      version: '1.0.0',
      compatibility: { runtime: '^1.0.0' },
      module: { mount: compatibleMount },
    })

    const element = document.createElement('div')

    await expect(mountRuntimeWidget('runtime-incompatible-widget', element)).rejects.toThrow(
      'Widget "runtime-incompatible-widget" requires runtime "^2.0.0"',
    )

    const cleanup = await mountRuntimeWidget('runtime-compatible-widget', element)

    expect(incompatibleMount).not.toHaveBeenCalled()
    expect(compatibleMount).toHaveBeenCalledOnce()
    expect(element.shadowRoot).not.toBeNull()

    cleanup()
  })

  it('cleans up the widget when cleanup is called', async () => {
    const element = document.createElement('div')
    const unmount = vi.fn<WidgetInstance['unmount']>()

    const { registerWidget: register } = await import('./widget-registry')
    const { mountWidget: mountRuntimeWidget } = await import('./widget-runtime')

    register({
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      name: 'runtime-dom-cleanup-widget',
      module: {
        mount: (host) => {
          host.append(document.createElement('span'))
          return { unmount }
        },
      },
    })

    const cleanup = await mountRuntimeWidget('runtime-dom-cleanup-widget', element)

    expect(element.shadowRoot?.querySelector('div')?.childElementCount).toBe(1)

    cleanup()

    expect(unmount).toHaveBeenCalledOnce()
    expect(element.shadowRoot?.childElementCount).toBe(0)
  })

  it('passes allowed external origins when loading widget styles', async () => {
    const allowedExternalOrigins = ['https://cdn.example.com']
    const styles = ['https://cdn.example.com/widgets/test.css']

    const loadWidgetStylesMock = vi
      .fn<
        (
          styles: string[],
          shadowRoot: ShadowRoot,
          allowedExternalOrigins?: string[],
        ) => Promise<void>
      >()
      .mockResolvedValue(undefined)

    vi.doMock('./load-widget-styles', () => ({
      loadWidgetStyles: loadWidgetStylesMock,
    }))

    const { registerWidget } = await import('./widget-registry')
    const { mountWidget } = await import('./widget-runtime')

    const mount = vi.fn<WidgetModule['mount']>(() => ({
      unmount: vi.fn<WidgetInstance['unmount']>(),
    }))

    registerWidget({
      name: 'external-test-widget',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: { mount },
      styles,
      allowedExternalOrigins,
    })

    const element = document.createElement('div')

    await mountWidget('external-test-widget', element)

    expect(loadWidgetStylesMock).toHaveBeenCalledWith(
      styles,
      element.shadowRoot,
      allowedExternalOrigins,
    )
  })
})
