import type { WidgetMountOptions, WidgetTextDirection } from './widget-contract'
import {
  isWidgetMounted,
  mountWidget,
  unmountMountedWidget,
  updateMountedWidget,
} from './widget-runtime'

const watchedAttributes = ['data-widget-config', 'data-initial-value', 'lang', 'dir', 'nonce']

function hostContext(element: HTMLElement): Pick<WidgetMountOptions, 'locale' | 'dir' | 'nonce'> {
  const documentElement = element.ownerDocument.documentElement
  const locale = element.lang || documentElement.lang || undefined
  const dirValue = element.dir || documentElement.dir
  const dir: WidgetTextDirection | undefined =
    dirValue === 'ltr' || dirValue === 'rtl' || dirValue === 'auto' ? dirValue : undefined
  const nonce = element.getAttribute('nonce') || documentElement.getAttribute('nonce') || undefined

  return {
    ...(locale ? { locale } : {}),
    ...(dir ? { dir } : {}),
    ...(nonce ? { nonce } : {}),
  }
}

function getWidgetOptions(element: HTMLElement): WidgetMountOptions {
  const context = hostContext(element)
  const rawConfig = element.dataset.widgetConfig

  if (rawConfig === undefined) {
    const initialValue = element.dataset.initialValue

    return {
      config: initialValue === undefined ? {} : { initialValue: Number(initialValue) },
      ...context,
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

  return { config: config as Record<string, unknown>, ...context }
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
      if (record.type !== 'attributes' || !(record.target instanceof HTMLElement)) continue
      if (!isWidgetMounted(record.target)) continue

      try {
        updateMountedWidget(record.target, getWidgetOptions(record.target))
      } catch (error) {
        console.error(`Failed to update widget "${record.target.dataset.widget}":`, error)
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

  observer.observe(root, {
    attributes: true,
    attributeFilter: watchedAttributes,
    childList: true,
    subtree: true,
  })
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
