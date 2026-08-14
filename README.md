# DeepSeek Harness

English | [中文](README.zh.md)

DeepSeek Harness (`dsh`) is an open-source agent harness developed by [DeepSeek AI](https://deepseek.com).

> The Tauri desktop installers in this repository are a community-maintained MIT-licensed fork, not an official DeepSeek AI signed distribution. Harness core remains upstream-derived; this repository maintains the desktop carrier, installers, and related support.

It uses an architecture where **everything is a plugin**, and is powered by [Cordis](https://github.com/cordiverse/cordis), whose design is described in [_A Programming Paradigm for Spatiotemporal Composability_](https://github.com/cordiverse/paper).

## Developer preview

DeepSeek Harness is currently in _developer preview_ and is iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**

## Run

### Windows desktop distribution (community build)

This branch provides a self-contained Tauri desktop carrier and Windows x64 MSI. The installer bundles Node.js, pnpm, the production Harness Web/CLI runtime, and the WebView2 offline installer; recipients do not need Node.js, pnpm, Rust, or Git preinstalled.

Download the installer matching your system from [GitHub Releases](https://github.com/bailang1218/deepseek-harness-desktop/releases). Windows x64 users can choose `DeepSeek-Harness-Desktop-0.1.10-x64-en-US.msi` or the Chinese-localized `DeepSeek-Harness-Desktop-0.1.10-x64-zh-CN.msi`, then verify it with the release's `SHA256SUMS.txt`.

The bundled Node.js 24 runtime sets the supported Windows floor: x64 releases target Windows 10 / Windows Server 2016 and newer. Windows 11 x64 is locally accepted; Windows 10 x64 is a supported target pending an independent clean-machine pass. Windows ARM64 requires its separately built MSI and remains a preview target until native-machine acceptance is recorded.

On the first launch of each app version and architecture, the desktop host publishes its runtime under `%LOCALAPPDATA%\\com.deepseek.harness.desktop\\runtime`. Materializing more than thirty thousand physical files can take around two minutes on a PC running Defender and another security product. This is a one-time initialization; later launches reuse the versioned directory and its atomic readiness marker. Failures expose Retry, Copy diagnostics, and Open diagnostics directory actions instead of requiring users to inspect a hidden CMD window.

The carrier preserves Harness profiles, patches, plugins, skills, sessions, and project directories; it does not compile Harness into a non-extensible monolithic executable. See the [desktop documentation](apps/desktop/README.md) for source-build instructions and distribution boundaries. The Windows x64 MSI has been exercised locally through cold/warm startup, real Web HTTP, CLI/TUI initialization, bundled pnpm, and owned-process cleanup. macOS, Linux, and ARM64 use native CI build jobs and are not described as stable until they receive equivalent platform testing.

### Run from `npm`

Install `Node.js`, then run:

```sh
npx @deepseek-ai/dsh web
```

The command starts the Web UI, served at `http://127.0.0.1:3080` by default. See [Web UI guide](docs/user/guide/index.md).

### Run from source

To run from a repository checkout:

```sh
git clone https://github.com/deepseek-ai/deepseek-harness.git
cd deepseek-harness
pnpm install
pnpm run build
pnpm dsh web
```

## Community and support

- Feel free to submit feedback or bug reports through [GitHub Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions).
- Add the [`dsh-plugin`](https://github.com/topics/dsh-plugin) topic to your plugin repository for discoverability.
- Join <a href="https://discord.gg/Ycq5dCaS4">DeepSeek Harness Discord community</a>.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Start with the [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

For agents, follow [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
