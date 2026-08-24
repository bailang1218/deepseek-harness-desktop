import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const desktopRequire = createRequire(path.resolve(process.cwd(), 'apps/desktop/package.json'))
const communityRequire = createRequire(desktopRequire.resolve('@linxin666/dsh-web-ui-all/package.json'))
const packageRoot = process.env.DSH_PET_PACKAGE_ROOT
  ?? path.dirname(communityRequire.resolve('@linxin666/dsh-pet/package.json'))
const moduleUrl = (file) => pathToFileURL(path.join(packageRoot, file)).href
const drag = await import(moduleUrl('lib/drag-state.js'))
const pet = await import(moduleUrl('lib/index.js'))
const rustPetHostSource = await readFile(
  path.resolve(process.cwd(), 'apps/desktop/src-tauri/src/pet.rs'),
  'utf8',
)

test('compiled PetSprite owns one window pointer stream', async () => {
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  assert.match(client, /setPointerCapture\?\./)
  assert.match(client, /releasePointerCapture\?\./)
  assert.match(client, /window\.addEventListener\("pointermove"/)
  assert.match(client, /window\.addEventListener\("pointerup"/)
  assert.match(client, /window\.addEventListener\("pointercancel"/)
  assert.match(client, /window\.addEventListener\("blur"/)
  assert.match(client, /onLostPointerCapture: onPointerUp/)
  assert.match(client, /"data-dsh-pet-drag-state": dragState/)
  assert.doesNotMatch(client, /onPointerMove:\s*onPointerMove/)
  assert.doesNotMatch(client, /onPointerCancel:\s*onPointerCancel/)
})

test('drag machine keeps the threshold neutral and reverses by continuous movement', () => {
  const machine = new drag.PetDragStateMachine()
  assert.equal(machine.begin(), 'Dragging')
  assert.equal(machine.move(8), 'Dragging')
  assert.equal(machine.move(-8), 'Dragging')
  assert.equal(machine.move(-9), 'DraggingLeft')
  assert.equal(machine.move(-40), 'RunningLeft')
  assert.equal(machine.move(-33), 'RunningLeft')
  assert.equal(machine.move(-31), 'DraggingRight')
  assert.equal(machine.move(-20), 'RunningRight')
  assert.equal(machine.release(), 'Released')
  assert.equal(machine.reset(), 'Idle')
})

test('drag coordinates remain in CSS pixels and bounded', () => {
  assert.equal(drag.cssPointerDelta(100, 140), 40)
  assert.deepEqual(
    drag.clampPetPosition({ right: -10, bottom: 999 }, {
      viewportWidth: 800,
      viewportHeight: 600,
      spriteWidth: 160,
      spriteHeight: 200,
    }),
    { right: 0, bottom: 400 },
  )
})

test('compiled resolver loads Nami-style v2 atlases without rejecting 8x11', async () => {
  const bundle = await readFile(path.join(packageRoot, 'lib/index.js'), 'utf8')
  assert.match(bundle, /source\.spriteVersionNumber === 2 \? 11 : 9/)
  assert.match(bundle, /Array\.isArray\(source\.frames\) \? source\.frames : source\.frame/)
  assert.match(bundle, /source\.tracks \?\? source\.animations/)

  const resolved = pet.resolvePetManifest({
    id: 'nami',
    displayName: 'Nami',
    spriteVersionNumber: 2,
    spritesheetPath: 'spritesheet.webp',
    frame: [6, 8, 8, 4, 5, 8, 6, 6, 6],
    animations: { 'running-left': { durations: [100, 100] } },
  }, path.join(packageRoot, 'assets', 'nami-fixture'))
  assert.ok(resolved)
  assert.equal(resolved.atlasRows, 11)
  assert.deepEqual(resolved.rows, [6, 8, 8, 4, 5, 8, 6, 6, 6])
  assert.deepEqual(resolved.tracks['running-left'].durations, Array(8).fill(100))
})

test('window role parser and injected DSH bridge keep a safe browser fallback', () => {
  assert.equal(pet.parsePetWindowRole(''), 'embedded')
  assert.equal(pet.parsePetWindowRole('?dsh-pet-host=external'), 'external-main')
  assert.equal(pet.parsePetWindowRole('?dsh-pet-window=1'), 'pet-window')
  assert.equal(
    pet.parsePetWindowRole('?dsh-pet-host=external&dsh-pet-window=1'),
    'pet-window',
  )
  assert.equal(
    pet.resolvePetWindowRole('', { __DSH_PET_HOST__: { role: 'pet' } }),
    'pet-window',
  )
  assert.equal(
    pet.resolvePetWindowRole('?dsh-pet-window=1', { __DSH_PET_HOST__: { role: 'main' } }),
    'external-main',
  )
  assert.equal(
    pet.resolvePetWindowRole('?dsh-pet-host=external', { __DSH_PET_HOST__: { role: 'pet' } }),
    'pet-window',
  )
  assert.equal(
    pet.resolvePetWindowRole('?dsh-pet-window=1', {}),
    'pet-window',
  )

  const fallback = pet.createPetHostBridge({})
  assert.equal(fallback.available, false)
  assert.equal(fallback.role, undefined)
  assert.equal(fallback.beginDrag(), false)
  assert.equal(fallback.moveBy(10, -4), false)
  assert.equal(fallback.resizeTo(200, 220), false)
  assert.equal(fallback.setVisible(false), false)
  assert.equal(fallback.setInputPassthrough(false), false)

  const calls = []
  const bridge = pet.createPetHostBridge({
    __DSH_PET_HOST__: {
      version: 1,
      role: 'pet',
      beginDrag() { calls.push(['beginDrag']) },
      moveBy(dx, dy) { calls.push(['moveBy', dx, dy]); return true },
      resizeTo(width, height) { calls.push(['resizeTo', width, height]); return true },
      setVisible(visible) { calls.push(['setVisible', visible]) },
      setInputPassthrough(passthrough) { calls.push(['setInputPassthrough', passthrough]) },
    },
  })
  assert.equal(bridge.available, true)
  assert.equal(bridge.role, 'pet')
  assert.equal(bridge.beginDrag(), true)
  assert.equal(bridge.moveBy(-12.5, 4), true)
  assert.equal(bridge.resizeTo(199.2, 210.1), true)
  assert.equal(bridge.setVisible(false), true)
  assert.equal(bridge.setInputPassthrough(true), true)
  assert.equal(bridge.moveBy(Number.NaN, 1), false)
  assert.equal(bridge.resizeTo(200, Number.POSITIVE_INFINITY), false)
  assert.deepEqual(calls, [
    ['beginDrag'],
    ['moveBy', -12.5, 4],
    ['resizeTo', 199.2, 210.1],
    ['setVisible', false],
    ['setInputPassthrough', true],
  ])

  const mainCalls = []
  const main = pet.createPetHostBridge({
    __DSH_PET_HOST__: {
      version: 1,
      role: 'main',
      setVisible(visible) { mainCalls.push(visible) },
    },
  })
  assert.equal(main.role, 'main')
  assert.equal(main.setVisible(true), true)
  assert.equal(main.beginDrag(), false)
  assert.equal(main.resizeTo(220, 240), false)
  assert.deepEqual(mainCalls, [true])
})

test('frontend bridge matches the literal Rust HOST protocol and invents no IPC', async () => {
  const runtime = await readFile(path.join(packageRoot, 'lib/index.js'), 'utf8')
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  const petScript = rustPetHostSource.match(/const PET_BRIDGE_SCRIPT: &str = r#"([\s\S]*?)"#;/)?.[1]
  const mainScript = rustPetHostSource.match(/MAIN_PET_BRIDGE_SCRIPT: &str = r#"([\s\S]*?)"#;/)?.[1]
  assert.ok(petScript)
  assert.ok(mainScript)

  for (const signature of [
    'beginDrag()',
    'moveBy(deltaX, deltaY)',
    'resizeTo(width, height)',
    'setVisible(visible)',
    'setInputPassthrough(passthrough)',
  ]) assert.match(petScript, new RegExp(signature.replace(/[()]/g, '\\$&')))
  assert.match(mainScript, /role: 'main',[\s\S]*setVisible\(visible\)/)
  assert.doesNotMatch(mainScript, /beginDrag|moveBy|resizeTo|setInputPassthrough/)

  assert.match(runtime, /environment\.__DSH_PET_HOST__/)
  assert.deepEqual(
    Object.keys(pet.createPetHostBridge({})).sort(),
    ['available', 'beginDrag', 'moveBy', 'resizeTo', 'role', 'setInputPassthrough', 'setVisible'],
  )
  assert.doesNotMatch(runtime, /openSession/)
  assert.doesNotMatch(client, /petHostBridge\.openSession|petHostBridge\.show/)
  assert.match(client, /sessions\.open\(sessionId\)/)
})

test('pet-window bundle hides the shell, synchronizes visibility, and resizes pet chrome', async () => {
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  assert.match(client, /query\.get\("dsh-pet-window"\) === "1"/)
  assert.match(client, /query\.get\("dsh-pet-host"\) === "external"/)
  assert.match(client, /dsh-pet-window-guard/)
  assert.match(client, /overflow:hidden!important;background:transparent!important/)
  assert.match(client, /body>\*:not\(\[data-dsh-pet-root\]\):not\(\[data-dsh-pet-window-content\]\)\{display:none!important\}/)
  assert.match(client, /root\.dataset\.dshPetWindow = "1"/)
  assert.match(client, /petHostBridge\.setInputPassthrough\(false\)/)
  assert.match(client, /petHostBridge\.setVisible\(visible\)/)
  assert.match(client, /syncPetWindowVisible\(\);\s*const shouldMountUi = enabled\(\) \|\| PET_WINDOW_ROLE === "external-main"/)
  assert.match(client, /hostBridge\?\.resizeTo\(/)
  assert.doesNotMatch(client, /devicePixelRatio/)
  assert.match(client, /observer\?\.observe\(bubbleRef\.current\)/)
  assert.match(client, /bubblePresent,\s*hovered,\s*renaming,\s*stackOpen/)
  assert.match(client, /"data-dsh-pet-window-content": props\.petWindow === true/)
})

test('external main renders its launcher before every sprite branch', async () => {
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  const external = client.indexOf('if (props.windowRole === "external-main")')
  const visibleSprite = client.indexOf('if (visible) return', external)
  assert.ok(external >= 0)
  assert.ok(visibleSprite > external)
  assert.match(client, /"data-dsh-part": "pet-window-launcher"/)
  assert.match(client, /props\.showPetWindow\(\)/)
})

test('pet-window reply bubbles are status text and never navigate its hidden shell', async () => {
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  assert.match(
    client,
    /onOpenSession: props\.windowRole === "pet-window" \? void 0 : props\.openSession/,
  )
  assert.match(
    client,
    /props\.onOpenSession === void 0 \?[\s\S]*?\("div", \{[\s\S]*?role: "status",[\s\S]*?"aria-live": "polite"/,
  )
  assert.match(client, /if \(PET_WINDOW_ROLE === "pet-window"\) return;[\s\S]*?sessions\.open\(sessionId\)/)
  assert.doesNotMatch(client, /petHostBridge\.openSession|__DSH_PET_HOST__[^\n]*openSession/)
})

test('native drag enters a direction before handing pointer control to the host', async () => {
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  const moveStart = client.indexOf('const onPointerMove =')
  const stateMove = client.indexOf('dragMachineRef.current.move(dx)', moveStart)
  const nativeDrag = client.indexOf('props.hostBridge?.beginDrag()', moveStart)
  assert.ok(moveStart >= 0)
  assert.ok(stateMove > moveStart)
  assert.ok(nativeDrag > stateMove)
  assert.match(client, /Math\.abs\(dx\) > 8/)
  assert.match(client, /if \(drag\.hostManaged\) return/)
})

test('pet settings expose only the concise user controls', async () => {
  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  assert.match(client, /id: "settings-pet-master"/)
  assert.match(client, /props\.edit\("enabled", value\)/)
  assert.match(client, /props\.edit\("visible", value\)/)
  assert.match(client, /id: "settings-pet-pet"/)
  assert.match(client, /type: "range"/)
  assert.match(client, /id: "settings-pet-status-bubbles"/)
  assert.doesNotMatch(client, /id: "settings-pet-right"/)
  assert.doesNotMatch(client, /id: "settings-pet-bottom"/)
})

test('assistant/message projects only compact committed text into reply bubbles', async () => {
  const message = {
    content: [
      { type: 'reasoning', text: 'SECRET_REASONING' },
      { type: 'tool-call', name: 'shell', arguments: 'SECRET_TOOL_ARGUMENTS' },
      { type: 'text', text: '# 完成\n\n已修复 **桌宠窗口**，见 [结果](https://example.invalid/private).' },
    ],
  }
  const reply = pet.assistantReplyFromMessage(message)
  assert.equal(reply, '完成 已修复 桌宠窗口，见 结果.')
  assert.doesNotMatch(reply, /SECRET|https?:\/\//)

  const transition = pet.projectOfficialEvent({
    type: 'assistant/message',
    data: { message },
  }, pet.emptyProjectionRuntime(), 10)
  assert.equal(transition.assistantReply, reply)
  assert.equal(transition.input.phase, 'review')

  const english = pet.compactAssistantReply('**Done.** [Open result](https://example.invalid)')
  assert.equal(english, 'Done. Open result')
  const truncated = pet.compactAssistantReply('测'.repeat(220))
  assert.equal(Array.from(truncated).length, 160)
  assert.ok(truncated.endsWith('…'))

  const client = await readFile(path.join(packageRoot, 'lib/client.js'), 'utf8')
  assert.match(client, /session\.assistantReply !== void 0/)
  assert.match(client, /speaksReply \? session\.assistantReply/)
  const server = await readFile(path.join(packageRoot, 'lib/index.js'), 'utf8')
  assert.match(server, /assistantReplyFromMessage\(event\.data\.message\)/)
  assert.match(server, /freshReply \?\? perSession\.bubble/)
})
