# Agent Note: Tauri desktop carrier

Status: implemented

[English](2026-08-13-tauri-desktop-carrier.md) | 中文

## Problem

Web profile 是由 Node CLI 提供服务的本地应用，但下载源码仓库或执行 npm 命令并不等于安装桌面应用。可分发的桌面应用必须保留现有插件树、Web 传输、用户主目录和原生宿主能力，同时不能要求维护第二套前端或在系统范围安装 Node。

## Decision

`apps/desktop` 是现有 `dsh web` 入口的 Tauri v2 载体。发布构建会打包经过官方校验和验证的 Node 运行时与 `pnpm deploy` 生产依赖闭包；Rust 宿主以零端口启动该 CLI，等待其回环就绪 URL，然后显示单个 WebView。WebView 不获得任何 Tauri 命令权限，只能导航至 Tauri 启动页和 CLI 明确报告的回环来源。运行时准备工作位于 UI 线程之外，因此首次启动解压版本化缓存时，启动页仍能保持响应。

终端表层同样是 canonical CLI 上的协议客户端，而不是第二套固定 Agent 组合。它启动标准 `tui` profile：能力由 `dsh-base` 持有，薄 bundle 只加入 stdio JSON-RPC 传输，profile/home 用户 patch 继续保持正常优先级。部署闭包携带仓库锁定版本的 pnpm JavaScript CLI，`DSH_PNPM_CLI` 让 profile 插件操作通过内置 Node 执行它，不依赖 PATH 或命令 Shell。

Windows MSI 构建使用 Tauri 的 WebView2 离线安装模式。安装包会更大，但兼容的目标电脑在首次启动前无需联网获取 WebView2，也无需安装任何开发工具链。

WiX 的安装目录选择页和原生进度页保持启用。安装完成后，启动页由宿主的真实里程碑驱动，依次呈现环境检测、内置运行时安装或修复、链接适配和服务验证。对于既没有工作区也没有会话的 profile，界面会显示精简教程，并打开产品现有目录流程，让用户新建或选择第一个工程文件夹。

桌面专用查询标记会在 Web 工作区标题栏启用一个 CLI 模式按钮。它发出的自定义导航请求由原生导航策略拦截，并使用已安装运行时在用户可见终端中启动 `apps/desktop/cli/dsh-cli.mjs`。CLI 通过 SDK 客户端驱动 stdio JSON-RPC 对等运行时，在多轮输入间保持会话，并共用托管的 DeepSeek 凭据位置。普通桌面 Node 进程继续使用 `CREATE_NO_WINDOW`，只有这项明确操作才会创建终端。

桌面进程拥有 Node 进程树。Windows 在分配成功时使用“宿主关闭即终止”的 Job Object，否则使用显式进程树终止；Linux 增加父进程死亡信号和进程组；macOS 在正常退出时使用进程组清理。每次正常关闭都会等待子进程达到退出状态。

目标平台映射与 Node 压缩包选择由 `scripts/desktop-runtime.ts` 管理。由于 pnpm 的旧版部署只会物化直接工作区依赖，`scripts/sync-desktop-runtime-manifest.ts` 会推导 CLI 的完整传递工作区依赖图，并把它作为扁平的生产依赖集合维护在 `apps/desktop/package.json` 中。`scripts/prepare-desktop-runtime.ts` 会检查该清单，根据 Node.js `SHASUMS256.txt` 验证压缩包、部署已构建的 CLI 闭包，并在 Tauri 打包前拒绝缺失的 CLI 或 Web 产物。它把物理文件和显式链接清单序列化为一个 gzip 资源。Rust 宿主会安全解压普通文件，以原子方式发布版本目录，再根据最终路径重建链接，最后才写入就绪标记。原生发布工作流在 Windows 构建 MSI，在两种 macOS 架构构建 DMG，并在 Linux 架构构建 DEB/AppImage。

## Alternatives considered

**要求系统 Node 与全局 dsh 安装。** 这会让桌面可执行文件只成为启动器，使 GUI 应用依赖 Shell PATH 行为，也无法提供安装后即可运行的 MSI。

**把完整 CLI 编译为单个 Bun 或 Node SEA 可执行文件。** 运行时会动态加载插件包、Worker 入口、前端文件和平台专用原生扩展。把该闭包作为普通资源可保留 Node 语义，并在准备阶段明确暴露缺失资产，而不是依赖不完整的静态发现。

**用 Rust 重写宿主并直接嵌入 Web 文件。** 这会在 Cordis 插件组合之外形成第二套运行时，分裂持久化和原生能力，使桌面应用行为偏离 `dsh web`。

**在用户默认浏览器中打开回环服务。** 这种方式仍适用于 CLI，但不能提供单一受控应用窗口、确定性的进程清理和安装程序原生的应用身份。

## Consequences

桌面部署与浏览器部署共享同一套 CLI、profile、存储、设置、插件和 Web 客户端。由于每个安装包都包含 Node 和生产依赖闭包，Windows MSI 还包含 WebView2 离线安装程序，因此体积会增大。启动不依赖下载软件包，也不依赖 Shell profile。WebView 与安装包格式具有平台专属性，因此每个操作系统都必须在原生 runner 上构建。在发布基础设施提供组织持有的签名与公证凭据之前，Windows MSI 和 macOS 公共分发产物保持未签名状态。

随包携带 pnpm 取消的是包管理器前置条件，而不是所有可能的插件构建条件。profile 插件仍是用户主目录中的普通包；原生或 Git 来源扩展可能仍需要兼容的预编译制品或外部构建工具，其生命周期脚本也仍属于第三方代码执行。
