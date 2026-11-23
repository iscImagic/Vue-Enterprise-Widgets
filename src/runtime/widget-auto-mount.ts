import type { WidgetMountOptions } from './widget-contract'
import { isWidgetMounted, mountWidget, unmountMountedWidget } from './widget-runtime'

function getWidgetOptions(element: HTMLElement): WidgetMountOptions {
  const rawConfig = element.dataset.widgetConfig

  if (rawConfig === undefined) {
    const initialValue = element.dataset.initialValue

    return {
      config: initialValue === undefined ? {} : { initialValue: Number(initialValue) },
    }
  }

  let config: unknown

  try {
    config = JSON.parse(rawConfig)
  } catch {
    throw new Error(
      `Invalid JSON in data-widget-config for widget "${element.dataset.widget ?? 'unknown'}".`,
    )
  }

  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new Error(
      `The data-widget-config for widget "${element.dataset.widget ?? 'unknown'}" must be a JSON object.`,
    )
  }

  return { config: config as Record<string, unknown> }
}

const observers = new WeakMap<ParentNode, MutationObserver>()

function widgetHostsIn(node: Node): HTMLElement[] {
  if (!(node instanceof HTMLElement)) return []

  const hosts: HTMLElement[] = []

  if (node.dataset.widget !== undefined) hosts.push(node)

  hosts.push(...node.querySelectorAll<HTMLElement>('[data-widget]'))

  return hosts
}

async function mountWidgetElement(
  root: ParentNode,
  element: HTMLElement,
): Promise<(() => void) | undefined> {
  const name = element.dataset.widget

  if (!name || isWidgetMounted(element)) return

  try {
    const cleanup = await mountWidget(name, element, getWidgetOptions(element))

    if (!root.contains(element)) {
      cleanup()
      return
    }

    return cleanup
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'An element cannot host more than one mounted widget.'
    ) {
      return
    }

    console.error(`Failed to mount widget "${name}":`, error)
  }
}

function observeWidgetMounts(root: ParentNode) {
  if (observers.has(root)) return

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        for (const element of widgetHostsIn(node)) {
          try {
            unmountMountedWidget(element)
          } catch (error) {
            console.error(`Failed to unmount widget "${element.dataset.widget}":`, error)
          }
        }
      }
    }

    for (const record of records) {
      for (const node of record.addedNodes) {
        for (const element of widgetHostsIn(node)) {
          void mountWidgetElement(root, element)
        }
      }
    }
  })

  observer.observe(root, { childList: true, subtree: true })
  observers.set(root, observer)
}

export function stopObservingWidgetMounts(root: ParentNode = document): void {
  observers.get(root)?.disconnect()
  observers.delete(root)
}

export async function autoMountWidgets(root: ParentNode = document): Promise<Array<() => void>> {
  observeWidgetMounts(root)

  const elements = root.querySelectorAll<HTMLElement>('[data-widget]')
  const cleanups: Array<() => void> = []

  for (const element of elements) {
    const cleanup = await mountWidgetElement(root, element)

    if (cleanup) cleanups.push(cleanup)
  }

  return cleanups
}
