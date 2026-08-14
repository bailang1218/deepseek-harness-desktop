# DeepSeek Harness 桌面端

[English](README.md) | 中文

本应用是现有 `dsh web` 产品的 Tauri 桌面载体，不会分叉 Web 客户端或 Agent 运行时。桌面宿主会在操作系统分配的回环端口启动打包后的 CLI，等待 CLI 输出就绪 URL，再让单个 WebView 导航至该来源。

> 这是社区维护的桌面发行版，并非 DeepSeek AI 官方签名安装器。DeepSeek Harness 核心遵循上游 MIT 许可证，桌面封装与安装器由本仓库维护。

## 开发

前置条件包括仓库规定的 Node 与 pnpm 版本、Rust，以及对应平台的 [Tauri 前置依赖](https://v2.tauri.app/start/prerequisites/)。

```sh
pnpm install
pnpm desktop:dev
```

开发模式通过仓库已安装的 `tsx` 运行时启动源码 CLI。关闭桌面应用会停止其拥有的 CLI 进程树。

## 分发构建

```sh
# Windows (default: MSI)
pnpm desktop:build -- --target x86_64-pc-windows-msvc --bundles msi

# macOS (default: DMG)
pnpm desktop:build -- --target aarch64-apple-darwin --bundles dmg

# Linux (default: DEB and AppImage)
pnpm desktop:build -- --target x86_64-unknown-linux-gnu --bundles deb,appimage
```

构建会编译现有 Harness 库和 Web UI，检查 `apps/desktop/package.json` 记录的扁平工作区闭包，部署该生产闭包，下载目标平台的 Node.js 官方压缩包，并依据 Node.js `SHASUMS256.txt` 验证文件。随后，构建会生成可还原包链接的 gzip 压缩包，作为唯一的 Tauri 运行时资源。安装后的应用不要求系统预装 Node.js，也不需要联网安装 dsh 依赖。归档还携带仓库锁定版本的 pnpm JavaScript CLI；`dsh plugin` 会使用内置 Node 直接执行它，不依赖 `cmd.exe` 或机器 `PATH`，第三方包仍以普通 profile 本地依赖的形式保存在 `$DSH_HOME` 下。

Windows MSI 还会嵌入 Microsoft Edge WebView2 离线安装程序。因此，接收方无需预装 Node.js、pnpm、Rust 或 Git，也无需联网下载 WebView2，即可安装并启动应用。这样会让每个 Windows 安装包增加约 127 MB。若使用在线 DeepSeek 服务，仍需网络和该接收方自己的服务凭据；“离线安装”只是不再依赖机器环境的联网下载。

每个应用版本和架构第一次启动时，宿主会显示真实的环境检测、内置运行时安装/修复、系统适配和服务验证进度，同时把运行时解压到应用本地数据目录，并通过原子方式发布就绪标记。Windows 生产归档使用无符号链接、无 junction 的实体依赖树，避免路径信任策略和安全软件拒绝遍历用户创建的装入点。当前 Windows x64 验收机在 Defender 与第三方安全软件同时运行时，首次发布约需两分钟；这是一次性成本，后续启动直接复用该已验证的版本目录。运行 `pnpm desktop:manifest` 可检查已提交的部署根是否仍覆盖 CLI 的完整传递工作区依赖图。

| 操作系统 | 目标架构 | 安装包输出 |
|---|---|---|
| Windows 10 / Server 2016+ | x64 | MSI |
| Windows 10+ | ARM64（预览） | MSI |
| macOS 13.5+ | Intel、Apple 芯片 | DMG |
| Linux | x64、ARM64 | DEB、AppImage |

可手动或通过标签触发的[桌面发布工作流](../../.github/workflows/desktop-release.yml)会在各操作系统的原生 GitHub runner 上构建，并保留可下载的安装包。`desktop-v*` 标签触发的运行还会把安装包附加到 GitHub Release。

标准 Windows 安装器包含安装目录选择页和原生安装进度。应用打开后，如果当前 profile 尚未登记任何工作区，会显示简短的首次使用教程；入口会打开现有目录浏览器，用户可新建文件夹或选择已有工程，并在该工作区中自动开始第一个会话。

桌面回环页面还会显示“打开 CLI 模式”按钮。它会使用内置 Node 运行时，在 Windows Terminal（Windows 备用方案为 PowerShell）、macOS Terminal 或受支持的 Linux 终端中打开，不会向 Web 内容暴露 Tauri IPC。DeepSeek 品牌的交互式 CLI 会要求选择已有或新建工程文件夹，在多次输入间保持同一会话，并提供 `/new`、`/clear`、`/cwd`、`/help` 和 `/exit`。CLI 与桌面 profile 共用已托管的 DeepSeek API 凭据。它的子进程会启动标准 `tui` profile（`dsh-base` 加薄终端传输 bundle），因此用户的 profile/home patch、插件、会话、skills、工具与子代理仍由同一个 Harness Loader 组合，而不是读取桌面端专用的固定插件清单。桌面后台服务始终隐藏窗口，只有用户明确打开 CLI 模式时才会显示终端。

## 进程与导航策略

桌面宿主只允许应用 WebView 访问生成的 `http://127.0.0.1:<port>` 来源。该来源之外的 HTTP 和 HTTPS 链接会在系统浏览器打开，其他导航协议全部拒绝。Web 内容不会获得任何 Tauri 命令或 Shell 权限。

在宿主环境允许时，Windows 会把 Node 进程树放入“宿主关闭即终止”的 Job Object；否则使用显式进程树终止。Linux 使用父进程死亡信号和独立进程组，macOS 在正常退出时使用同样的进程组清理。桌面进程会等待运行时停止后再完成退出。

## 分发限制

本地安装包是未签名的开发产物，可以复制到兼容电脑安装，但 Windows SmartScreen 可能显示“未知发布者”提示。正式分发需要组织持有的 Windows 代码签名以及 Apple 签名与公证凭据；仓库不保存这些秘密。每个操作系统和 CPU 架构都必须使用相匹配的安装包；Windows x64 MSI 不能代替 Windows ARM64、macOS 或 Linux 产物。Linux 安装包在 Ubuntu 22.04 构建，因此该 runner 的 WebKit 与 glibc 版本构成兼容性下限。

Node.js 24 是本发行版较严格的 Windows 兼容边界：x64 需要 Windows 10 / Windows Server 2016 或更高版本，ARM64 需要 Windows 10 或更高版本。0.1.10 已在 Windows 11 x64 验收；Windows 10 x64 与 Windows ARM64 尚待各自原生干净电脑验收。

内置 pnpm 取消的是包管理器前置条件，不代表任意第三方插件都无需环境。纯 JavaScript 包和架构匹配的预编译包可通过随包工具链安装；带原生编译步骤或 Git 依赖的插件仍可能需要匹配的原生制品、Git、Python 或编译工具链。安装插件会执行第三方包的生命周期代码，应只使用可信来源。
