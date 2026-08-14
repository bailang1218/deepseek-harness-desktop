# Agent Note: Tauri desktop carrier

Status: implemented

English | [中文](2026-08-13-tauri-desktop-carrier.zh.md)

## Problem

The Web profile is a local application served by the Node CLI, but a downloaded source checkout or npm command is not a desktop installation. A distributable desktop application must preserve the existing plugin tree, Web transport, user home, and native host capabilities without requiring a second frontend or a machine-wide Node installation.

## Decision

`apps/desktop` is a Tauri v2 carrier around the existing `dsh web` entry path. Release builds bundle an official checksum-verified Node runtime and a `pnpm deploy` production closure; the Rust host starts that CLI with port zero, waits for its loopback readiness URL, and then shows one WebView. The WebView receives no Tauri command permissions and accepts navigation only to its Tauri startup page and the exact announced loopback origin. Runtime preparation happens off the UI thread, so the startup surface remains responsive while a first launch extracts its versioned cache.

The terminal surface is also a protocol client over the canonical CLI rather than a second fixed Agent composition. It boots the standard `tui` profile: `dsh-base` owns the capabilities, a thin bundle adds only the stdio JSON-RPC transport, and profile/home user patches retain their normal precedence. The deploy closure carries the repository-pinned pnpm JavaScript CLI, and `DSH_PNPM_CLI` makes profile plugin operations execute it through the bundled Node without a PATH or command-shell dependency.

Windows MSI builds use Tauri's WebView2 offline installer mode. The installer is larger, but a compatible target computer does not need Internet access to acquire WebView2 or any developer toolchain before first launch.

The WiX install-directory and native progress pages remain enabled. After installation, the startup surface is driven by real host milestones for environment inspection, bundled-runtime installation or repair, link adaptation, and service validation. A profile with neither workspaces nor sessions receives a compact guide that opens the product's existing directory flow to create or choose its first project folder.

The desktop-only query marker enables one CLI-mode button in the Web workspace header. Its custom navigation request is intercepted by the native navigation policy and launches `apps/desktop/cli/dsh-cli.mjs` with the already-installed runtime in a user-visible terminal. The CLI drives a stdio JSON-RPC peer through the SDK client, keeps a session across prompts, and shares the managed DeepSeek credential location. Ordinary desktop Node processes retain `CREATE_NO_WINDOW`; only this explicit action creates a terminal.

The desktop process owns the Node tree. Windows uses a kill-on-close Job Object when assignment succeeds and explicit tree termination otherwise. Linux adds a parent-death signal and process group; macOS uses process-group teardown on ordinary exit. Every normal shutdown waits for the child to reach an exited state.

Target mapping and Node archive selection live in `scripts/desktop-runtime.ts`. Because pnpm's legacy deploy only materializes direct workspace dependencies, `scripts/sync-desktop-runtime-manifest.ts` derives the CLI's complete transitive workspace graph and keeps it as the flat production dependency set in `apps/desktop/package.json`. `scripts/prepare-desktop-runtime.ts` checks that manifest, verifies the archive against Node.js `SHASUMS256.txt`, deploys the built CLI closure, and rejects missing CLI or Web artifacts before Tauri bundling. It serializes physical files plus an explicit link manifest into one gzip resource. The Rust host safely extracts regular files, atomically publishes the versioned directory, recreates links against their final paths, and writes the readiness marker last. The native release workflow builds MSI on Windows, DMG on both macOS architectures, and DEB/AppImage on Linux architectures.

## Alternatives considered

**Require a system Node and global dsh install.** This makes the desktop executable only a launcher, leaves GUI applications dependent on shell PATH behavior, and cannot provide an install-and-run MSI.

**Compile the complete CLI into one Bun or Node SEA executable.** The runtime loads plugin packages, worker entries, frontend files, and platform-specific native addons dynamically. Treating that closure as ordinary resources preserves Node semantics and makes missing assets observable during preparation instead of relying on incomplete static discovery.

**Reimplement the host in Rust and embed the Web files directly.** This would create a second runtime beside the Cordis plugin composition, split persistence and native capabilities, and make the desktop application behavior diverge from `dsh web`.

**Open the loopback service in the user's default browser.** That remains useful for the CLI but does not provide one owned application window, deterministic process cleanup, or installer-native application identity.

## Consequences

Desktop and browser deployments share the same CLI, profiles, storage, settings, plugins, and Web client. Installers are larger because each contains Node and the production package closure; Windows MSI additionally contains the WebView2 offline installer. Startup has no package-download dependency and does not depend on a shell profile. Every operating system must build on its native runner because the WebView and installer formats are platform-specific. Windows MSI and macOS public distribution remain unsigned until release infrastructure supplies organization-owned signing and notarization credentials.

Bundling pnpm removes the package-manager prerequisite, not every possible plugin build prerequisite. Profile plugins stay ordinary packages in the user home; native or git-backed extensions may still require compatible prebuilt artifacts or external build tools, and their lifecycle scripts remain third-party code execution.
