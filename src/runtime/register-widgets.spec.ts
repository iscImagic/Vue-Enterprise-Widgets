import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WidgetModule } from './widget-contract'

const { loadWidgetMock, loadWidgetManifestMock, registerWidgetsBatchMock } = vi.hoisted(() => ({
  loadWidgetMock: vi.fn<typeof import('./widget-loader').loadWidget>(),
  loadWidgetManifestMock: vi.fn<typeof import('./load-widget-manifest').loadWidgetManifest>(),
  registerWidgetsBatchMock: vi.fn<typeof import('./widget-registry').registerWidgetsBatch>(),
}))

vi.mock('./widget-loader', () => ({
  loadWidget: loadWidgetMock,
}))

vi.mock('./load-widget-manifest', () => ({
  loadWidgetManifest: loadWidgetManifestMock,
}))

vi.mock('./widget-registry', () => ({
  registerWidgetsBatch: registerWidgetsBatchMock,
}))

import { registerWidgets } from './register-widgets'

describe('registerWidgets', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    loadWidgetManifestMock.mockResolvedValue({
      version: '1.0.0',
      widgets: [
        {
          name: 'calculator',
          version: '1.0.0',
          description: 'Calculadora de suma',
          entry: '/widgets/calculator.js',
          styles: ['/widgets/calculator.css'],
          compatibility: { runtime: '1.0.0' },
        },
      ],
    })
  })

  it('loads all widgets before registering them', async () => {
    const calculatorModule = { mount: vi.fn<WidgetModule['mount']>() }

    loadWidgetMock.mockResolvedValue(calculatorModule)

    await registerWidgets()

    expect(loadWidgetManifestMock).toHaveBeenCalledTimes(1)
    expect(loadWidgetMock).toHaveBeenCalledTimes(1)
    expect(loadWidgetMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'calculator',
        version: '1.0.0',
      }),
      undefined,
    )

    expect(registerWidgetsBatchMock).toHaveBeenCalledTimes(1)
    expect(registerWidgetsBatchMock).toHaveBeenCalledWith([
      {
        name: 'calculator',
        version: '1.0.0',
        description: 'Calculadora de suma',
        module: calculatorModule,
        styles: ['/widgets/calculator.css'],
        compatibility: { runtime: '1.0.0' },
      },
    ])
  })

  it('continues registering widgets when one widget fails to load', async () => {
    const calculatorModule = {
      mount: vi.fn<WidgetModule['mount']>(),
    }

    loadWidgetManifestMock.mockResolvedValue({
      version: '1.0.0',
      widgets: [
        {
          name: 'vanilla-external-widget',
          version: '1.0.0',
          entry: 'http://127.0.0.1:4174/vanilla-widget.js',
          compatibility: { runtime: '1.0.0' },
        },
        {
          name: 'calculator',
          version: '1.0.0',
          description: 'Calculadora de suma',
          entry: '/widgets/calculator.js',
          styles: ['/widgets/calculator.css'],
          compatibility: { runtime: '1.0.0' },
        },
      ],
    })

    loadWidgetMock
      .mockRejectedValueOnce(new Error('Widget origin not allowed'))
      .mockResolvedValueOnce(calculatorModule)

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await registerWidgets()

    expect(loadWidgetMock).toHaveBeenCalledTimes(2)

    expect(registerWidgetsBatchMock).toHaveBeenCalledTimes(1)
    expect(registerWidgetsBatchMock).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'calculator',
        module: calculatorModule,
      }),
    ])

    expect(consoleErrorSpy).toHaveBeenCalledTimes(1)

    consoleErrorSpy.mockRestore()
  })

  it('does not load widgets if loading the manifest fails', async () => {
    loadWidgetManifestMock.mockRejectedValue(new Error('Manifest loading failed'))

    await expect(registerWidgets()).rejects.toThrow('Manifest loading failed')

    expect(loadWidgetMock).not.toHaveBeenCalled()
    expect(registerWidgetsBatchMock).not.toHaveBeenCalled()
  })

  it('loads the manifest from a custom URL', async () => {
    loadWidgetMock.mockResolvedValue({ mount: vi.fn<WidgetModule['mount']>() })

    await registerWidgets('https://example.com/widgets/manifest.json')

    expect(loadWidgetManifestMock).toHaveBeenCalledWith('https://example.com/widgets/manifest.json')
  })

  it('uses the default manifest URL when no URL is provided', async () => {
    loadWidgetMock.mockResolvedValue({ mount: vi.fn<WidgetModule['mount']>() })

    await registerWidgets()

    expect(loadWidgetManifestMock).toHaveBeenCalledWith(undefined)
  })
  it('passes allowed external origins to the widget loader', async () => {
    const config = {
      allowedExternalOrigins: ['https://cdn.example.com', 'https://widgets.company.com'],
    }

    await registerWidgets(undefined, config)

    expect(loadWidgetMock).toHaveBeenCalledWith(expect.any(Object), config.allowedExternalOrigins)
  })
})
