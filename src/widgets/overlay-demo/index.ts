import { createApp } from 'vue'
import type { WidgetInstance, WidgetModule, WidgetMountOptions } from '@/runtime/widget-contract'

import OverlayDemo from './OverlayDemo.vue'

export const overlayDemoWidget: WidgetModule = {
  mount(element: HTMLElement, options?: WidgetMountOptions): WidgetInstance {
    const overlayRoot = options?.overlayRoot

    if (!overlayRoot) {
      throw new Error('Widget "overlay-demo" requires an overlay root.')
    }

    const app = createApp(OverlayDemo, {
      overlayRoot,
    })

    app.mount(element)

    return {
      unmount() {
        app.unmount()
      },
    }
  },
}
