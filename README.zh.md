# DeepSeek Harness

[English](README.md) | 中文

[![Powered by OrcaRouter](https://img.shields.io/badge/Powered_by-OrcaRouter-2563eb)](https://www.orcarouter.ai/ref/ref_4c07f525a57a19a4e2ce)

DeepSeek Harness（`dsh`）是由 [DeepSeek AI](https://deepseek.com) 开发的开源 agent harness（智能体框架）。

> 本仓库的 Tauri 桌面安装包是社区维护的 MIT 许可分支，并非 DeepSeek AI 官方签名发行版。Harness 核心仍来自上游项目；桌面封装、安装器和相关支持由本仓库维护。

它采用**一切皆插件**的架构，并由 [Cordis](https://github.com/cordiverse/cordis) 驱动，其设计参见论文 [_A Programming Paradigm for Spatiotemporal Composability_](https://github.com/cordiverse/paper)。

## 开发者预览

DeepSeek Harness 目前处于 _开发者预览_ 阶段，正在快速迭代。**未来将出现破坏兼容性的变更。**

## 可选 OrcaRouter 提供方

“模型”页面提供一个默认不启用的可选 **OrcaRouter** 模板。添加该模板后，会使用 `ORCAROUTER_API_KEY` 激活与 OpenAI 兼容的 `https://api.orcarouter.ai/v1` 端点；在此之前，它不会改变默认提供方或模型。

<a id="run"></a>

## 运行

### Windows 桌面版（社区分发）

本分支提供自包含的 Tauri 桌面载体和 Windows x64 MSI。安装包内置 Node.js、pnpm、Harness Web/CLI 生产运行时以及 WebView2 离线安装程序；接收方不需要预装 Node.js、pnpm、Rust 或 Git。

从 [GitHub Releases](https://github.com/bailang1218/deepseek-harness-desktop/releases) 下载与系统匹配的安装包。Windows x64 用户选择 `DeepSeek-Harness-Desktop-0.1.12-x64-zh-CN.msi`（中文安装器）或 `DeepSeek-Harness-Desktop-0.1.12-x64-en-US.msi`（英文安装器），并使用同一 Release 中的 `SHA256SUMS.txt` 校验下载。

内置 Node.js 24 决定了 Windows 最低支持边界：x64 发行版面向 Windows 10 / Windows Server 2016 及以上版本。Windows 11 x64 已完成本机验收；Windows 10 x64 属于支持目标，但仍需独立干净电脑复验。Windows ARM64 必须使用单独构建的 MSI，在 ARM 真机验收记录完成前仍标为预览目标。

每个版本与架构第一次启动时，应用会把内置运行时发布到 `%LOCALAPPDATA%\\com.deepseek.harness.desktop\\runtime`。在开启 Defender 与第三方安全软件的电脑上，首次准备三万多个实体文件可能需要约两分钟；这是一次性初始化，之后会复用带原子就绪标记的版本目录。若初始化失败，启动页提供“重试初始化”“复制诊断信息”和“打开诊断目录”，不会要求用户寻找黑色 CMD 窗口。

桌面端仍然使用 Harness 的 profile、patch、插件、skills、会话和工程目录，不会把 Harness 编译成不可扩展的单体程序。更多说明、源码构建命令和已知分发边界见[桌面端文档](apps/desktop/README.zh.md)。当前 Windows x64 MSI 已做本机冷启动、热启动、Web HTTP、CLI/TUI、内置 pnpm 与进程清理验收；macOS、Linux 与 ARM64 由原生 CI 矩阵构建，在对应平台实测完成前不标为稳定发布。

### 通过 `npm` 运行

安装 `Node.js`，然后运行：

```sh
npx @deepseek-ai/dsh web
```

该命令默认会在 `http://127.0.0.1:3080` 启动 Web UI，本机启动时还会用默认浏览器打开页面。通过 SSH 启动时只打印宿主机 URL，因为本地转发地址由 SSH 客户端或编辑器持有。传入 `--no-open` 可仅运行服务器而不打开浏览器。详见 [Web UI 指南](docs/user/guide/index.zh.md)。

<a id="run-from-source"></a>

### 从源码运行

如需从仓库源码运行：

```sh
git clone https://github.com/deepseek-ai/deepseek-harness.git
cd deepseek-harness
pnpm install
pnpm run build
pnpm dsh web
```

`pnpm run build` 会准备仓库产物。`pnpm dsh web` 会直接使用这些已构建产物，不会重新构建。

## 社区与支持

- 桌面版安装、启动或更新遇到问题，请在[本仓库 Issues](https://github.com/bailang1218/deepseek-harness-desktop/issues) 提交反馈，并附上系统版本、应用版本与诊断信息。
- Harness 核心的使用反馈与功能讨论，请前往[上游 GitHub Discussions](https://github.com/deepseek-ai/deepseek-harness/discussions)。
- 发布插件时，可为仓库添加 [`dsh-plugin`](https://github.com/topics/dsh-plugin) 话题，方便其他用户发现。
- 实时交流可加入 [Discord 社区](https://discord.gg/Ycq5dCaS4)；中文用户也可通过下方入口加入企微群。

### 中文社区

填写[入群问卷](https://trtgsjkv6r.feishu.cn/share/base/form/shrcnIt5twSVdLGD52KJBckGCgg)并添加企微小助手；审核通过后，小助手会发送入群邀请。关注微信公众号可获取项目动态。

<details>
<summary>查看企微小助手、入群问卷与微信公众号二维码</summary>

<table>
  <thead>
    <tr>
      <th align="center">企微小助手</th>
      <th align="center">入群问卷</th>
      <th align="center">微信公众号</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="https://cdn.deepseek.com/harness/readme/community-wecom-assistant.png" alt="DeepSeek Harness 企微小助手二维码" width="180" height="180"></td>
      <td align="center"><a href="https://trtgsjkv6r.feishu.cn/share/base/form/shrcnIt5twSVdLGD52KJBckGCgg"><img src="https://cdn.deepseek.com/harness/readme/community-wecom-survey.png" alt="DeepSeek Harness 入群问卷二维码" width="180" height="180"></a></td>
      <td align="center"><img src="https://cdn.deepseek.com/harness/readme/community-wechat-official-account.png" alt="DeepSeek Harness 团队微信公众号二维码" width="180" height="180"></td>
    </tr>
  </tbody>
</table>

</details>

## 参与贡献

参见 [CONTRIBUTING.md](CONTRIBUTING.zh.md)。

## 开发

请先阅读[开发指南](docs/development.zh.md)与[架构文档](docs/architecture.zh.md)。

面向 agent：请遵循 [AGENTS.md](AGENTS.md)。

## 许可证

[MIT](LICENSE)

第三方依赖及其许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
