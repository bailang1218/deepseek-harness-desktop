# Agent Note: 桌面端社区插件市场与技能中心

Status: implemented

[English](2026-08-22-desktop-community-marketplaces.md) | 中文

## 问题

桌面 Web profile 原本只有内置插件的配置和列表页面；新安装的桌面运行时没有把社区插件发现和技能发现入口作为已交付能力固定下来。桌面 bundle 校验和文档也只记录了原有的社区 bundle 集合。

## 决策

保留 `dshmarket` 作为唯一插件市场，因为它已经使用 profile 包管理器，并提供带来源约束的目录、安装、更新、卸载和启停操作。在线注册表成功加载后，会补入上游目录仍缺失、但内嵌社区索引原本包含的 12 条已验证记录；在线条目按名称、仓库或 npm 身份优先，只有来源有效的补充记录才能进入既有搜索、分类、卡片和安装流程。加入 `dsh-skill-hub` 0.2.5 作为技能市场和管理器，因为它使用官方 skill 注册表，并支持 GitHub 导入、诊断、启停和更新。两者都作为桌面 Web profile 的安装所有层；用户安装的包仍位于用户自己的 profile 中。

桌面依赖闭包、运行时归档校验、第三方声明、双语 README 和运行时 bundle 测试均纳入技能中心。profile 合成器仍会先去重安装所有层，再接入 profile 本地插件。

## 考虑过的备选方案

- 保留“插件市场”和“社区插件”两个独立导航入口。未采用，因为两个页面都承诺发现和安装插件，却展示了不同且部分重叠的目录。
- 用旧社区页面替换 `dshmarket`。未采用，因为旧页面没有市场中由包管理器支撑的更新、卸载、启停和来源校验流程。
- 无条件把旧目录的每一条记录复制到市场。未采用，因为过期或身份不匹配的包会成为可执行的安装输入；目前只合并经过独立校验且确实缺失的记录，并保持在线记录优先。

## 后果

重新构建或重启桌面载体后，设置侧栏只会出现一个“插件市场”入口，并另有独立“技能”入口。旧社区页面不再挂载；在线注册表加载完成后，其缺失目录记录会直接出现在插件市场内。技能中心可以导入和管理技能，不需要修改 Harness 源码。安装第三方包仍会执行其生命周期代码，因此目录来源和用户自定义来源都必须按代码执行输入处理。补充记录不会把插件市场变成离线目录：在线注册表加载失败仍会明确报错。

## 验证

- `vitest run packages/boot/app-boot/tests/profile.spec.ts --reporter=dot`
- `vitest run scripts/desktop-runtime.spec.ts scripts/gen-third-party-notices.spec.ts --reporter=dot`
- `node scripts/sync-desktop-runtime-manifest.ts`
- `tsx scripts/verify-translation-pairing.ts apps/desktop/README.md`
- 源码 profile 合成验证了 `apps/desktop/package.json` 会解析出 `dsh-market` 和 `skill-hub` 两个入口。
