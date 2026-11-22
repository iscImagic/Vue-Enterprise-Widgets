/**
 * Public configuration contract for CMS widgets.
 */
export interface WidgetMountOptions {
  props?: Record<string, unknown>
  config?: Record<string, unknown>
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
  unmount(): void
}

/**
 * Public interface required by every compatible widget bundle.
 */
export interface WidgetModule {
  mount(element: HTMLElement, options?: WidgetMountOptions): WidgetInstance
}
