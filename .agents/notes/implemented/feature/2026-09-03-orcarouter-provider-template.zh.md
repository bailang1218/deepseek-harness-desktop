# Agent Note: 未激活的 OrcaRouter 提供方模板

Status: implemented

[English](2026-09-03-orcarouter-provider-template.md) | 中文

## 问题

桌面产品需要把 OrcaRouter 作为受支持的 OpenAI 兼容网关交付，而不是要求每位用户重新拼出一份自定义提供方 profile。直接把 OrcaRouter 加入 `llm-pi-ai.providers` 会在凭据存在之前为每个 profile 注册它，让选择器出现无法使用的模型，并削弱「提供方激活归用户设置所有」这条既有规则。把它当成已安装 pi-ai catalog 路由并不准确，因为锁定的 pi-ai 版本并不拥有该提供方；而专用适配器会重复通用网关路径。

## 决策

**`llm-pi-ai` 增加未激活的提供方模板。** 新增的路由键控 `providerDefaults` 配置包含完整且经过验证的 profile；这些 profile 会加入可配置提供方目录，但自身绝不会加入适配器路由集。匹配的 `providers.<route>` profile 会激活路由并覆盖模板字段；schema 具化出的空 `models` 会保留模板 catalog，这与「空模型列表表示没有 catalog 覆盖」这条既有规则一致。由模板支持的目录条目报告 `declared: false`，因为即使 pi-ai 的已安装 catalog 不认识它们，组合也明确交付了这些集成。

**基础组合提供 OrcaRouter，但不激活它。** 模板固定路由 `orcarouter`、显示名称 `OrcaRouter`、凭据引用 `ORCAROUTER_API_KEY`、协议 `openai-completions`、端点 `https://api.orcarouter.ai/v1`，以及初始文本模型 `orcarouter/free`。OrcaRouter 官方文档把该端点标为 OpenAI 兼容端点，并把 `orcarouter/free` 标为内置免费层路由。用户添加 OrcaRouter 之前，既有 DeepSeek 模型选择与每个新 profile 的活跃路由集保持不变。

**Models 页面把模板事实作为继承配置读取。** 未激活模板的凭据引用参与凭据描述，其端点与协议供模型发现使用，其模型显示为继承行。直接应用未经修改的模板只会在 `providers.<route>` 写入 `{}`，并通过凭据服务写入用户键入的密钥；它不会把组合拥有的端点或 catalog 事实复制进 `settings.yaml`。显式用户字段仍会覆盖模板，删除时也只移除用于激活的 profile 与页面拥有的凭据。

**覆盖跨越产品边界。** 解析器测试固定未激活验证与激活分层，真实 Loader 组合证明提供出来的模板在空 profile 出现之前不注册路由、之后会把引用的凭据带入请求，client 测试固定继承展示与最小写入，浏览器场景则断言 OrcaRouter 出现在随产品交付的新增提供方列表中。由于组合图生成器此前会把任意嵌套的 `id`/`name` 对误认为插件行，它的 Cordis 解析器现在只选择缩进最浅的行；一项聚焦的生成器测试会防止提供方模型条目变成虚假的组合节点。

## 曾考虑的替代方案

**把 OrcaRouter 注册成活跃的基础提供方。** 不采用：每个新 profile 都会暴露一条在配置密钥之前无法服务请求的路由，而且移除它需要组合覆盖，而不是普通的 Models 流程。

**修改或 fork pi-ai 的已安装提供方 catalog。** 不采用：OrcaRouter 不属于锁定依赖的 catalog；把应用自己拥有的集成悄悄呈现为上游 catalog 数据，会使这项产品变更与 vendor 内部实现耦合。

**要求用户手工创建自定义提供方。** 不采用：这会让官方端点、协议、凭据引用和起始模型成为容易出错的重复输入，也不算交付了一项内置集成。

**创建专用 OrcaRouter 适配器。** 不采用：OrcaRouter 受支持的请求路径正是 `llm-pi-ai` 已拥有的 OpenAI 兼容协议；在没有提供方专属协议需求时，另一个适配器只会重复流、凭据、发现、回放与 settings 行为。

## 后果

OrcaRouter 现在会作为第一等、可添加的提供方出现在桌面 Models 设置中，同时默认保持休眠。用户可以粘贴 OrcaRouter 密钥并立即激活 `orcarouter/free`，随后获取并采纳该账户当前的模型 catalog。通用适配器也获得了一项可供未来一键网关复用的组合原语；这扩展了其公开 `Config` schema，并要求配置界面区分未激活模板与活跃 profile。OrcaRouter 的端点或起始模型发生变化时，仍由发行版的组合更新负责；账户专属 catalog 的新鲜度则继续由实时发现操作提供。
