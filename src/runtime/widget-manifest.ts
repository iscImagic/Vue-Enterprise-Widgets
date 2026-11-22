export interface WidgetCompatibility {
  runtime: string
}

export interface WidgetManifestEntry {
  name: string
  version: string
  description?: string
  entry: string
  styles?: string[]
  compatibility: WidgetCompatibility
}

export interface WidgetManifest {
  version: string
  widgets: WidgetManifestEntry[]
}
