// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { AppWebEntry } from '@deepseek-ai/dsh-client-web/src/boot.tsx'
import { FIBER_STATE } from '@deepseek-ai/dsh-client-web/src/loader-status.ts'

interface FakeEntry {
  options: { name: string }
  fiber?: { state: number; inject: Record<string, unknown> }
}

function createBench(entries: FakeEntry[], services: Record<string, unknown> = {}) {
  const app = new AppWebEntry(document.createElement('div'))
  const awaitLoader = vi.fn(async () => undefined)
  const loader = { await: awaitLoader, entries: () => entries }
  Object.assign(app as unknown as { ctx: unknown }, {
    ctx: { loader, get: (name: string) => services[name] },
  })
  return { app, awaitLoader }
}

describe('AppWebEntry client-entry settlement', () => {
  it('waits through a transient inject-pending snapshot', async () => {
    const entry: FakeEntry = {
      options: { name: 'app-shell' },
      fiber: { state: FIBER_STATE.PENDING, inject: { slots: true } },
    }
    const { app, awaitLoader } = createBench([entry])
    setTimeout(() => { entry.fiber!.state = FIBER_STATE.ACTIVE }, 5)

    await (app as unknown as { waitForEntriesActive: (timeoutMs: number) => Promise<void> })
      .waitForEntriesActive(200)

    expect(awaitLoader).toHaveBeenCalled()
  })

  it('reports a genuinely missing service after the bounded wait', async () => {
    const entry: FakeEntry = {
      options: { name: 'app-shell' },
      fiber: { state: FIBER_STATE.PENDING, inject: { slots: true } },
    }
    const { app } = createBench([entry])

    await expect((app as unknown as {
      waitForEntriesActive: (timeoutMs: number) => Promise<void>
    }).waitForEntriesActive(10)).rejects.toThrow('waiting for service: slots')
  })

  it('does not wait out the timeout for a terminal import failure', async () => {
    const entry: FakeEntry = { options: { name: 'broken-plugin' } }
    const { app } = createBench([entry])

    await expect((app as unknown as {
      waitForEntriesActive: (timeoutMs: number) => Promise<void>
    }).waitForEntriesActive(30_000)).rejects.toThrow('broken-plugin: import failed')
  })
})
