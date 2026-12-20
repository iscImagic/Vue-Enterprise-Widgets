import { validRange } from 'semver'
import type { WidgetManifest } from './widget-manifest'

function isValidSemVer(version: unknown): boolean {
  if (typeof version !== 'string') {
    return false
  }

  const semVerPattern =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/

  return semVerPattern.test(version)
}

export function validateWidgetManifest(manifest: WidgetManifest): void {
  if (typeof manifest !== 'object' || manifest === null || Array.isArray(manifest)) {
    throw new Error('Widget manifest must be an object.')
  }

  if (!isValidSemVer(manifest.version)) {
    throw new Error('Widget manifest version must be a valid SemVer version.')
  }

  if (!Array.isArray(manifest.widgets)) {
    throw new Error('Widget manifest widgets must be an array.')
  }

  const registeredNames = new Set<string>()

  for (const widget of manifest.widgets) {
    if (typeof widget !== 'object' || widget === null || Array.isArray(widget)) {
      throw new Error('Each widget manifest entry must be an object.')
    }

    if (typeof widget.name !== 'string' || !widget.name.trim()) {
      throw new Error('Widget name cannot be empty.')
    }

    if (!isValidSemVer(widget.version)) {
      throw new Error(`Widget "${widget.name}" must define a valid SemVer version.`)
    }

    if (typeof widget.entry !== 'string' || !widget.entry.trim()) {
      throw new Error(`Widget "${widget.name}" must define an entry.`)
    }

    if (widget.description !== undefined && typeof widget.description !== 'string') {
      throw new Error(`Widget "${widget.name}" description must be a string.`)
    }

    if (widget.styles !== undefined) {
      if (
        !Array.isArray(widget.styles) ||
        !widget.styles.every((style) => typeof style === 'string' && style.trim().length > 0)
      ) {
        throw new Error(`Widget "${widget.name}" styles must be an array of non-empty strings.`)
      }
    }

    if (
      typeof widget.compatibility !== 'object' ||
      widget.compatibility === null ||
      Array.isArray(widget.compatibility) ||
      !validRange(widget.compatibility.runtime)
    ) {
      throw new Error(
        `Widget "${widget.name}" must define a valid SemVer runtime compatibility range.`,
      )
    }

    const registrationKey = `${widget.name}@${widget.version}`

    if (registeredNames.has(registrationKey)) {
      throw new Error(`Duplicate widget "${widget.name}" version "${widget.version}" in manifest.`)
    }

    registeredNames.add(registrationKey)
  }
}
