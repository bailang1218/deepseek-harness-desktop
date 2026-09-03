# DeepSeek Harness

English | [中文](README.zh.md)

[![Powered by OrcaRouter](https://img.shields.io/badge/Powered_by-OrcaRouter-2563eb)](https://www.orcarouter.ai/ref/ref_4c07f525a57a19a4e2ce)

DeepSeek Harness (`dsh`) is an open-source agent harness developed by [DeepSeek AI](https://deepseek.com).

> The Tauri desktop installers in this repository are a community-maintained MIT-licensed fork, not an official DeepSeek AI signed distribution. Harness core remains upstream-derived; this repository maintains the desktop carrier, installers, and related support.

It uses an architecture where **everything is a plugin**, and is powered by [Cordis](https://github.com/cordiverse/cordis), whose design is described in [_A Programming Paradigm for Spatiotemporal Composability_](https://github.com/cordiverse/paper).

## Developer preview

DeepSeek Harness is currently in _developer preview_ and is iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**

## Optional OrcaRouter provider

The Models page includes an inactive, optional **OrcaRouter** provider template. Adding it activates the OpenAI-compatible `https://api.orcarouter.ai/v1` endpoint with an `ORCAROUTER_API_KEY`; until then, it does not change the default provider or model.

## Run

### Windows desktop distribution (community build)

This branch provides a self-contained Tauri desktop carrier and Windows x64 MSI. The installer bundles Node.js, pnpm, the production Harness Web/CLI runtime, and the WebView2 offline installer; recipients do not need Node.js, pnpm, Rust, or Git preinstalled.

Download the installer matching your system from [GitHub Releases](https://github.com/bailang1218/deepseek-harness-desktop/releases). Windows x64 users can choose `DeepSeek-Harness-Desktop-0.1.12-x64-en-US.msi` or the Chinese-localized `DeepSeek-Harness-Desktop-0.1.12-x64-zh-CN.msi`, then verify it with the release's `SHA256SUMS.txt`.

The bundled Node.js 24 runtime sets the supported Windows floor: x64 releases target Windows 10 / Windows Server 2016 and newer. Windows 11 x64 is locally accepted; Windows 10 x64 is a supported target pending an independent clean-machine pass. Windows ARM64 requires its separately built MSI and remains a preview target until native-machine acceptance is recorded.

On the first launch of each app version and architecture, the desktop host publishes its runtime under `%LOCALAPPDATA%\\com.deepseek.harness.desktop\\runtime`. Materializing more than thirty thousand physical files can take around two minutes on a PC running Defender and another security product. This is a one-time initialization; later launches reuse the versioned directory and its atomic readiness marker. Failures expose Retry, Copy diagnostics, and Open diagnostics directory actions instead of requiring users to inspect a hidden CMD window.

The carrier preserves Harness profiles, patches, plugins, skills, sessions, and project directories; it does not compile Harness into a non-extensible monolithic executable. See the [desktop documentation](apps/desktop/README.md) for source-build instructions and distribution boundaries. The Windows x64 MSI has been exercised locally through cold/warm startup, real Web HTTP, CLI/TUI initialization, bundled pnpm, and owned-process cleanup. macOS, Linux, and ARM64 use native CI build jobs and are not described as stable until they receive equivalent platform testing.

### Run from `npm`

Install `Node.js`, then run:

```sh
npx @deepseek-ai/dsh web
```

The command starts the Web UI at `http://127.0.0.1:3080` by default and opens it in the default browser for a local launch. An SSH launch only prints the host URL because the SSH client or editor owns the local forwarded address. Pass `--no-open` to run the server without opening a browser. See [Web UI guide](docs/user/guide/index.md).

### Run from source

To run from a repository checkout:

```sh
git clone https://github.com/deepseek-ai/deepseek-harness.git
cd deepseek-harness
pnpm install
pnpm run build
pnpm dsh web
```

`pnpm run build` prepares the repository artifacts. `pnpm dsh web` uses those built artifacts without rebuilding.

## Community and support

- For desktop installation, startup, or update problems, open an issue in [this repository](https://github.com/bailang1218/deepseek-harness-desktop/issues) and include the Windows version, app version, and diagnostics.
- For Harness core usage and feature discussions, use the [upstream GitHub Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions).
- When publishing a plugin, add the [`dsh-plugin`](https://github.com/topics/dsh-plugin) topic so other users can find it.
- For real-time chat, join the [Discord community](https://discord.gg/Ycq5dCaS4). Chinese-speaking users can also join the WeCom group below.

### Chinese community

Complete the [join request form](https://trtgsjkv6r.feishu.cn/share/base/form/shrcnIt5twSVdLGD52KJBckGCgg) and add the WeCom assistant. After approval, the assistant will send a group invitation. Follow the official WeChat account for project updates.

<details>
<summary>Show the WeCom assistant, join request, and official WeChat account QR codes</summary>

<table>
  <thead>
    <tr>
      <th align="center">WeCom assistant</th>
      <th align="center">Join request</th>
      <th align="center">Official WeChat account</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="assets/community-wecom-assistant.png" alt="DeepSeek Harness WeCom assistant QR code" width="180" height="180"></td>
      <td align="center"><a href="https://trtgsjkv6r.feishu.cn/share/base/form/shrcnIt5twSVdLGD52KJBckGCgg"><img src="assets/community-wecom-survey.png" alt="DeepSeek Harness join request QR code" width="180" height="180"></a></td>
      <td align="center"><img src="assets/community-wechat-official-account.png" alt="DeepSeek Harness official WeChat account QR code" width="180" height="180"></td>
    </tr>
  </tbody>
</table>

</details>

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Start with the [development guide](docs/development.md) and [architecture documentation](docs/architecture.md).

For agents, follow [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)

Third-party dependencies and their licenses are disclosed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
