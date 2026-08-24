import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'

const desktopPackage = resolve('apps/desktop/package.json')
const desktopRequire = createRequire(desktopPackage)
const rootRequire = createRequire(resolve('package.json'))
const ts = rootRequire('typescript')
const { composeEntries, loadProfile } = await import(pathToFileURL(
  desktopRequire.resolve('@deepseek-ai/dsh-app-boot'),
).href)
const marketPackage = desktopRequire.resolve('dshmarket/package.json')
const marketRoot = dirname(marketPackage)
const aggregatePackage = desktopRequire.resolve('@linxin666/dsh-web-ui-all/package.json')
const aggregateRequire = createRequire(aggregatePackage)
const communityPackage = aggregateRequire.resolve('@linxin666/dsh-client-ui-community-plugins/package.json')

const registryRuntime = await import(pathToFileURL(join(marketRoot, 'lib/registry.js')).href)
const sourceRuntime = await import(pathToFileURL(join(marketRoot, 'lib/sources.js')).href)
const marketDataSource = readFileSync(join(marketRoot, 'src/client/market-data.ts'), 'utf8')
const marketDataJavaScript = ts.transpileModule(marketDataSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const marketData = await import(`data:text/javascript;base64,${Buffer.from(marketDataJavaScript).toString('base64')}`)

const {
  COMMUNITY_FALLBACK_PLUGINS,
  mergeCommunityFallback,
} = registryRuntime
const { installTargetFor } = sourceRuntime
const { visiblePlugins } = marketData

const FALLBACK_IDS = new Set([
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

const CATEGORY_IDS = [
  'ui', 'usage', 'theme', 'model', 'identity', 'session', 'memory', 'tools',
  'browser', 'vision', 'voice', 'docs', 'skill', 'workflow', 'git', 'notify',
  'dev', 'security', 'remote', 'market', 'fun',
]

const categories = Object.fromEntries(CATEGORY_IDS.map(id => [id, { en: id, zh: id }]))

function legacyCommunityRecords() {
  const map = JSON.parse(readFileSync(join(dirname(communityPackage), 'lib/client.js.map'), 'utf8'))
  const index = map.sources.findIndex(source => source.replaceAll('\\', '/').endsWith('/generated/community.ts'))
  assert.notEqual(index, -1, 'published community bundle must retain generated index source')
  const source = map.sourcesContent[index]
  assert.equal(typeof source, 'string')
  return [...source.matchAll(/^\s*(\{"id":.*\}),?\s*$/gmu)].map(match => JSON.parse(match[1]))
}

function fallbackCategory(category) {
  return ({
    ui: 'ui',
    agent: 'workflow',
    tools: 'tools',
    knowledge: 'memory',
    integration: 'notify',
    security: 'security',
    utility: 'workflow',
  })[category] ?? 'tools'
}

function asOnlineRecord(entry) {
  const plugin = {
    name: entry.id,
    owner: entry.author,
    url: entry.repo,
    category: fallbackCategory(entry.category),
    description: { zh: entry.description ?? entry.name, en: entry.descriptionEn ?? entry.nameEn },
    ...(entry.npm === undefined ? {} : { npm: entry.npm }),
    added: '2026-08-22',
  }
  const target = installTargetFor(plugin)
  assert.notEqual(target, null, `legacy entry ${entry.id} must map to an installable source`)
  return { ...plugin, install: `dsh plugin --profile web add ${target}` }
}

function registry(plugins) {
  return { updated: '2026-08-22', count: plugins.length, categories, plugins }
}

function normalizeRepository(value) {
  return value.toLowerCase().replace(/\.git\/?$/u, '').replace(/\/+$/u, '')
}

function coversLegacy(entry, plugins) {
  const repository = normalizeRepository(entry.repo)
  return plugins.some(plugin => plugin.name === entry.id
    || normalizeRepository(plugin.url) === repository
    || (entry.npm !== undefined && plugin.npm === entry.npm))
}

test('installed patched runtime merges the 24 online legacy records and 12 fallbacks into all 36', () => {
  const legacy = legacyCommunityRecords()
  const online = legacy.filter(entry => !FALLBACK_IDS.has(entry.id)).map(asOnlineRecord)
  assert.equal(legacy.length, 36)
  assert.equal(online.length, 24)
  assert.equal(COMMUNITY_FALLBACK_PLUGINS.length, 12)
  assert.deepEqual(new Set(COMMUNITY_FALLBACK_PLUGINS.map(plugin => plugin.name)), FALLBACK_IDS)

  const merged = mergeCommunityFallback(registry(online))
  assert.equal(merged.count, 36)
  assert.equal(merged.plugins.length, 36)
  assert.deepEqual(legacy.filter(entry => !coversLegacy(entry, merged.plugins)), [])
})

test('online name, repository and npm identities win over static fallback records', () => {
  const byName = {
    ...COMMUNITY_FALLBACK_PLUGINS.find(plugin => plugin.name === 'dsh-memoir'),
    url: 'https://github.com/online/dsh-memoir',
    npm: 'online-dsh-memoir',
    install: 'dsh plugin --profile web add online-dsh-memoir',
  }
  const byRepository = {
    ...COMMUNITY_FALLBACK_PLUGINS.find(plugin => plugin.name === 'dsh-chat-summary'),
    name: 'online-chat-summary',
  }
  const byNpm = {
    ...COMMUNITY_FALLBACK_PLUGINS.find(plugin => plugin.name === 'deepseek-harness-auth'),
    name: 'online-auth',
    url: 'https://github.com/online/auth',
  }
  const merged = mergeCommunityFallback(registry([byName, byRepository, byNpm]))

  assert.equal(merged.plugins.find(plugin => plugin.name === 'dsh-memoir'), byName)
  assert.equal(merged.plugins.filter(plugin => normalizeRepository(plugin.url) === normalizeRepository(byRepository.url)).length, 1)
  assert.equal(merged.plugins.filter(plugin => plugin.npm === byNpm.npm).length, 1)
  assert.equal(merged.plugins.length, 12)
})

test('existing market search and category flow can find supplemental records', () => {
  const merged = mergeCommunityFallback(registry([
    asOnlineRecord(legacyCommunityRecords().find(entry => entry.id === 'dsh-data-agent')),
  ]))
  const byDescription = visiblePlugins(merged.plugins, {
    category: 'all', query: 'BM25-ranked', lang: 'en', sort: 'registry',
  })
  const byCategory = visiblePlugins(merged.plugins, {
    category: 'skill', query: 'AmethystLuna', lang: 'en', sort: 'registry',
  })

  assert.deepEqual(byDescription.map(plugin => plugin.name), ['dsh-memoir'])
  assert.deepEqual(byCategory.map(plugin => plugin.name), ['dsh-logicprobe'])
})

test('fallback install metadata is complete, source-verified and malformed rows stay outside the allowlist', () => {
  for (const plugin of COMMUNITY_FALLBACK_PLUGINS) {
    const target = installTargetFor(plugin)
    assert.notEqual(target, null, plugin.name)
    assert.equal(plugin.install, `dsh plugin --profile web add ${target}`)
    assert.match(plugin.url, /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/tree\/[^/]+\/[A-Za-z0-9_./-]+)?$/u)
    assert.ok(plugin.owner.length > 0)
    assert.ok(plugin.description.zh.length > 0)
    assert.ok(plugin.description.en.length > 0)
    assert.ok(categories[plugin.category])
  }

  assert.deepEqual(
    COMMUNITY_FALLBACK_PLUGINS.flatMap(plugin => plugin.npm === undefined ? [] : [plugin.npm]).sort(),
    ['deepseek-harness-auth', 'dsh-history-tree', 'dsh-memoir', 'dsh-worktime-board'],
  )
  assert.equal(COMMUNITY_FALLBACK_PLUGINS.find(plugin => plugin.name === 'dsh-skill-explorer').npm, undefined)
  assert.equal(COMMUNITY_FALLBACK_PLUGINS.find(plugin => plugin.name === 'dsh-skill-fuzzy').npm, undefined)

  const malformedCommand = {
    ...COMMUNITY_FALLBACK_PLUGINS[0],
    name: 'wrong-command',
    url: 'https://github.com/example/wrong-command',
    install: 'dsh plugin --profile web add definitely-not-the-source',
  }
  const malformedUrl = {
    ...COMMUNITY_FALLBACK_PLUGINS[0],
    name: 'wrong-url',
    url: 'https://example.com/not-a-github-plugin',
    install: 'dsh plugin --profile web add wrong-url',
  }
  const merged = mergeCommunityFallback(registry([]), [malformedCommand, malformedUrl])
  assert.deepEqual(merged.plugins, [])
  assert.equal(merged.count, 0)
})

test('deployed web profile has one market section provider and no legacy community navigation', () => {
  const temp = mkdtempSync(join(tmpdir(), 'dshmarket-community-merge-'))
  try {
    const profile = loadProfile('dsh', 'web', desktopPackage, temp)
    const rows = composeEntries([profile.layers.flatMap(layer => layer.patches)])
    assert.deepEqual(
      rows.filter(row => row.name === 'dshmarket' || row.name === '@linxin666/dsh-client-ui-community-plugins'),
      [{ id: 'dsh-market', name: 'dshmarket' }],
    )
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
