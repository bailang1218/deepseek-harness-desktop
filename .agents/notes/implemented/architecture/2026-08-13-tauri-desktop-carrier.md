# Agent Note: Tauri desktop carrier

Status: implemented

English | [中文](2026-08-13-tauri-desktop-carrier.zh.md)

## Problem

The Web profile is a local application served by the Node CLI, but a downloaded source checkout or npm command is not a desktop installation. A distributable desktop application must preserve the existing plugin tree, Web transport, user home, and native host capabilities without requiring a second frontend or a machine-wide Node installation.

## Decision

The desktop dependency manifest is a deployment closure, like the Python runtime manifest, so Knip excludes that workspace from JavaScript import reachability. The TUI bundle explicitly retains its JSON-RPC server dependency loaded through the YAML patch. Runtime packaging and profile tests validate these dynamic dependencies.

The desktop carrier keeps its independent installer version and is excluded from the core `dsh` npm release family. Core release verification still requires every selected core member to share one version; desktop installer releases retain their own tags and artifacts.

`apps/desktop` is a Tauri v2 carrier around the existing `dsh web` entry path. The product closure follows the repository's official DeepSeek Harness 0.1.0-rc.8 source tree, while the carrier and `tui` bundle remain local distribution packages. Release builds bundle an official checksum-verified Node runtime and a `pnpm deploy` production closure; the Rust host starts that CLI with port zero and `--no-open`, waits for its loopback readiness URL, and then shows the workspace WebView without handing the same page to the system browser. A second, transparent WebView hosts the desktop pet independently of the workspace window. Both WebViews accept navigation only to the exact announced loopback origin, and neither receives the general Tauri command, shell, filesystem, or process API. Runtime preparation happens off the UI thread, so the startup surface remains responsive while a first launch extracts its versioned cache.

The terminal surface is also a protocol client over the canonical CLI rather than a second fixed Agent composition. It boots the standard `tui` profile: `dsh-base` owns the capabilities, a thin bundle adds only the stdio JSON-RPC transport, and profile/home user patches retain their normal precedence. The deploy closure carries the repository-pinned pnpm JavaScript CLI, and `DSH_PNPM_CLI` makes profile plugin operations execute it through the bundled Node without a PATH or command-shell dependency.

Windows MSI builds use Tauri's WebView2 offline installer mode. The installer is larger, but a compatible target computer does not need Internet access to acquire WebView2 or any developer toolchain before first launch. When a checkout path contains a WiX-unsafe XML character, the build stages Cargo output in a stable system temporary directory and copies the finished bundles back to the repository's standard target directory; this avoids Tauri's unescaped generated artwork, executable, and WebView2 paths without relocating the source tree.

The WiX install-directory and native progress pages remain enabled. After installation, a redesigned startup surface is driven by real host milestones for environment inspection, bundled-runtime installation or repair, link adaptation, and service validation. The first successful service validation atomically publishes a user-level completion marker. Later launches keep the startup WebView hidden while the versioned runtime and local service start, then show the workspace directly; failures reveal the recovery state. An existing versioned runtime readiness marker migrates installations created before the user-level marker. A profile with neither workspaces nor sessions receives a compact guide that opens the product's existing directory flow to create or choose its first project folder.

The desktop-only query marker enables one CLI-mode button in the Web workspace header. Its custom navigation request is intercepted by the native navigation policy and launches `apps/desktop/cli/dsh-cli.mjs` with the already-installed runtime in a user-visible terminal. The CLI drives a stdio JSON-RPC peer through the SDK client, keeps a session across prompts, and shares the managed DeepSeek credential location. Ordinary desktop Node processes retain `CREATE_NO_WINDOW`; only this explicit action creates a terminal.

The workspace URL carries `dsh-pet-host=external`, while the independent window carries `dsh-pet-window=1`. The first keeps pet settings and its compact launcher in the workspace without mounting an embedded sprite; the second renders only the pet and reply bubbles on a transparent, frameless, always-on-top, taskbar-free surface. The host injects a frozen `window.__DSH_PET_HOST__` bridge implemented by denied `dsh-pet://` navigations rather than Tauri IPC. Rust validates the caller window label and every finite geometry argument: the workspace may only show or hide the pet, while only the pet window may start native dragging, move, resize, or change cursor passthrough. Window geometry is converted from CSS pixels with the active scale factor and keeps a usable target visible across negative-origin and mixed-DPI monitors.

The desktop process owns the Node tree and registers the official Tauri single-instance plugin before other plugins. A later invocation focuses the existing visible window instead of starting a second Web profile. One worker owns runtime preparation, process launch, readiness waiting, navigation, and final cleanup; stdout and stderr both feed the readiness channel. A failed or timed-out startup stops the child before exposing retry actions, and duplicate retry requests cannot split ownership across workers. Windows uses a kill-on-close Job Object when assignment succeeds and explicit tree termination otherwise. Linux adds a parent-death signal and process group; macOS uses process-group teardown on ordinary exit. Every normal shutdown waits for the child to reach an exited state.

Target mapping and Node archive selection live in `scripts/desktop-runtime.ts`. Because pnpm's legacy deploy only materializes direct workspace dependencies, `scripts/sync-desktop-runtime-manifest.ts` derives the CLI's complete transitive workspace graph and keeps it as the flat production dependency set in `apps/desktop/package.json`. `scripts/prepare-desktop-runtime.ts` checks that manifest, verifies the archive against Node.js `SHASUMS256.txt`, deploys the built CLI closure, and rejects missing CLI or Web artifacts before Tauri bundling. Direct dependencies that legacy deploy leaves beside its source root are restored by copying their already-installed package bytes without package-local `node_modules`; preparation does not repack workspace ranges whose local links a clean deploy may prune. It serializes physical files plus an explicit link manifest into one gzip resource. The Rust host safely extracts regular files, atomically publishes the versioned directory, recreates links against their final paths, and writes the readiness marker last. The native release workflow builds MSI on Windows, DMG on both macOS architectures, and DEB/AppImage on Linux architectures.

## Alternatives considered

**Require a system Node and global dsh install.** This makes the desktop executable only a launcher, leaves GUI applications dependent on shell PATH behavior, and cannot provide an install-and-run MSI.

**Compile the complete CLI into one Bun or Node SEA executable.** The runtime loads plugin packages, worker entries, frontend files, and platform-specific native addons dynamically. Treating that closure as ordinary resources preserves Node semantics and makes missing assets observable during preparation instead of relying on incomplete static discovery.

**Reimplement the host in Rust and embed the Web files directly.** This would create a second runtime beside the Cordis plugin composition, split persistence and native capabilities, and make the desktop application behavior diverge from `dsh web`.

**Open the loopback service in the user's default browser.** That remains useful for the CLI but does not provide one owned application window, deterministic process cleanup, or installer-native application identity.

## Consequences

Desktop and browser deployments share the same CLI, profiles, storage, settings, plugins, and Web client. Installers are larger because each contains Node and the production package closure; Windows MSI additionally contains the WebView2 offline installer. Startup has no package-download dependency and does not depend on a shell profile. Every operating system must build on its native runner because the WebView and installer formats are platform-specific. Windows MSI and macOS public distribution remain unsigned until release infrastructure supplies organization-owned signing and notarization credentials.

Only the first successful initialization presents progress during ordinary operation. A later launch can remain invisible for the duration of local service startup; if startup fails, the window appears with diagnostics instead of leaving a background child running. Single-instance enforcement gives up simultaneous desktop profiles within one operating-system user session; CLI and browser deployments remain available for deliberate parallel use.

Bundling pnpm removes the package-manager prerequisite, not every possible plugin build prerequisite. Profile plugins stay ordinary packages in the user home; native or git-backed extensions may still require compatible prebuilt artifacts or external build tools, and their lifecycle scripts remain third-party code execution.

The pet window is a compact rectangle rather than a per-pixel native hit-test surface. Its browser half resizes the rectangle with the sprite and bubbles to minimize transparent click interception; Windows WebView cannot make arbitrary transparent subregions independently clickable and click-through.
