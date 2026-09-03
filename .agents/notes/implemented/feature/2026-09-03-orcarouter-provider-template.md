# Agent Note: Inactive OrcaRouter provider template

Status: implemented

English | [中文](2026-09-03-orcarouter-provider-template.zh.md)

## Problem

The desktop product needs to ship OrcaRouter as a supported OpenAI-compatible gateway instead of requiring every user to reconstruct a custom provider profile. Adding OrcaRouter directly to `llm-pi-ai.providers` would register it for every profile before a credential exists, expose an unusable model in selectors, and weaken the existing rule that provider activation belongs to user settings. Treating it as an installed pi-ai catalog route would be inaccurate because the pinned pi-ai release does not own that provider, while a dedicated adapter would duplicate the generic gateway path.

## Decision

**`llm-pi-ai` gains inactive provider templates.** The new route-keyed `providerDefaults` config contains complete, validated profiles that join the configurable-provider directory but never join the adapter route set on their own. A matching `providers.<route>` profile activates the route and overrides template fields; schema-materialized empty `models` retains the template catalog, matching the existing rule that an empty model list means no catalog override. Template-backed directory entries report `declared: false` because the composition intentionally ships them, even when pi-ai's installed catalog does not.

**The base composition advertises OrcaRouter without activating it.** Its template fixes route `orcarouter`, display name `OrcaRouter`, credential reference `ORCAROUTER_API_KEY`, protocol `openai-completions`, endpoint `https://api.orcarouter.ai/v1`, and initial text model `orcarouter/free`. The official OrcaRouter documentation identifies that endpoint as OpenAI-compatible and `orcarouter/free` as a built-in free-tier router. The existing DeepSeek model selection and every fresh profile's active route set remain unchanged until the user adds OrcaRouter.

**The Models page reads template facts as inherited configuration.** An inactive template's credential reference participates in credential description, its endpoint and protocol feed model discovery, and its models render as inherited rows. Applying an untouched template writes only `{}` at `providers.<route>` and writes a typed key through the credential service; it does not copy composition-owned endpoint or catalog facts into `settings.yaml`. Explicit user fields continue to override the template, and deletion removes only the activating profile and a page-owned credential.

**Coverage crosses the product boundary.** Resolver tests pin inactive validation and activation layering, the real Loader composition proves that an advertised template registers no route until an empty profile appears and then carries the referenced credential into a request, client tests pin inherited display and minimal writes, and the browser scenario asserts OrcaRouter in the shipped add-provider list. Because the composition graph generator previously mistook any nested `id`/`name` pair for a plugin row, its Cordis parser now selects only the shallowest row indentation; a focused generator test prevents provider model entries from becoming fake composition nodes.

## Alternatives considered

**Register OrcaRouter as an active base provider.** Rejected because every new profile would expose a route that cannot serve requests until a key is configured, and removing it would require a composition override rather than the ordinary Models flow.

**Patch or fork pi-ai's installed provider catalog.** Rejected because OrcaRouter is not part of the pinned dependency's catalog, and silently presenting an application-owned integration as upstream catalog data would couple this product change to vendor internals.

**Require users to create a custom provider manually.** Rejected because it leaves the official endpoint, protocol, credential reference, and starter model as repeated error-prone input and does not satisfy a shipped integration.

**Create a dedicated OrcaRouter adapter.** Rejected because OrcaRouter's supported request path is the OpenAI-compatible protocol already owned by `llm-pi-ai`; another adapter would duplicate streaming, credential, discovery, replay, and settings behavior without a provider-specific protocol requirement.

## Consequences

OrcaRouter now appears as a first-class addable provider in desktop Models settings while remaining dormant by default. A user can paste an OrcaRouter key and immediately activate `orcarouter/free`, then fetch and adopt the account's current model catalog. The generic adapter now has a reusable composition primitive for future one-click gateways, which expands its public `Config` schema and requires configuration surfaces to distinguish an inactive template from an active profile. Changes to OrcaRouter's endpoint or starter model remain release-owned composition updates; the live discovery action remains the route for account-specific catalog freshness.
