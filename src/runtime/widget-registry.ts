import { rcompare } from 'semver'
import type { WidgetModule } from './widget-contract'
import type { WidgetCompatibility } from './widget-manifest'
import { isRuntimeCompatible } from './runtime-compatibility'

export interface WidgetDefinition {
  name: string
  version: string
  description?: string
  module: WidgetModule
  styles?: string[]
  compatibility: WidgetCompatibility
  allowedExternalOrigins?: string[]
}

const WidgetRegistry = new Map<string, Map<string, WidgetDefinition>>()

export function registerWidget(widget: WidgetDefinition): void {
  const name = widget.name.trim()

  if (!name) {
    throw new Error('Widget name cannot be empty.')
  }

  const versions = WidgetRegistry.get(name) ?? new Map<string, WidgetDefinition>()

  if (versions.has(widget.version)) {
    throw new Error(`Widget "${name}" version "${widget.version}" is already registered.`)
  }

  versions.set(widget.version, {
    ...widget,
    name,
  })
  WidgetRegistry.set(name, versions)
}

export function getWidgetDefinition(name: string, version?: string): WidgetDefinition | undefined {
  const versions = [...(WidgetRegistry.get(name)?.values() ?? [])]

  if (versions.length === 0) return undefined

  if (version) return versions.find((widget) => widget.version === version)

  const compatible = versions.filter((widget) => isRuntimeCompatible(widget.compatibility.runtime))
  const candidates = compatible.length > 0 ? compatible : versions

  return [...candidates].sort((left, right) => rcompare(left.version, right.version))[0]
}

export function getRegisteredWidgets(): WidgetDefinition[] {
  return [...WidgetRegistry.values()].flatMap((versions) => [...versions.values()])
}

export function registerWidgetsBatch(widgets: WidgetDefinition[]): void {
  const names = new Set<string>()
  const normalizedWidgets: WidgetDefinition[] = []

  for (const widget of widgets) {
    const name = widget.name.trim()

    if (!name) {
      throw new Error('Widget name cannot be empty.')
    }

    const registrationKey = `${name}@${widget.version}`

    if (names.has(registrationKey)) {
      throw new Error(`Widget "${name}" version "${widget.version}" is duplicated in the batch.`)
    }

    if (WidgetRegistry.get(name)?.has(widget.version)) {
      throw new Error(`Widget "${name}" version "${widget.version}" is already registered.`)
    }

    names.add(registrationKey)
    normalizedWidgets.push({
      ...widget,
      name,
    })
  }

  for (const widget of normalizedWidgets) {
    const versions = WidgetRegistry.get(widget.name) ?? new Map<string, WidgetDefinition>()

    versions.set(widget.version, widget)
    WidgetRegistry.set(widget.name, versions)
  }
}

export function clearWidgetRegistry(): void {
  WidgetRegistry.clear()
}
