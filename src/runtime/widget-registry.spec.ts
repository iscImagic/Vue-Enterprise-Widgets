import { beforeEach, describe, expect, it } from 'vitest'
import {
  getRegisteredWidgets,
  getWidgetDefinition,
  registerWidget,
  registerWidgetsBatch,
  clearWidgetRegistry,
} from './widget-registry'
import type { WidgetModule } from './widget-contract'

describe('widget registry', () => {
  const mockWidgetModule: WidgetModule = {
    mount() {
      return {
        unmount() {},
      }
    },
  }
  beforeEach(() => {
    clearWidgetRegistry()
  })
  it('registers and retrieves a widget', () => {
    registerWidget({
      name: 'test-calculator',
      description: 'Test calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: mockWidgetModule,
    })

    expect(getWidgetDefinition('test-calculator')).toEqual({
      name: 'test-calculator',
      description: 'Test calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: mockWidgetModule,
    })
  })

  it('returns undefined for an unknown widget', () => {
    expect(getWidgetDefinition('unknown-widget')).toBeUndefined()
  })

  it('rejects duplicate widget names', () => {
    registerWidget({
      name: 'test-duplicate',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: mockWidgetModule,
    })

    expect(() => {
      registerWidget({
        name: 'test-duplicate',
        version: '1.0.0',
        compatibility: { runtime: '1.0.0' },
        module: mockWidgetModule,
      })
    }).toThrow('Widget "test-duplicate" version "1.0.0" is already registered.')
  })

  it('lists registered widgets', () => {
    registerWidget({
      name: 'test-list-widget',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: mockWidgetModule,
    })

    expect(getRegisteredWidgets().some((widget) => widget.name === 'test-list-widget')).toBe(true)
  })

  it('registers a batch of widgets', () => {
    registerWidgetsBatch([
      {
        name: 'calculator',
        description: 'Calculadora de suma',
        version: '1.0.0',
        compatibility: { runtime: '1.0.0' },
        module: mockWidgetModule,
      },
      {
        name: 'contact',
        description: 'Formulario de contacto',
        version: '1.0.0',
        compatibility: { runtime: '1.0.0' },
        module: mockWidgetModule,
      },
    ])

    expect(getRegisteredWidgets().map((widget) => widget.name)).toEqual(['calculator', 'contact'])
  })

  it('does not register any widget when a batch contains a duplicate', () => {
    const initialWidgets = getRegisteredWidgets()

    expect(() =>
      registerWidgetsBatch([
        {
          name: 'calculator',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
        {
          name: 'calculator',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
      ]),
    ).toThrow('Widget "calculator" version "1.0.0" is duplicated in the batch.')

    expect(getRegisteredWidgets()).toEqual(initialWidgets)
  })

  it('does not register a batch if a widget name already exists', () => {
    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: mockWidgetModule,
    })

    expect(() =>
      registerWidgetsBatch([
        {
          name: 'contact',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
        {
          name: 'calculator',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
      ]),
    ).toThrow('Widget "calculator" version "1.0.0" is already registered.')

    expect(getRegisteredWidgets().map((widget) => widget.name)).toEqual(['calculator'])
  })

  it('rejects widget names that contain only whitespace', () => {
    expect(() => {
      registerWidget({
        name: '   ',
        version: '1.0.0',
        compatibility: { runtime: '1.0.0' },
        module: mockWidgetModule,
      })
    }).toThrow('Widget name cannot be empty.')
  })

  it('rejects empty names in a batch without registering any widget', () => {
    expect(() => {
      registerWidgetsBatch([
        {
          name: 'valid-widget',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
        {
          name: '   ',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
      ])
    }).toThrow('Widget name cannot be empty.')

    expect(getRegisteredWidgets()).toEqual([])
  })

  it('rejects widget names with surrounding whitespace', () => {
    registerWidget({
      name: 'calculator',
      version: '1.0.0',
      compatibility: { runtime: '1.0.0' },
      module: mockWidgetModule,
    })

    expect(() => {
      registerWidget({
        name: ' calculator ',
        version: '1.0.0',
        compatibility: { runtime: '1.0.0' },
        module: mockWidgetModule,
      })
    }).toThrow('Widget "calculator" version "1.0.0" is already registered.')
  })

  it('rejects duplicate names with surrounding whitespace in a batch', () => {
    expect(() => {
      registerWidgetsBatch([
        {
          name: 'calculator',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
        {
          name: ' calculator ',
          version: '1.0.0',
          compatibility: { runtime: '1.0.0' },
          module: mockWidgetModule,
        },
      ])
    }).toThrow('Widget "calculator" version "1.0.0" is duplicated in the batch.')

    expect(getRegisteredWidgets()).toEqual([])
  })

  it('keeps two versions and returns the highest compatible one', () => {
    registerWidget({
      name: 'calculator',
      version: '1.1.0',
      compatibility: { runtime: '^1.0.0' },
      module: mockWidgetModule,
    })

    registerWidget({
      name: 'calculator',
      version: '2.0.0',
      compatibility: { runtime: '^2.0.0' },
      module: mockWidgetModule,
    })

    registerWidget({
      name: 'calculator',
      version: '1.2.0',
      compatibility: { runtime: '^1.0.0' },
      module: mockWidgetModule,
    })

    expect(getWidgetDefinition('calculator')?.version).toBe('1.2.0')
    expect(getWidgetDefinition('calculator', '2.0.0')?.version).toBe('2.0.0')
    expect(getWidgetDefinition('calculator', '9.9.9')).toBeUndefined()
  })
})
