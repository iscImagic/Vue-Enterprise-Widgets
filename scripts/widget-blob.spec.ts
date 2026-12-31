import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { uploadWidgetBlobs, type WidgetBlobStore } from './upload-widget-blob'
import {
  blobKeyFromWidgetPath,
  contentTypeForWidgetFile,
  widgetBlobKey,
  widgetBlobResponseHeaders,
} from './widget-blob'

function createMemoryStore(existing: string[] = []): WidgetBlobStore & { keys: string[] } {
  const keys = [...existing]

  return {
    keys,
    async set(key, _value, options) {
      if (options?.onlyIfNew && keys.includes(key)) {
        return { modified: false }
      }

      keys.push(key)
      return { modified: true }
    },
  }
}

describe('widgetBlobKey', () => {
  it('builds an immutable versioned key', () => {
    expect(widgetBlobKey('calculator', '1.2.0', 'calculator.js')).toBe(
      'calculator/1.2.0/calculator.js',
    )
  })

  it('rejects a file that does not belong to the widget', () => {
    expect(() => widgetBlobKey('calculator', '1.2.0', 'contact-form.js')).toThrow(
      'Widget file must be calculator.js or calculator.css: contact-form.js',
    )
  })
})

describe('blobKeyFromWidgetPath', () => {
  it('maps a published widget URL to the blob key', () => {
    expect(blobKeyFromWidgetPath('/widgets/calculator/1.2.0/calculator.js')).toBe(
      'calculator/1.2.0/calculator.js',
    )
  })

  it('leaves the manifest on the static release', () => {
    expect(blobKeyFromWidgetPath('/widgets/manifest.json')).toBeUndefined()
  })
})

describe('widget blob response', () => {
  it('serves JavaScript and CSS with CORS and a blob source header', () => {
    expect(contentTypeForWidgetFile('calculator.js')).toBe('text/javascript; charset=utf-8')
    expect(widgetBlobResponseHeaders('calculator.css')).toMatchObject({
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'text/css; charset=utf-8',
      'X-Widget-Source': 'blob',
    })
  })
})

describe('uploadWidgetBlobs', () => {
  it('uploads the widget bundle once and refuses to overwrite that version', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'widget-blob-'))
    await writeFile(join(directory, 'calculator.js'), 'export const widgetModule = {}')
    await writeFile(join(directory, 'calculator.css'), '.calculator {}')

    const store = createMemoryStore()
    const uploaded = await uploadWidgetBlobs(store, {
      name: 'calculator',
      version: '1.2.0',
      directory,
    })

    expect(uploaded).toEqual(['calculator/1.2.0/calculator.js', 'calculator/1.2.0/calculator.css'])

    await expect(
      uploadWidgetBlobs(store, {
        name: 'calculator',
        version: '1.2.0',
        directory,
      }),
    ).rejects.toThrow(
      'Widget blob already exists and cannot be overwritten: calculator/1.2.0/calculator.js',
    )
  })
})
