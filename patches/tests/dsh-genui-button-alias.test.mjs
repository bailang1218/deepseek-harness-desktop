import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'

const desktopRequire = createRequire(path.resolve(process.cwd(), 'apps/desktop/package.json'))
const packageRoot = path.dirname(desktopRequire.resolve('@omdsh-dev/dsh-genui/package.json'))

test('GenUI normalizes legacy button text to the canonical label', async () => {
  const source = await readFile(path.join(packageRoot, 'src/client/guard.ts'), 'utf8')
  assert.match(
    source,
    /const label = str\(v\.label, GENUI_LIMITS\.maxString\) \?\? str\(v\.text, GENUI_LIMITS\.maxString\)/,
  )
  assert.match(source, /type 'button' requires label or text \(string\)/)

  // The desktop loads the prebuilt client bundle, so pin the runtime artifact too.
  const bundle = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  const buttonCase = bundle.indexOf('case`button`')
  assert.notEqual(buttonCase, -1)
  const guardSnippet = bundle.slice(buttonCase, buttonCase + 500)
  assert.match(guardSnippet, /\.label/)
  assert.match(guardSnippet, /\?\?[^;{}]*\.text/)
})
