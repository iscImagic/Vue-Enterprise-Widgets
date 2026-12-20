import { describe, expect, it } from 'vitest'
import type { WidgetManifest } from './widget-manifest'
import { validateWidgetManifest } from './validate-widget-manifest'

describe('validateWidgetManifest', () => {
  it('accepts a valid manifest', () => {
    const manifest: WidgetManifest = {
      version: '1.0.0',
      widgets: [
        {
          name: 'calculator',
          version: '1.0.0',
          entry: '/widgets/calculator.js',
          compatibility: { runtime: '1.0.0' },
        },
      ],
    }

    expect(() => validateWidgetManifest(manifest)).not.toThrow()
  })

  it('rejects an empty version', () => {
    const manifest: WidgetManifest = {
      version: ' ',
      widgets: [],
    }

    expect(() => validateWidgetManifest(manifest)).toThrow(
      'Widget manifest version must be a valid SemVer version.',
    )
  })

  it('rejects an empty widget name', () => {
    const manifest: WidgetManifest = {
      version: '1.0.0',
      widgets: [
        {
          name: ' ',
          version: '1.0.0',
          entry: '/widgets/calculator.js',
          compatibility: { runtime: '1.0.0' },
        },
      ],
    }

    expect(() => validateWidgetManifest(manifest)).toThrow('Widget name cannot be empty.')
  })

  it('rejects an empty entry', () => {
    const manifest: WidgetManifest = {
      version: '1.0.0',
      widgets: [
        {
          name: 'calculator',
          version: '1.0.0',
          entry: ' ',
          compatibility: { runtime: '1.0.0' },
        },
      ],
    }

    expect(() => validateWidgetManifest(manifest)).toThrow(
      'Widget "calculator" must define an entry.',
    )
  })

  it('rejects duplicate widget names', () => {
    const manifest: WidgetManifest = {
      version: '1.0.0',
      widgets: [
        {
          name: 'calculator',
          version: '1.0.0',
          entry: '/widgets/calculator.js',
          compatibility: { runtime: '1.0.0' },
        },
        {
          name: 'calculator',
          version: '1.0.0',
          entry: '/widgets/calculator-v2.js',
          compatibility: { runtime: '1.0.0' },
        },
      ],
    }

    expect(() => validateWidgetManifest(manifest)).toThrow(
      'Duplicate widget "calculator" version "1.0.0" in manifest.',
    )
  })

  it('accepts two versions of the same widget', () => {
    const manifest: WidgetManifest = {
      version: '1.0.0',
      widgets: [
        {
          name: 'calculator',
          version: '1.1.0',
          entry: '/widgets/calculator/1.1.0/calculator.js',
          compatibility: { runtime: '^1.0.0' },
        },
        {
          name: 'calculator',
          version: '1.2.0',
          entry: '/widgets/calculator/1.2.0/calculator.js',
          compatibility: { runtime: '^1.0.0' },
        },
      ],
    }

    expect(() => validateWidgetManifest(manifest)).not.toThrow()
  })

  it('rejects a widget without a runtime compatibility range', () => {
    expect(() =>
      validateWidgetManifest({
        version: '1.0.0',
        widgets: [
          {
            name: 'calculator',
            version: '1.0.0',
            entry: '/widgets/calculator.js',
          },
        ],
      } as never),
    ).toThrow('Widget "calculator" must define a valid SemVer runtime compatibility range.')
  })

  it('rejects a widget with an invalid runtime compatibility range', () => {
    expect(() =>
      validateWidgetManifest({
        version: '1.0.0',
        widgets: [
          {
            name: 'calculator',
            version: '1.0.0',
            entry: '/widgets/calculator.js',
            compatibility: { runtime: 'latest' },
          },
        ],
      } as never),
    ).toThrow('Widget "calculator" must define a valid SemVer runtime compatibility range.')
  })

  it('rejects a null manifest', () => {
    expect(() => validateWidgetManifest(null as never)).toThrow(
      'Widget manifest must be an object.',
    )
  })

  it('rejects a null widget entry', () => {
    expect(() =>
      validateWidgetManifest({
        version: '1.0.0',
        widgets: [null],
      } as never),
    ).toThrow('Each widget manifest entry must be an object.')
  })

  it('rejects a non-string widget name', () => {
    expect(() =>
      validateWidgetManifest({
        version: '1.0.0',
        widgets: [{ name: 123, entry: '/widgets/test.js' }],
      } as never),
    ).toThrow('Widget name cannot be empty.')
  })

  it('rejects a non-string entry', () => {
    expect(() =>
      validateWidgetManifest({
        version: '1.0.0',
        widgets: [{ name: 'calculator', version: '1.0.0', entry: 123 }],
      } as never),
    ).toThrow('Widget "calculator" must define an entry.')
  })

  it('rejects a non-string description', () => {
    expect(() =>
      validateWidgetManifest({
        version: '1.0.0',
        widgets: [
          {
            name: 'calculator',
            version: '1.0.0',
            entry: '/widgets/calculator.js',
            description: 123,
          },
        ],
      } as never),
    ).toThrow('Widget "calculator" description must be a string.')
  })
})
