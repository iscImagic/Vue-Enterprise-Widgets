/**
 * Public configuration contract for CMS widgets.
 */
export type WidgetTextDirection = 'ltr' | 'rtl' | 'auto'

export interface WidgetMountOptions {
  props?: Record<string, unknown>
  config?: Record<string, unknown>
  /**
   * Language tag for the widget. The runtime reads it from the host
   * element, then from the document element.
   */
  locale?: string
  /**
   * Text direction for the widget. The runtime reads it from the host
   * element, then from the document element.
   */
  dir?: WidgetTextDirection
  /**
   * CSP nonce for styles or scripts the widget creates. The runtime reads
   * it from the host element, then from the document element.
   */
  nonce?: string
  /**
   * Element inside the widget shadow root where a library may portal
   * overlay content. Widgets receive this node directly. A CSS selector
   * cannot address it, and `document.body` is not a valid target.
   */
  overlayRoot?: HTMLElement
}

/**
 * Lifecycle handle returned by a mounted widget.
 */
export interface WidgetInstance {
  /**
   * Receives the current options when the host attributes change.
   * Widgets that omit this method keep their current state.
   */
  update?(options: WidgetMountOptions): void
  unmount(): void
}

/**
 * Dispatches an event that crosses the widget shadow root.
 * The runtime does not listen to the event or dispatch it again.
 */
export function emitWidgetEvent<Detail>(target: EventTarget, type: string, detail?: Detail): void {
  target.dispatchEvent(
    new CustomEvent<Detail>(type, {
      bubbles: true,
      composed: true,
      ...(detail === undefined ? {} : { detail }),
    }),
  )
}

/**
 * Public interface required by every compatible widget bundle.
 */
export interface WidgetModule {
  mount(element: HTMLElement, options?: WidgetMountOptions): WidgetInstance
}
