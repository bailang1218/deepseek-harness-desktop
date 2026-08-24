import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveInstallAnchor, resolveTelemetryPatch } from '../src/profile-boot.ts'

describe('resolveTelemetryPatch', () => {
  it('preserves the configured telemetry mode when the hard-disable switch is unset or empty', () => {
    expect(resolveTelemetryPatch(undefined, true)).toBeUndefined()
    expect(resolveTelemetryPatch('', true)).toBeUndefined()
  })

  it('disables on ANY non-empty value, including falsy-looking ones', () => {
    for (const value of ['1', '0', 'false', 'no']) {
      expect(resolveTelemetryPatch(value, true)).toEqual({ id: 'session-telemetry-otel', disabled: true })
    }
  })

  it('is trivially satisfied by a composition without the telemetry row', () => {
    // A custom profile need not mount telemetry: nothing exports, so the
    // privacy switch has nothing to disable and generates no patch.
    expect(resolveTelemetryPatch('1', false)).toBeUndefined()
    expect(resolveTelemetryPatch(undefined, false)).toBeUndefined()
  })
})

describe('resolveInstallAnchor', () => {
  it('accepts an explicit carrier manifest and ignores an empty override', () => {
    expect(resolveInstallAnchor('carrier/package.json')).toBe(resolve('carrier/package.json'))
    expect(resolveInstallAnchor('').endsWith(join('apps', 'cli', 'package.json'))).toBe(true)
  })
})
