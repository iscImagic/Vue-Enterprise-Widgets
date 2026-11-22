import { describe, expect, it } from 'vitest'
import { isRuntimeCompatible } from './runtime-compatibility'

describe('isRuntimeCompatible', () => {
  it('accepts the current runtime version', () => {
    expect(isRuntimeCompatible('1.0.0')).toBe(true)
  })

  it('accepts compatible minor and patch versions', () => {
    expect(isRuntimeCompatible('^1.0.0')).toBe(true)
    expect(isRuntimeCompatible('~1.0.0')).toBe(true)
  })

  it('rejects incompatible major versions', () => {
    expect(isRuntimeCompatible('^2.0.0')).toBe(false)
  })

  it('rejects runtime versions outside the required range', () => {
    expect(isRuntimeCompatible('>=2.0.0')).toBe(false)
  })

  it('rejects invalid version ranges', () => {
    expect(isRuntimeCompatible('version-invalida')).toBe(false)
  })
})
