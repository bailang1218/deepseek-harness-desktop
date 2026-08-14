import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { entryListSchema, type PatchOptions } from '@deepseek-ai/cordis-plugin-include'
import {
  checksumForArchive,
  nodeArchiveName,
  parseRustHost,
  resolveDesktopTarget,
} from './desktop-runtime.ts'
import { assertPortableArchiveListing, assertRuntimeWebBootManifest } from './prepare-desktop-runtime.ts'

describe('desktop runtime targets', () => {
  it('maps every shipped operating system to its official Node archive', () => {
    expect(nodeArchiveName('24.14.0', resolveDesktopTarget('x86_64-pc-windows-msvc')))
      .toBe('node-v24.14.0-win-x64.zip')
    expect(nodeArchiveName('24.14.0', resolveDesktopTarget('aarch64-apple-darwin')))
      .toBe('node-v24.14.0-darwin-arm64.tar.gz')
    expect(nodeArchiveName('24.14.0', resolveDesktopTarget('x86_64-unknown-linux-gnu')))
      .toBe('node-v24.14.0-linux-x64.tar.gz')
  })

  it('uses native installer formats instead of treating MSI as cross-platform', () => {
    expect(resolveDesktopTarget('x86_64-pc-windows-msvc').bundles).toBe('msi')
    expect(resolveDesktopTarget('aarch64-pc-windows-msvc').bundles).toBe('msi')
    expect(resolveDesktopTarget('x86_64-apple-darwin').bundles).toBe('dmg')
    expect(resolveDesktopTarget('aarch64-apple-darwin').bundles).toBe('dmg')
    expect(resolveDesktopTarget('x86_64-unknown-linux-gnu').bundles).toBe('deb,appimage')
    expect(resolveDesktopTarget('aarch64-unknown-linux-gnu').bundles).toBe('deb,appimage')
  })

  it('rejects unreviewed target triples', () => {
    expect(() => resolveDesktopTarget('i686-pc-windows-msvc')).toThrow('unsupported desktop target')
  })

  it('reads the exact Rust host and Node checksum', () => {
    expect(parseRustHost('rustc 1.97.1\nhost: x86_64-pc-windows-msvc\nrelease: 1.97.1\n'))
      .toBe('x86_64-pc-windows-msvc')
    expect(checksumForArchive(
      `${'a'.repeat(64)}  node-v24.14.0-win-x64.zip\n${'b'.repeat(64)}  other.zip\n`,
      'node-v24.14.0-win-x64.zip',
    )).toBe('a'.repeat(64))
  })
})

describe('desktop runtime archive', () => {
  it('accepts only regular files and directories in the final tar listing', () => {
    expect(() => {
      assertPortableArchiveListing([
        'drwxr-xr-x  0 0      0           0 Jan 01 00:00 app/',
        '-rw-r--r--  0 0      0         128 Jan 01 00:00 app/index.js',
      ].join('\n'))
    }).not.toThrow()
    expect(() => {
      assertPortableArchiveListing(
        'hrw-r--r--  0 0      0           0 Jan 01 00:00 app/duplicate link to app/index.js',
      )
    }).toThrow(/links or special entries/u)
    expect(() => {
      assertPortableArchiveListing(
        'lrwxr-xr-x  0 0      0           0 Jan 01 00:00 app/link -> target',
      )
    }).toThrow(/links or special entries/u)
  })

  it('rejects an HTTP-success shell whose client plugin graph is empty', () => {
    expect(() => assertRuntimeWebBootManifest(
      '<html><head><script>window.__DSH_BOOT__ = {"rev":"empty","entries":[]}</script></head></html>',
    )).toThrow(/zero client plugin entries/u)
  })

  it('accepts a complete junction-free client plugin graph', () => {
    const ids = [
      '@deepseek-ai/dsh-client-modules',
      '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-client-runtime',
      '@deepseek-ai/dsh-client-ui-layout',
      '@deepseek-ai/dsh-client-ui-sidebar',
      '@deepseek-ai/dsh-client-ui-settings',
      '@deepseek-ai/dsh-client-ui-conversation',
      '@deepseek-ai/dsh-client-ui-workspace',
    ]
    const graph = { rev: 'fixture', entries: ids.map(id => ({ id, rev: '1', url: `/plugins/${id}/client.js` })) }
    const html = `<html><head><script>window.__DSH_BOOT__ = ${JSON.stringify(graph)}</script></head></html>`
    expect(assertRuntimeWebBootManifest(html)).toEqual(ids)
  })
})

describe('desktop startup progress', () => {
  it('uses a CSP-safe native value instead of a blocked inline width', () => {
    const html = readFileSync(
      fileURLToPath(new URL('../apps/desktop/frontend/index.html', import.meta.url)),
      'utf8',
    )
    const script = readFileSync(
      fileURLToPath(new URL('../apps/desktop/frontend/app.js', import.meta.url)),
      'utf8',
    )
    const styles = readFileSync(
      fileURLToPath(new URL('../apps/desktop/frontend/styles.css', import.meta.url)),
      'utf8',
    )

    expect(html).toMatch(/<progress[\s\S]*?value="1"[\s\S]*?max="100"/u)
    expect(html).not.toMatch(/\sstyle=/u)
    expect(script).toContain('progress.value = bounded')
    expect(script).not.toContain('.style.width')
    expect(styles).toContain('.progress::-webkit-progress-value')
    expect(html).toContain('href="dsh-action://retry"')
    expect(html).toContain('id="copy-diagnostics"')
    expect(script).toContain('navigator.clipboard.writeText(diagnosticText)')
  })
})

describe('desktop CLI runtime', () => {
  it('boots the standard extensible TUI profile instead of a fixed plugin tree', () => {
    const configPath = fileURLToPath(new URL('../packages/bundle/tui/cordis.patch.yml', import.meta.url))
    const entries: unknown = yaml.load(readFileSync(configPath, 'utf8'), { schema: entryListSchema })
    if (!Array.isArray(entries)) throw new TypeError('TUI bundle patch must parse to an entry array')
    const patches = entries as PatchOptions[]
    const byId = new Map(patches.map(row => [row.id, row]))
    const inserted = patches.flatMap(row => row.insert ?? [])
    expect(inserted).toContainEqual(expect.objectContaining({
      id: 'sdk-jsonrpc-server',
      name: '@deepseek-ai/dsh-sdk-jsonrpc-server',
    }))
    expect([...byId.keys()].filter(Boolean)).toEqual(['system-prompt', 'tools'])

    const launcherPath = fileURLToPath(new URL('../apps/desktop/cli/dsh-cli.mjs', import.meta.url))
    const launcher = readFileSync(launcherPath, 'utf8')
    expect(launcher).toContain('@deepseek-ai/dsh/lib/bin.js')
    expect(launcher).toContain('args: [runtimeBin, \'--profile\', \'tui\']')
    expect(launcher).not.toContain('dsh-sdk-jsonrpc-demo')
    expect(launcher).not.toContain('DSH_CORDIS_CONFIG')
  })

  it('pins the plugin manager carried inside the independent runtime', () => {
    const manifestPath = fileURLToPath(new URL('../apps/desktop/package.json', import.meta.url))
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      dependencies?: Record<string, string>
    }
    expect(manifest.dependencies?.pnpm).toBe('11.7.0')
  })
})
