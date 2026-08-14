# DeepSeek Harness Desktop

English | [中文](README.zh.md)

This application is the Tauri desktop carrier for the existing `dsh web` product. It does not fork the Web client or agent runtime: the desktop host starts the packaged CLI on an OS-assigned loopback port, waits for the CLI's readiness URL, and navigates one WebView to that origin.

> This is a community-maintained desktop distribution, not an official DeepSeek AI signed installer. DeepSeek Harness core remains under the upstream MIT license; this repository maintains the carrier and installers.

## Development

Prerequisites are the repository's Node and pnpm versions, Rust, and the platform-specific [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
pnpm install
pnpm desktop:dev
```

Development mode starts the source CLI through the repository's installed `tsx` runtime. Closing the desktop application stops the owned CLI process tree.

## Distribution builds

```sh
# Windows (default: MSI)
pnpm desktop:build -- --target x86_64-pc-windows-msvc --bundles msi

# macOS (default: DMG)
pnpm desktop:build -- --target aarch64-apple-darwin --bundles dmg

# Linux (default: DEB and AppImage)
pnpm desktop:build -- --target x86_64-unknown-linux-gnu --bundles deb,appimage
```

The build compiles the existing Harness libraries and Web UI, verifies the flat
workspace closure recorded in `apps/desktop/package.json`, deploys that
production closure, downloads the target's official Node.js archive, and
verifies it against Node.js `SHASUMS256.txt`. It then creates a link-aware gzip
archive as the single Tauri runtime resource. Installed applications do not
require a system Node.js installation or a network install step for dsh
dependencies. The archive also carries the repository-pinned pnpm JavaScript
CLI. `dsh plugin` runs it with the bundled Node process, without `cmd.exe` or a
machine `PATH` dependency, while third-party packages remain ordinary
profile-local dependencies under `$DSH_HOME`.

Windows MSI bundles also embed the Microsoft Edge WebView2 offline installer.
Recipients can therefore install and launch the application without first
installing Node.js, pnpm, Rust, Git, or downloading WebView2. This adds roughly
127 MB to each Windows installer. Using an online DeepSeek provider still
requires network access and that recipient's provider credentials; the offline
installer only removes machine setup downloads.

On first launch for each application version and architecture, the host shows
real environment-check, bundled-runtime installation/repair, system-adaptation,
and service-validation progress while it extracts the runtime into
application-local data and atomically publishes a readiness marker. The Windows
production archive uses a physical dependency tree with no symlinks or
junctions, avoiding path-trust policies and security products that reject
traversal of user-created mount points. On the current Windows x64 acceptance
machine, with Defender and another security product active, first publication
takes about two minutes; this is a one-time cost. Later launches reuse that
verified versioned directory. Run
`pnpm desktop:manifest` to check that the committed deploy root still covers
the CLI's complete transitive workspace graph.

| Operating system | Targets | Installer output |
|---|---|---|
| Windows 10 / Server 2016+ | x64 | MSI |
| Windows 10+ | ARM64 (preview) | MSI |
| macOS 13.5+ | Intel, Apple Silicon | DMG |
| Linux | x64, ARM64 | DEB, AppImage |

The manual/tagged [desktop release workflow](../../.github/workflows/desktop-release.yml) builds each operating system on its native GitHub runner and retains downloadable installers. Tagged `desktop-v*` runs also attach the installers to a GitHub Release.

The standard Windows installer includes an install-directory page and native
installation progress. After the application opens, a profile with no
registered workspace shows a short first-use guide whose action opens the
existing directory browser; users can create a new folder or select an existing
project, and the first conversation starts in that workspace.

Desktop loopback pages also expose an **Open CLI mode** button. It opens the
bundled Node runtime in Windows Terminal (PowerShell is the Windows fallback),
macOS Terminal, or a supported Linux terminal without exposing Tauri IPC to Web
content. The DeepSeek-branded interactive CLI asks for an existing or new
project folder, keeps one conversation across prompts, and provides `/new`,
`/clear`, `/cwd`, `/help`, and `/exit`. It uses the same managed DeepSeek API
credential as the desktop profile. Its subprocess boots the standard `tui`
profile (`dsh-base` plus the thin terminal transport bundle), so user profile
and home patches, plugins, sessions, skills, tools, and subagents are composed
by the same Harness loader instead of a fixed desktop-only plugin list. The
desktop background service remains windowless; a terminal is shown only when
the user explicitly opens CLI mode.

## Process and navigation policy

The desktop host accepts only the generated `http://127.0.0.1:<port>` origin in its application WebView. HTTP and HTTPS links outside that origin open in the system browser; all other navigation schemes are denied. No Tauri commands or shell permissions are exposed to Web content.

Windows assigns the Node process tree to a kill-on-close Job Object when the host permits it and otherwise uses explicit tree termination. Linux applies a parent-death signal and an isolated process group; macOS uses the same process-group teardown on ordinary exit. Shutdown waits for the runtime to stop before the desktop process returns.

## Distribution limits

Local installers are unsigned development artifacts. They can be copied to and installed on compatible computers, but Windows SmartScreen can show an unknown-publisher warning. Production distribution needs organization-owned Windows code signing and Apple signing/notarization credentials; the repository does not contain those secrets. Each operating system and CPU architecture requires its matching installer; a Windows x64 MSI does not replace the Windows ARM64, macOS, or Linux artifacts. Linux bundles built on Ubuntu 22.04 establish that runner's WebKit and glibc compatibility floor.

Node.js 24 is the strict Windows compatibility boundary carried by this distribution: x64 requires Windows 10 / Windows Server 2016 or newer, while ARM64 requires Windows 10 or newer. The 0.1.10 release is accepted on Windows 11 x64; Windows 10 x64 and Windows ARM64 remain pending native clean-machine acceptance.

The bundled pnpm removes the package-manager prerequisite; it does not make
every third-party plugin environment-free. Pure JavaScript and compatible
prebuilt packages can install through the carried toolchain, while plugins
with native build steps or git dependencies can still require matching native
artifacts, Git, Python, or a compiler toolchain. Installing a plugin executes
third-party package lifecycle code and should be limited to trusted sources.
