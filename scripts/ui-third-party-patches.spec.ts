// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { composeEntries, loadProfile } from '@deepseek-ai/dsh-app-boot'

type SkinEntry = {
  manifest: {
    id: string
    contributes: {
      stylesheet: string
      patches: string
      backgroundMedia: {
        light: { type: 'image'; src: string }
      }
    }
  }
}

type SkinRuntime = {
  controller: {
    switchTo: (id: string, entry: SkinEntry) => Promise<string | null>
  }
  shutdown: () => void
}

type SkinBundle = {
  bootSkinRuntime: (options: {
    doc: Document
    fetchImpl: typeof fetch
  }) => SkinRuntime
}

const desktopPackage = resolve(process.cwd(), 'apps/desktop/package.json')
const desktopRequire = createRequire(desktopPackage)
const webUiAllPackage = desktopRequire.resolve('@linxin666/dsh-web-ui-all/package.json')
const communityRequire = createRequire(webUiAllPackage)
const pluginManagerPackage = communityRequire.resolve('@linxin666/dsh-client-ui-plugin-manager/package.json')
const communityPluginsPackage = communityRequire.resolve('@linxin666/dsh-client-ui-community-plugins/package.json')
const marketPackage = desktopRequire.resolve('dshmarket/package.json')
const React: unknown = communityRequire('react')
const jsxRuntime: unknown = communityRequire('react/jsx-runtime')

type LoaderRow = {
  id?: string
  name?: string
}

type SourceMapDocument = {
  sources: string[]
  sourcesContent?: Array<string | null>
}

type CommunityPlugin = {
  id: string
  repo: string
  npm?: string
}

type MarketPlugin = {
  name: string
  url: string
  npm?: string | null
}

const EXPECTED_AGGREGATE_ROW_ORDER = [
  'web-ui-compat',
  'web-ui-settings',
  'web-ui-plugin-manager',
  'web-ui-dsh-aionui-panel',
  'web-ui-task-board',
  'web-ui-git-graph',
  'web-ui-remote-web-ui',
  'web-ui-pet',
  'web-ui-ssh',
  'web-ui-describe-image',
  'web-ui-chat-recovery',
  'web-ui-liangshen',
  'web-ui-skill-explorer',
  'web-ui-desktop-launcher',
  'web-ui-skin-center',
  'web-ui-better-sidebar',
] as const

// Audited against https://awesome-dsh-plugin.com/plugins.json on 2026-08-23.
// The dshmarket patch merges these missing records into the loaded online
// registry, so they share its existing search, category, card, and install flow.
const EXPLICIT_COMMUNITY_FALLBACK_IDS = new Set([
  'dsh-chat-summary',
  'deepseek-harness-auth',
  'dsh-memoir',
  'dsh-worktime-board',
  'dsh-skill-explorer',
  'dsh-friendly-steps',
  'dsh-palate',
  'dsh-history-tree',
  'dsh-wsl-bridge',
  'dsh-mimo-agent-tools',
  'dsh-skill-fuzzy',
  'dsh-logicprobe',
])

function sourceMapSource(packageJson: string, mapPath: string, suffix: string): string {
  const map = JSON.parse(readFileSync(resolve(packageJson, '..', mapPath), 'utf8')) as SourceMapDocument
  const index = map.sources.findIndex(source => source.replaceAll('\\', '/').endsWith(suffix))
  if (index < 0) throw new Error(`${suffix} is absent from ${mapPath}`)
  const source = map.sourcesContent?.[index]
  if (source == null) throw new Error(`${suffix} has no sourcesContent in ${mapPath}`)
  return source
}

function firstLevelSettingsSectionIds(source: string): string[] {
  return [...source.matchAll(
    /slots\.register\(\{\s*name:\s*['"]settings\.section['"],\s*id:\s*['"]([^'"]+)['"]/gu,
  )].flatMap(match => match[1] === undefined ? [] : [match[1]])
}

function pluginTabIds(source: string): string[] {
  return [...source.matchAll(
    /slots\.register\(\{\s*name:\s*['"]settings\.plugins\.tab['"],\s*id:\s*['"]([^'"]+)['"]/gu,
  )].flatMap(match => match[1] === undefined ? [] : [match[1]])
}

function desktopWebRows(): LoaderRow[] {
  const profile = loadProfile(
    'dsh',
    'web',
    desktopPackage,
    mkdtempSync(join(tmpdir(), 'dsh-ui-market-profile-')),
  )
  return composeEntries([profile.layers.flatMap(layer => layer.patches)])
}

function communityPlugins(): CommunityPlugin[] {
  const source = sourceMapSource(
    communityPluginsPackage,
    'lib/client.js.map',
    '/generated/community.ts',
  )
  return [...source.matchAll(/^\s*(\{"id":.*\}),?\s*$/gmu)]
    .flatMap(match => match[1] === undefined ? [] : [JSON.parse(match[1]) as CommunityPlugin])
}

function marketRegistryUrl(): string {
  const source = readFileSync(resolve(marketPackage, '..', 'src/registry.ts'), 'utf8')
  const match = /DSHM_REGISTRY_URL\s*\?\?\s*['"]([^'"]+)['"]/u.exec(source)
  if (match?.[1] === undefined) throw new Error('dshmarket registry source is not statically auditable')
  return match[1]
}

function normalizeRepository(value: string): string {
  return value.toLowerCase().replace(/\.git$/u, '').replace(/\/$/u, '')
}

function marketContains(entry: CommunityPlugin, market: MarketPlugin[]): boolean {
  const repo = normalizeRepository(entry.repo)
  return market.some(candidate => candidate.name === entry.id
    || normalizeRepository(candidate.url) === repo
    || (entry.npm !== undefined && candidate.npm === entry.npm))
}

const liveCatalogIt = process.env.DSH_VERIFY_LIVE_MARKET === '1' ? it : it.skip

function skinEntry(id: string): SkinEntry {
  return {
    manifest: {
      id,
      contributes: {
        stylesheet: 'skin.css',
        patches: 'patches.css',
        backgroundMedia: { light: { type: 'image', src: 'assets/background.webp' } },
      },
    },
  }
}

function loadSkinBundle(): SkinBundle {
  const source = readFileSync(
    communityRequire.resolve('@linxin666/dsh-client-ui-skin-center/client'),
    'utf8',
  )
  let exports: SkinBundle | undefined
  Object.defineProperty(window, '__ModuleLoader__', {
    configurable: true,
    value: {
      load(definition: { factory: (require: (id: string) => unknown) => SkinBundle }) {
        exports = definition.factory((id) => {
          if (id === 'react') return React
          if (id === 'react/jsx-runtime') return jsxRuntime
          throw new Error(`unexpected skin-center dependency: ${id}`)
        })
      },
    },
  })
  window.eval(source)
  if (exports === undefined) throw new Error('skin-center client bundle did not register')
  return exports
}

function stylesheet(id: string, kind: 'stylesheet' | 'patches'): HTMLLinkElement {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `/api/skin-center/v2/skins/${id}/${kind}`
  link.dataset.dshSkinLink = kind
  document.head.appendChild(link)
  return link
}

afterEach(() => {
  vi.restoreAllMocks()
  document.head.replaceChildren()
  document.body.replaceChildren()
  document.documentElement.removeAttribute('data-dsh-skin')
  document.documentElement.removeAttribute('data-dsh-backdrop-active')
  document.documentElement.removeAttribute('data-dsh-conversation-content')
  Reflect.deleteProperty(window, '__ModuleLoader__')
})

describe('third-party UI patch behavior', () => {
  it('composes exactly one marketplace nav provider in the deployed desktop Web graph', () => {
    const rows = desktopWebRows()
    const managerSource = sourceMapSource(pluginManagerPackage, 'lib/client.js.map', '/client/index.ts')
    const communitySource = sourceMapSource(communityPluginsPackage, 'lib/client.js.map', '/client/index.ts')
    const marketSource = sourceMapSource(marketPackage, 'client/client.js.map', '/client/index.ts')
    const providers = [
      { packageName: 'dshmarket', sections: firstLevelSettingsSectionIds(marketSource) },
      {
        packageName: '@linxin666/dsh-client-ui-community-plugins',
        sections: firstLevelSettingsSectionIds(communitySource),
      },
    ]
    const mountedSections = providers.flatMap(provider => rows
      .filter(row => row.name === provider.packageName)
      .flatMap(row => provider.sections.map(sectionId => ({
        packageName: provider.packageName,
        rowId: row.id,
        sectionId,
      }))))

    expect(mountedSections).toEqual([{
      packageName: 'dshmarket',
      rowId: 'dsh-market',
      sectionId: 'market',
    }])
    expect(rows.filter(row => row.name === '@linxin666/dsh-client-ui-plugin-manager'))
      .toEqual([{ id: 'web-ui-plugin-manager', name: '@linxin666/dsh-client-ui-plugin-manager' }])
    expect(firstLevelSettingsSectionIds(managerSource)).toEqual([])
    expect(pluginTabIds(managerSource)).toEqual(['family-plugins'])

    // Removing the legacy community row must not reorder or drop any sibling
    // supplied by the aggregate bundle.
    expect(rows.flatMap(row => row.id?.startsWith('web-ui-') === true ? [row.id] : []))
      .toEqual(EXPECTED_AGGREGATE_ROW_ORDER)
  })

  it('retains the legacy community data source without mounting its duplicate page', () => {
    const aggregateManifest = JSON.parse(readFileSync(webUiAllPackage, 'utf8')) as {
      dependencies?: Record<string, string>
    }
    const entries = communityPlugins()
    const ids = new Set(entries.map(entry => entry.id))

    expect(entries).toHaveLength(36)
    expect(aggregateManifest.dependencies?.['@linxin666/dsh-client-ui-community-plugins']).toBe('0.2.7')
    expect([...EXPLICIT_COMMUNITY_FALLBACK_IDS].filter(id => !ids.has(id))).toEqual([])
    expect(desktopWebRows().some(row => row.name === '@linxin666/dsh-client-ui-community-plugins'))
      .toBe(false)
    expect(marketRegistryUrl()).toBe('https://awesome-dsh-plugin.com/plugins.json')
  })

  liveCatalogIt('leaves only the locally merged supplemental records absent upstream', async () => {
    const response = await fetch(marketRegistryUrl(), { signal: AbortSignal.timeout(20_000) })
    expect(response.ok).toBe(true)
    const body = await response.json() as { plugins?: MarketPlugin[] }
    expect(Array.isArray(body.plugins)).toBe(true)
    const uncovered = communityPlugins().filter(entry => !marketContains(entry, body.plugins ?? []))

    expect(uncovered.filter(entry => !EXPLICIT_COMMUNITY_FALLBACK_IDS.has(entry.id))).toEqual([])
    expect(uncovered.map(entry => entry.id).sort())
      .toEqual([...EXPLICIT_COMMUNITY_FALLBACK_IDS].sort())
  })

  it('adopts server-injected skin links without duplicating them and releases them on switch', async () => {
    const first = skinEntry('first-skin')
    const second = skinEntry('second-skin')
    document.documentElement.dataset.dshSkin = first.manifest.id
    const firstMain = stylesheet(first.manifest.id, 'stylesheet')
    const firstPatches = stylesheet(first.manifest.id, 'patches')

    const nativeAppend = document.head.appendChild.bind(document.head)
    const appendedLinks: string[] = []
    vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
      const appended = nativeAppend(node)
      if (node instanceof HTMLLinkElement) {
        appendedLinks.push(node.href)
        queueMicrotask(() => { node.onload?.(new Event('load')) })
      }
      return appended
    })

    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST') return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response
      return {
        ok: true,
        status: 200,
        json: async () => ({ skins: [first, second], diagnostics: [] }),
      } as Response
    }) as unknown as typeof fetch

    const runtime = loadSkinBundle().bootSkinRuntime({ doc: document, fetchImpl })
    await vi.waitFor(() => {
      expect(fetchImpl).toHaveBeenCalled()
      expect(document.documentElement.dataset.dshBackdropActive).toBe('true')
    })

    expect(appendedLinks).toEqual([])
    expect(document.head.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(2)
    const neutralizer = document.head.querySelector<HTMLStyleElement>('style[data-dsh-scene-neutralizer]')
    expect(neutralizer?.textContent).toContain('[data-composer-card]')
    expect(neutralizer?.textContent).not.toContain('[data-composer-seat]::before')

    await runtime.controller.switchTo(second.manifest.id, second)
    expect(appendedLinks).toHaveLength(2)
    expect(document.head.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(2)
    expect(firstMain.isConnected).toBe(false)
    expect(firstPatches.isConnected).toBe(false)
    expect([...document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')]
      .every(link => link.href.includes('/second-skin/'))).toBe(true)

    runtime.shutdown()
    expect(document.head.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(0)
  })

  it('ships the task-board responsive override in the installed client bundle', () => {
    const source = readFileSync(
      communityRequire.resolve('@linxin666/dsh-client-ui-task-board/client'),
      'utf8',
    )
    expect(source).toContain('RESPONSIVE_BOARD_CSS')
    expect(source).toContain('grid-template-columns: repeat(5, minmax(0, 1fr))')
    expect(source).toContain('grid-template-columns: auto minmax(0, 1fr) auto auto')
    expect(source).toContain('background: var(--dsw-alias-bg-layer-1)')
  })
})
