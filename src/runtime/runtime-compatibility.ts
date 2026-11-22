import { satisfies, validRange } from 'semver'

const RUNTIME_VERSION = '1.0.0'

export function isRuntimeCompatible(requiredVersion: string): boolean {
  if (!validRange(requiredVersion)) {
    return false
  }

  return satisfies(RUNTIME_VERSION, requiredVersion)
}
