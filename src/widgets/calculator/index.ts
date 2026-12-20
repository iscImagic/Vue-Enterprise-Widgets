import { createApp } from 'vue'
import type { WidgetInstance, WidgetModule, WidgetMountOptions } from '@/runtime/widget-contract'

import CalculatorWidget from './CalculatorWidget.vue'

export const calculatorWidget: WidgetModule = {
  mount(element: HTMLElement, options?: WidgetMountOptions): WidgetInstance {
    const initialValue = Number(options?.config?.initialValue ?? 0)

    const app = createApp(CalculatorWidget, {
      initialValue,
    })

    app.mount(element)

    return {
      unmount() {
        app.unmount()
      },
    }
  },
}
