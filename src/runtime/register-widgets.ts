import { loadWidgetManifest } from './load-widget-manifest'
import { registerWidgetsBatch } from './widget-registry'
import { loadWidget } from './widget-loader'
import type { WidgetManifest } from './widget-manifest'
import type { WidgetRuntimeConfig } from './widget-runtime-config'
import type { WidgetDefinition } from './widget-registry'

export async function registerWidgets(
  manifestUrl?: string,
  config: WidgetRuntimeConfig = {},
): Promise<void> {
  const manifest: WidgetManifest = await loadWidgetManifest(manifestUrl)

  const loadedWidgets: WidgetDefinition[] = []

  for (const entry of manifest.widgets) {
    try {
      const module = await loadWidget(entry, config.allowedExternalOrigins)

      loadedWidgets.push({
        name: entry.name,
        version: entry.version,
        description: entry.description,
        module,
        styles: entry.styles,
        compatibility: entry.compatibility,
        allowedExternalOrigins: config.allowedExternalOrigins,
      })
    } catch (error) {
      console.error(`Failed to load widget "${entry.name}":`, error)
    }
  }

  if (loadedWidgets.length > 0) {
    registerWidgetsBatch(loadedWidgets)
  }
}
