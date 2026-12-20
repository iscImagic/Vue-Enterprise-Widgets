import { afterEach, describe, expect, it, vi } from 'vitest'
import { emitWidgetEvent } from './widget-contract'

describe('emitWidgetEvent', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('crosses the shadow root with a bubbling composed event', () => {
    const host = document.createElement('div')
    const source = document.createElement('button')
    const heard = vi.fn<EventListener>()

    document.body.append(host)
    host.attachShadow({ mode: 'open' }).append(source)
    document.addEventListener('widget:saved', heard)

    emitWidgetEvent(source, 'widget:saved', { id: 4 })

    const event = heard.mock.calls[0]?.[0] as CustomEvent<{ id: number }>

    expect(heard).toHaveBeenCalledOnce()
    expect(event.bubbles).toBe(true)
    expect(event.composed).toBe(true)
    expect(event.detail).toEqual({ id: 4 })

    document.removeEventListener('widget:saved', heard)
  })
})
