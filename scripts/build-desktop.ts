/** Run the Tauri desktop development or release entry path from the repository root. */

import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { parseRustHost, resolveDesktopTarget } from './desktop-runtime.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function run(program: string, args: string[], env?: NodeJS.ProcessEnv): string {
  const result = spawnSync(program, args, {
    cwd: root,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    stdio: 'inherit',
    windowsHide: false,
  })
  if (result.status !== 0) {
    throw new Error(`${program} ${args.join(' ')} failed with status ${result.status ?? 'unknown'}`)
  }
  return ''
}

function capture(program: string, args: string[]): string {
  const result = spawnSync(program, args, { cwd: root, encoding: 'utf8', windowsHide: true })
  if (result.status !== 0) throw new Error(result.stderr || `${program} failed`)
  return result.stdout
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name)
  if (index >= 0) return args[index + 1]
  return args.find(argument => argument.startsWith(`${name}=`))?.slice(name.length + 1)
}

function runPnpm(args: string[], env?: NodeJS.ProcessEnv): string {
  const pnpmCli = process.env.npm_execpath
  if (pnpmCli === undefined) {
    throw new Error('pnpm CLI path is unavailable; run this builder through a `pnpm desktop:*` script')
  }
  return run(process.execPath, [pnpmCli, ...args], env)
}

/** Keep release panic/source metadata useful without exposing the builder's account path. */
function releaseRustEnvironment(): NodeJS.ProcessEnv {
  const separator = '\u001f'
  const inherited = process.env.CARGO_ENCODED_RUSTFLAGS?.split(separator).filter(Boolean)
    ?? process.env.RUSTFLAGS?.trim().split(/\s+/u).filter(Boolean)
    ?? []
  return {
    CARGO_ENCODED_RUSTFLAGS: [
      ...inherited,
      `--remap-path-prefix=${homedir()}=.`,
    ].join(separator),
  }
}

const [mode = 'build', ...args] = process.argv.slice(2)
if (mode === 'dev') {
  runPnpm(['--filter', '@deepseek-ai/dsh-desktop', 'exec', 'tauri', 'dev'], {
    DSH_DESKTOP_REPO_ROOT: root,
  })
} else if (mode === 'build') {
  const target = resolveDesktopTarget(option(args, '--target') ?? parseRustHost(capture('rustc', ['-vV'])))
  const bundles = option(args, '--bundles') ?? target.bundles
  runPnpm(['run', 'build'])
  runPnpm(['run', 'desktop:prepare', '--', '--target', target.triple])
  runPnpm([
    '--filter', '@deepseek-ai/dsh-desktop',
    'exec', 'tauri', 'build',
    '--target', target.triple,
    '--bundles', bundles,
  ], releaseRustEnvironment())
} else {
  throw new Error(`unknown desktop mode ${mode}; expected dev or build`)
}
