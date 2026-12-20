import type { WidgetMountOptions } from './widget-contract'
import { getWidgetDefinition } from './widget-registry'
import { loadWidgetStyles } from './load-widget-styles'
import { isRuntimeCompatible } from './runtime-compatibility'

export interface MountedWidget {
  name: string
  update?: (options: WidgetMountOptions) => void
  unmount: () => void
}

const mountedWidgets = new Set<MountedWidget>()
const mountedElements = new WeakMap<HTMLElement, MountedWidget>()
const mountingElements = new WeakSet<HTMLElement>()

export async function mountWidget(
  name: string,
  element: HTMLElement,
  options?: WidgetMountOptions,
): Promise<() => void> {
  if (mountedElements.has(element) || mountingElements.has(element)) {
    throw new Error('An element cannot host more than one mounted widget.')
  }

  const requestedVersion = element.dataset.widgetVersion?.trim() || undefined
  const definition = getWidgetDefinition(name, requestedVersion)

  if (!definition) {
    if (requestedVersion) {
      throw new Error(`Widget "${name}" version "${requestedVersion}" is not registered.`)
    }

    throw new Error(`Widget "${name}" is not registered.`)
  }

  if (!isRuntimeCompatible(definition.compatibility.runtime)) {
    throw new Error(
      `Widget "${name}" requires runtime "${definition.compatibility.runtime}", but current runtime version is incompatible.`,
    )
  }
  mountingElements.add(element)

  const shadowRoot = element.shadowRoot ?? element.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  const overlayRoot = document.createElement('div')

  overlayRoot.dataset.widgetOverlay = ''

  const removeHostNodes = () => {
    container.remove()
    overlayRoot.remove()
  }

  try {
    await loadWidgetStyles(
      definition.styles ?? [],
      shadowRoot,
      definition.allowedExternalOrigins ?? [],
    )

    shadowRoot.append(container, overlayRoot)

    const instance = definition.module.mount(container, {
      ...options,
      overlayRoot,
    })

    let unmounted = false

    const mountedWidget: MountedWidget = {
      name,
      update: instance.update ? (options) => instance.update?.(options) : undefined,
      unmount: () => {
        if (unmounted) return

        unmounted = true

        try {
          instance.unmount()
        } finally {
          removeHostNodes()
          mountedWidgets.delete(mountedWidget)
          mountedElements.delete(element)
        }
      },
    }

    mountedWidgets.add(mountedWidget)
    mountedElements.set(element, mountedWidget)

    return mountedWidget.unmount
  } catch (error) {
    removeHostNodes()
    throw error
  } finally {
    mountingElements.delete(element)
  }
}

export function getMountedWidgets(): MountedWidget[] {
  return [...mountedWidgets]
}

export function isWidgetMounted(element: HTMLElement): boolean {
  return mountedElements.has(element) || mountingElements.has(element)
}

export function updateMountedWidget(element: HTMLElement, options: WidgetMountOptions): void {
  mountedElements.get(element)?.update?.(options)
}

export function unmountMountedWidget(element: HTMLElement): void {
  mountedElements.get(element)?.unmount()
}

export function unmountAllWidgets(): void {
  const errors: unknown[] = []

  for (const widget of mountedWidgets) {
    try {
      widget.unmount()
    } catch (error) {
      errors.push(error)
    }
  }

  if (errors.length > 0) {
    const error = new Error('One or more widgets failed to unmount.')

    Object.assign(error, { errors })
    throw error
  }
}
