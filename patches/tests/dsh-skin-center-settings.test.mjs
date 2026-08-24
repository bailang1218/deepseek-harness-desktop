import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'

const desktopRequire = createRequire(path.resolve(process.cwd(), 'apps/desktop/package.json'))
const communityRequire = createRequire(desktopRequire.resolve('@linxin666/dsh-web-ui-all/package.json'))
const packageRoot = process.env.DSH_SKIN_CENTER_PACKAGE_ROOT
  ?? path.dirname(communityRequire.resolve('@linxin666/dsh-client-ui-skin-center/package.json'))
const bundlePath = path.join(packageRoot, 'lib', 'client.js')
const bundle = await readFile(bundlePath, 'utf8')

function loadClientBundle() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    runScripts: 'outside-only',
    url: 'http://127.0.0.1/',
    pretendToBeVisual: true,
  })
  let client
  dom.window.__ModuleLoader__ = {
    load(definition) {
      client = definition.factory((id) => {
        if (id === 'react') return {}
        if (id === 'react/jsx-runtime') return {}
        throw new Error(`unexpected client dependency: ${id}`)
      })
    },
  }
  dom.window.eval(bundle)
  assert.ok(client)
  return { dom, client }
}

test('published bundle owns the real reading-comfort UI and release persistence path', () => {
  assert.match(bundle, /function BackgroundEffectsCard/)
  assert.match(bundle, /effectsPresetClear: "Clear"/)
  assert.match(bundle, /effectsPresetClear: "清晰"/)
  assert.match(bundle, /onInput: options\.onPreview/)
  assert.match(bundle, /onChange: options\.onCommit/)
  assert.match(bundle, /"--dsh-range-fill": percent \+ "%"/)
  assert.match(bundle, /false && \/\* @__PURE__ \*\/ .*skin_center_module_css_default\.backgroundRow/s)
})

test('clear, balanced and immersive presets keep stable legacy-field mappings', () => {
  const { dom, client } = loadClientBundle()
  assert.deepEqual({ ...client.resolveBackgroundEffectPreset('clear') }, {
    backgroundOpacity: 0,
    backgroundBlurEmpty: 0,
    backgroundBlurContent: 0,
    inputCardBlur: 0,
  })
  assert.deepEqual({ ...client.resolveBackgroundEffectPreset('balanced') }, {
    backgroundOpacity: 30,
    backgroundBlurEmpty: 4,
    backgroundBlurContent: 6,
    inputCardBlur: 6,
  })
  assert.deepEqual({ ...client.resolveBackgroundEffectPreset('immersive') }, {
    backgroundOpacity: 55,
    backgroundBlurEmpty: 10,
    backgroundBlurContent: 12,
    inputCardBlur: 12,
  })
  dom.window.close()
})

test('legacy settings and explicit zero values are read without schema migration', () => {
  const { dom, client } = loadClientBundle()
  assert.deepEqual({ ...client.readLegacyBackgroundEffects({
    backgroundOpacity: 17,
    backgroundBlurEmpty: 3,
    backgroundBlurContent: 9,
    inputCardBlur: 14,
  }) }, {
    backgroundOpacity: 17,
    backgroundBlurEmpty: 3,
    backgroundBlurContent: 9,
    inputCardBlur: 14,
  })
  assert.deepEqual({ ...client.readLegacyBackgroundEffects({
    backgroundOpacity: 0,
    backgroundBlurEmpty: 0,
    backgroundBlurContent: 0,
    inputCardBlur: 0,
  }) }, {
    backgroundOpacity: 0,
    backgroundBlurEmpty: 0,
    backgroundBlurContent: 0,
    inputCardBlur: 0,
  })
  assert.equal(client.readLegacyBackgroundEffects({}).inputCardBlur, 10)
  dom.window.close()
})

test('preview updates CSS and DOM state without writing, then setAll persists once', () => {
  const { dom, client } = loadClientBundle()
  let section = {
    enabled: true,
    backgroundOpacity: 0,
    backgroundBlurEmpty: 0,
    backgroundBlurContent: 0,
    inputCardBlur: 0,
  }
  const listeners = new Set()
  const writes = []
  const mutations = []
  const scope = {
    getSnapshot: () => ({ value: section }),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(field, value) {
      writes.push({ field, value })
    },
    mutate(fields) {
      mutations.push(fields)
      section = { ...section, ...Object.fromEntries(fields.map(field => [field.field, field.value])) }
      for (const listener of listeners) listener()
      return Promise.resolve()
    },
  }

  const controller = new client.BackgroundController(scope)
  controller.previewAll(client.resolveBackgroundEffectPreset('balanced'))
  assert.equal(writes.length, 0)
  assert.equal(mutations.length, 0)
  assert.equal(dom.window.document.body.style.getPropertyValue('--dsw-skin-scrim'), '0.3')
  assert.equal(dom.window.document.body.style.getPropertyValue('--dsh-input-card-blur'), '6px')
  assert.equal(dom.window.document.body.style.getPropertyValue('--dsh-background-preview-blur'), '4px')

  const content = dom.window.document.createElement('div')
  content.setAttribute('data-chat-anchor-key', 'turn-1')
  dom.window.document.body.appendChild(content)
  client.applyBackgroundEffectsPreview(dom.window.document, client.resolveBackgroundEffectPreset('immersive'))
  assert.equal(dom.window.document.body.style.getPropertyValue('--dsh-background-preview-blur'), '12px')

  controller.setAll(client.resolveBackgroundEffectPreset('immersive'))
  assert.equal(mutations.length, 1)
  assert.deepEqual(Array.from(mutations[0], field => String(field.field)), [
    'backgroundOpacity',
    'backgroundBlurEmpty',
    'backgroundBlurContent',
    'inputCardBlur',
  ])
  assert.equal(writes.length, 0)
  controller.dispose()
  dom.window.close()
})

test('clarity conversion keeps thumb percentages and zero blur in sync', () => {
  const { dom, client } = loadClientBundle()
  assert.equal(client.backgroundBlurToClarity(0), 100)
  assert.equal(client.backgroundBlurToClarity(20), 0)
  assert.equal(client.backgroundClarityToBlur(100), 0)
  assert.equal(client.backgroundClarityToBlur(0), 20)
  assert.deepEqual({ ...client.withUnifiedBackgroundClarity({
    backgroundOpacity: 40,
    backgroundBlurEmpty: 2,
    backgroundBlurContent: 9,
    inputCardBlur: 15,
  }, 75) }, {
    backgroundOpacity: 40,
    backgroundBlurEmpty: 5,
    backgroundBlurContent: 5,
    inputCardBlur: 5,
  })
  dom.window.close()
})
